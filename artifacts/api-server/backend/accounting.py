"""The only deposit approval path, shared by admin and verified provider status."""
from psycopg.types.json import Jsonb
from .config import MIN_DEPOSIT, RATES
from .db import uid, row, rows, lock, ledger, balance
from .errors import require, money
from .security import digest
import json


def approve_deposit(conn, user_id, amount, reference, mode, admin=None, verified=False):
    money(amount)
    require(mode == "manual" and bool(admin) or mode == "automatic" and verified, "Validation non autorisée.", 403)
    require(isinstance(reference, str) and 3 <= len(reference) <= 200, "Référence réelle requise.")
    # Manual receipts are case-insensitive across the queue and direct approval.
    # Share a canonical lock even with differently cased representations.
    lock(conn, f"deposit:{reference.casefold()}")
    existing = row(conn, """SELECT * FROM op_deposits WHERE reference=%s
        OR (%s='manual' AND mode='manual' AND lower(reference)=lower(%s))""", (reference, mode, reference))
    if existing:
        require(str(existing["user_id"]) == str(user_id) and existing["amount"] == amount, "Référence déjà utilisée pour un autre compte ou montant.", 409)
        return {"id": str(existing["id"]), "amount": amount, "duplicate": True}
    user = row(conn, "SELECT * FROM op_users WHERE id=%s", (user_id,))
    require(user is not None, "Compte introuvable.", 404)
    require(not user["blocked"] and not user["banned"], "Compte bloqué ou banni.", 403)
    if mode == "manual":
        pending = row(conn, "SELECT user_id,amount FROM op_manual_deposits WHERE lower(receipt_reference)=lower(%s)", (reference,))
        require(not pending or str(pending["user_id"]) == str(user_id) and pending["amount"] == amount,
                "Cette référence appartient à une autre demande ou à un autre montant.", 409)
    else:
        pending = row(conn, """SELECT user_id,amount FROM op_payment_requests
            WHERE user_id=%s AND reference=%s AND amount=%s""", (user_id, reference, amount))
    # Requests accepted under an earlier policy must still be settleable.
    # New direct administrator credits must meet today's minimum.
    legacy_request = pending and str(pending["user_id"]) == str(user_id) and pending["amount"] == amount
    require(amount >= MIN_DEPOSIT or legacy_request,
            f"Le dépôt minimum est de {MIN_DEPOSIT:,} FCFA.".replace(",", " "))
    ancestors, seen, sponsor = [], {str(user_id)}, user["sponsor_id"]
    for rate in RATES:
        if not sponsor:
            break
        require(str(sponsor) not in seen, "Cycle de parrainage détecté.", 409)
        seen.add(str(sponsor))
        ancestor = row(conn, "SELECT * FROM op_users WHERE id=%s", (sponsor,))
        if not ancestor:
            break
        ancestors.append((ancestor["id"], rate))
        sponsor = ancestor["sponsor_id"]
    # Globally ordered locks prevent deadlocks in concurrent ancestor crediting.
    for account in sorted(seen):
        lock(conn, f"account:{account}")
    # Recheck flags under the row lock as admin blocking can race the initial read.
    user = row(conn, "SELECT * FROM op_users WHERE id=%s FOR UPDATE", (user_id,))
    require(not user["blocked"] and not user["banned"], "Compte bloqué ou banni.", 403)
    deposit_id = uid()
    conn.execute("INSERT INTO op_deposits(id,user_id,amount,reference,mode,admin_fingerprint) VALUES(%s,%s,%s,%s,%s,%s)",
                 (deposit_id, user_id, amount, reference, mode, admin))
    ledger(conn, user_id, "deposit", amount, f"deposit:{reference}", "Dépôt confirmé", {"mode": mode})
    first = conn.execute("INSERT INTO op_first_deposits(user_id,deposit_id) VALUES(%s,%s) ON CONFLICT DO NOTHING RETURNING user_id", (user_id, deposit_id)).fetchone()
    if first:
        for level, (ancestor_id, rate) in enumerate(ancestors, 1):
            commission = amount * rate // 100
            if commission:
                ledger(conn, ancestor_id, "commission", commission, f"commission:{deposit_id}:{level}", f"Commission niveau {level}",
                       {"level": level, "depositor": str(user_id), "deposit_id": deposit_id})
    return {"id": deposit_id, "amount": amount, "duplicate": False}


def audit(conn, admin, action, target, detail=None):
    conn.execute("INSERT INTO op_audit(id,admin_fingerprint,action,target,detail) VALUES(%s,%s,%s,%s,%s)",
                 (uid(), admin, action, str(target), Jsonb(detail or {})))


def admin_adjust(conn, admin, user_id, amount, direction, operation_id):
    money(amount)
    require(direction in ("credit", "debit"), "Direction invalide.")
    payload_hash = digest(json.dumps([str(user_id), amount, direction]))
    lock(conn, f"admin-operation:{operation_id}")
    old = row(conn, "SELECT * FROM op_admin_operations WHERE operation_id=%s", (operation_id,))
    if old:
        require(old["payload_hash"] == payload_hash, "Identifiant d’opération déjà utilisé avec un autre contenu.", 409)
        return old["result"]
    lock(conn, f"account:{user_id}")
    require(row(conn, "SELECT id FROM op_users WHERE id=%s", (user_id,)), "Compte introuvable.", 404)
    signed = amount if direction == "credit" else -amount
    require(signed > 0 or balance(conn, user_id) >= amount, "Solde insuffisant.", 409)
    ledger(conn, user_id, f"admin_{direction}", signed, f"admin:{operation_id}", f"{'Crédit' if signed > 0 else 'Débit'} administrateur")
    result = {"operation_id": operation_id, "balance": balance(conn, user_id)}
    conn.execute("INSERT INTO op_admin_operations(operation_id,payload_hash,result) VALUES(%s,%s,%s)", (operation_id, payload_hash, Jsonb(result)))
    audit(conn, admin, direction, user_id, {"amount": amount, "operation_id": operation_id})
    return result
