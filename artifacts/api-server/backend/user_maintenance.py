"""Explicit administrator-only account erasure; never invoked on startup."""
import hmac
import json
from itsdangerous import URLSafeTimedSerializer, BadSignature
from flask import request
from .config import admin_secret
from .db import transaction, row, rows
from .errors import require, identifier
from .security import digest, ADMIN_COOKIE, throttle, attempt_subject, clear_attempts
from .accounting import audit

CONFIRMATION = "SUPPRIMER TOUS LES UTILISATEURS"
TABLES = (
    "op_first_deposits", "op_manual_deposits", "op_withdrawals",
    "op_payment_requests", "op_deposits", "op_purchases", "op_vip",
    "op_wallets", "op_ledger",
)


def signer():
    return URLSafeTimedSerializer(admin_secret(), salt="account-erasure-v1")


def snapshot(conn, cutoff):
    ids = [str(u["id"]) for u in rows(conn,
        "SELECT id FROM op_users WHERE created_at<=%s ORDER BY id", (cutoff,))]
    counts = {table: row(conn, f"SELECT count(*) AS n FROM {table} WHERE user_id=ANY(%s::uuid[])",
                         (ids,))["n"] for table in TABLES}
    balances = row(conn, """SELECT coalesce(sum(amount),0) AS total FROM op_ledger
        WHERE user_id=ANY(%s::uuid[])""", (ids,))["total"]
    pending = row(conn, """SELECT count(*) AS n FROM op_withdrawals
        WHERE user_id=ANY(%s::uuid[]) AND status='pending'""", (ids,))["n"]
    manual_pending = row(conn, """SELECT count(*) AS n FROM op_manual_deposits
        WHERE user_id=ANY(%s::uuid[]) AND status='pending'""", (ids,))["n"]
    values = {
        "count": len(ids), "depositCount": counts["op_deposits"],
        "withdrawalCount": counts["op_withdrawals"],
        "purchaseCount": counts["op_purchases"], "vipCount": counts["op_vip"],
        "manualDepositCount": counts["op_manual_deposits"],
        "paymentCount": counts["op_payment_requests"],
        "pendingWithdrawals": pending, "pendingDeposits": manual_pending,
        "balanceTotal": int(balances),
    }
    fingerprint = digest(json.dumps([ids, counts, values], sort_keys=True))
    return ids, values, fingerprint


def preview():
    with transaction() as conn:
        cutoff = row(conn, "SELECT clock_timestamp() AS instant")["instant"].isoformat()
        _, values, fingerprint = snapshot(conn, cutoff)
    token = signer().dumps({
        "cutoff": cutoff, "fingerprint": fingerprint,
        "session": digest(request.cookies.get(ADMIN_COOKIE, "")),
    })
    return {**values, "cutoff": cutoff, "confirmationToken": token,
            "confirmationPhrase": CONFIRMATION, "expiresInSeconds": 600}


def purge(actor, body):
    require(body.get("confirmation") == CONFIRMATION,
            f"Saisissez exactement {CONFIRMATION}.")
    require(body.get("acknowledgeLoss") is True,
            "Confirmez la perte définitive des soldes et opérations en attente.")
    key = identifier(body.get("requestId"))
    token = body.get("confirmationToken")
    require(isinstance(token, str) and len(token) <= 4096, "Aperçu de suppression requis.")
    attempt = throttle("users-purge-password", attempt_subject(), 5)
    password = body.get("password")
    require(isinstance(password, str) and 16 <= len(password) <= 256
            and hmac.compare_digest(digest(password), digest(admin_secret())),
            "Mot de passe administrateur incorrect.", 401)
    clear_attempts([attempt])
    with transaction() as conn:
        # Reads remain possible; serialize erasure against all customer writes.
        # Timeout aborts the entire transaction, never a partial deletion.
        conn.execute("SET LOCAL lock_timeout = '5s'")
        conn.execute("""LOCK TABLE op_users,op_sessions,op_first_deposits,
            op_manual_deposits,op_withdrawals,op_payment_requests,op_deposits,
            op_purchases,op_vip,op_wallets,op_ledger,op_admin_operations,
            op_resources,op_audit IN EXCLUSIVE MODE""")
        old = row(conn, """SELECT detail FROM op_audit
            WHERE action='users_purge' AND target=%s""", (key,))
        if old:
            require(old["detail"]["tokenHash"] == digest(token),
                    "Identifiant déjà utilisé pour une autre suppression.", 409)
            return old["detail"]["result"]
        try:
            signed = signer().loads(token, max_age=600)
        except BadSignature:
            require(False, "Aperçu expiré ou invalide. Fermez puis rouvrez la confirmation.", 409)
        require(signed.get("session") == digest(request.cookies.get(ADMIN_COOKIE, "")),
                "Cet aperçu appartient à une autre session.", 403)
        ids, values, fingerprint = snapshot(conn, signed["cutoff"])
        require(fingerprint == signed.get("fingerprint"),
                "Les données ont changé. Fermez puis rouvrez la confirmation.", 409)
        require(ids, "Aucun utilisateur à supprimer.", 409)
        # Gift quotas are derived from the ledger. Retain definitions but disable
        # used codes so removing their redemption history cannot refill a quota.
        gifts = conn.execute("""UPDATE op_resources SET active=false,updated_at=now()
            WHERE kind='gifts' AND active AND id::text IN (
                SELECT metadata->>'gift_id' FROM op_ledger
                WHERE user_id=ANY(%s::uuid[]) AND kind='gift')""", (ids,)).rowcount
        conn.execute("""DELETE FROM op_admin_operations WHERE operation_id::text IN
            (SELECT substring(reference from 7) FROM op_ledger
             WHERE user_id=ANY(%s::uuid[]) AND kind IN ('admin_credit','admin_debit'))
            OR operation_id IN (SELECT operation_id FROM op_vip
                               WHERE user_id=ANY(%s::uuid[]))""", (ids, ids))
        for table in TABLES:
            conn.execute(f"DELETE FROM {table} WHERE user_id=ANY(%s::uuid[])", (ids,))
        conn.execute("DELETE FROM op_sessions WHERE user_id=ANY(%s::uuid[])", (ids,))
        # Accounts registered after the preview survive, even with an old sponsor.
        conn.execute("UPDATE op_users SET sponsor_id=NULL WHERE sponsor_id=ANY(%s::uuid[])", (ids,))
        conn.execute("DELETE FROM op_users WHERE id=ANY(%s::uuid[])", (ids,))
        result = {"ok": True, "deletedUsers": len(ids), "disabledGiftCodes": gifts,
                  "deletedActivity": values}
        # Preserve the independent administrative security journal and session.
        audit(conn, actor, "users_purge", key,
              {"tokenHash": digest(token), "cutoff": signed["cutoff"], "result": result})
        return result
