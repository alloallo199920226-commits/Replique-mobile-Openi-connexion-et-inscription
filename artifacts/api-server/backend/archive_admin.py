"""Compatibility API for the actual administration frontend supplied by the owner.

All identities, permissions, resources and money remain in the existing op_* DB.
Never import the archive's empty schema over live data or enable payment providers.
"""
import re
from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from .db import transaction, row, rows, balance
from .errors import require, identifier
from .security import require_admin, digest, ADMIN_COOKIE
from .accounting import audit
from . import admin, finance
from .archive_resources import KINDS, list_resources, handle_resource
from .config import COUNTRIES

api = Blueprint("archive_admin", __name__)
STATUSES = {"successful": "approved", "pending": "pending", "rejected": "rejected"}


def user_public(conn, u):
    return {"id": str(u["id"]), "phone": u["phone"], "registrationNumber": u["phone"],
            "country": next((c["name"] for c in COUNTRIES if c["code"] == u["country"]), u["country"]),
            "countryCode": u["country"], "referralCode": u["referral_code"],
            "referrerId": str(u["sponsor_id"]) if u["sponsor_id"] else None,
            "isBanned": u["banned"], "isBlocked": u["blocked"],
            "withdrawalsDisabled": u["withdrawals_blocked"], "createdAt": u["created_at"],
            "balance": balance(conn, u["id"])}


def search_users(conn):
    query = request.args.get("search", "").strip()
    require(len(query) <= 100, "Recherche trop longue.")
    offset = page_offset()
    count = row(conn, """SELECT count(*) AS n FROM op_users
        WHERE position(lower(%s) in lower(phone||' '||referral_code||' '||id::text))>0""", (query,))["n"]
    found = rows(conn, """SELECT * FROM op_users
        WHERE position(lower(%s) in lower(phone||' '||referral_code||' '||id::text))>0
        ORDER BY created_at DESC,id DESC LIMIT 50 OFFSET %s""", (query, offset))
    return {"users": [user_public(conn, u) for u in found], "total": count,
            "nextCursor": str(offset + 50) if offset + 50 < count else None}


def page_offset():
    cursor = request.args.get("cursor", "0")
    require(cursor.isdigit() and len(cursor) <= 9, "Pagination invalide.")
    return int(cursor)


# Stable, searchable, server-paginated union. Approved manual deposits are not
# counted a second time through their corresponding settled op_deposits entry.
HISTORY_SQL = """
WITH history AS (
 SELECT m.id,m.user_id,'deposit'::text AS type,m.amount,0::bigint AS fee,m.amount AS net,
 coalesce(m.receipt_reference,'MANUAL-REQUEST:' || m.payer_phone || ':' || m.id::text) AS reference,m.payer_phone AS payer,m.snapshot,
 m.status,m.created_at,m.reviewed_at,'manual'::text AS provider
 FROM op_manual_deposits m
 UNION ALL
 SELECT d.id,d.user_id,'deposit',d.amount,0,d.amount,d.reference,''::text,'{}'::jsonb,
 'successful',d.created_at,d.created_at,d.mode FROM op_deposits d
 WHERE NOT EXISTS(SELECT 1 FROM op_manual_deposits m
   WHERE lower(coalesce(m.receipt_reference,'MANUAL-REQUEST:' || m.payer_phone || ':' || m.id::text))=lower(d.reference)
      OR (m.receipt_reference IS NULL AND d.reference='MANUAL-REQUEST:' || m.id::text))
 AND NOT EXISTS(SELECT 1 FROM op_payment_requests p WHERE p.user_id=d.user_id AND p.reference=d.reference)
 UNION ALL
 SELECT p.id,p.user_id,'deposit',p.amount,0,p.amount,coalesce(p.reference,p.id::text),p.payer_phone,
 jsonb_build_object('operator',p.operator,'provider_status',p.status,'provider_error',p.error_code),
 CASE WHEN p.credited_at IS NOT NULL THEN 'successful'
      WHEN p.status='failed' THEN 'rejected' ELSE 'pending' END,
 p.created_at,p.checked_at,'sonarapay' FROM op_payment_requests p
 UNION ALL
 SELECT w.id,w.user_id,'withdrawal',w.amount,w.fee,w.received_amount,
 coalesce(w.payout_reference,w.client_request_id::text),
 coalesce(w.snapshot->'wallet'->>'phone',''),w.snapshot,w.status,w.created_at,w.reviewed_at,'manual'
 FROM op_withdrawals w
), enriched AS (
 SELECT h.*,u.phone,u.country,
 EXISTS(SELECT 1 FROM op_ledger l WHERE l.user_id=u.id AND l.kind='admin_credit') AS admin_credit,
 EXISTS(SELECT 1 FROM op_vip v WHERE v.user_id=u.id) AS admin_vip,
 (SELECT count(*) FROM op_users s WHERE s.sponsor_id=u.id) AS referral_count,
 (SELECT coalesce(sum(amount),0) FROM op_ledger l WHERE l.user_id=u.id AND l.kind='commission') AS commissions
 FROM history h JOIN op_users u ON u.id=h.user_id
) """


def transaction_public(t):
    w = t["type"] == "withdrawal"
    snapshot = t["snapshot"]
    channel = snapshot.get("channel", {}) if w else snapshot
    wallet = snapshot.get("wallet", {}) if w else {}
    return {"id": str(t["id"]), "type": t["type"], "userId": str(t["user_id"]),
            "userPhone": t["phone"], "registrationNumber": t["phone"], "countryCode": t["country"],
            "amount": t["amount"], "fee": t["fee"], "netAmount": t["net"],
            "status": "completed" if w and t["status"] == "successful" else STATUSES[t["status"]],
            "reference": t["reference"], "orderNumber": t["reference"], "payerNumber": t["payer"],
            "paymentAccountReference": t["payer"], "operatorName": channel.get("operator", ""),
            "walletHolderName": wallet.get("holder", ""), "destination": t["payer"],
            "createdAt": t["created_at"], "initiatedAt": t["created_at"], "reviewedAt": t["reviewed_at"],
            "paymentProvider": t["provider"], "adminAssisted": t["admin_credit"] or t["admin_vip"],
            "providerStatus": snapshot.get("provider_status"), "providerError": snapshot.get("provider_error"),
            "hasAdminCredit": t["admin_credit"], "hasAdminVipGrant": t["admin_vip"],
            "referralCount": t["referral_count"], "referralCommissionAmount": t["commissions"]}


def history(conn):
    clauses, args = ["true"], []
    typ, status = request.args.get("type", "all"), request.args.get("status", "all")
    require(typ in ("all", "deposit", "withdrawal"), "Type d'historique invalide.")
    require(status in ("all", "pending", "pending_review", "approved", "completed", "rejected", "failed"), "État d'historique invalide.")
    if typ != "all":
        clauses.append("type=%s"); args.append(typ)
    if status != "all":
        clauses.append("status=%s")
        args.append({"approved": "successful", "completed": "successful", "pending_review": "pending", "failed": "rejected"}.get(status, status))
    assistance = request.args.get("assistance", "all")
    require(assistance in ("all", "normal", "admin", "assisted"), "Filtre administratif invalide.")
    if assistance != "all":
        clauses.append("(admin_credit OR admin_vip)=%s"); args.append(assistance != "normal")
    country = request.args.get("country", "")
    if country:
        require(country in {c["code"] for c in COUNTRIES}, "Pays invalide.")
        clauses.append("country=%s"); args.append(country)
    search = request.args.get("search", "").strip()
    require(len(search) <= 100, "Recherche trop longue.")
    if search:
        clauses.append("position(lower(%s) in lower(phone||' '||reference||' '||payer))>0"); args.append(search)
    where = " AND ".join(clauses)
    count = row(conn, HISTORY_SQL + f"SELECT count(*) AS n FROM enriched WHERE {where}", args)["n"]
    offset = page_offset()
    data = rows(conn, HISTORY_SQL + f"SELECT * FROM enriched WHERE {where} ORDER BY created_at DESC,type,id DESC LIMIT 50 OFFSET %s", [*args, offset])
    return {"transactions": [transaction_public(t) for t in data], "total": count,
            "nextCursor": str(offset + 50) if offset + 50 < count else None}


def orders(conn, user_id=None):
    where, args = ("WHERE v.user_id=%s", (user_id,)) if user_id else ("", ())
    grants = rows(conn, f"""SELECT v.*,u.phone FROM op_vip v JOIN op_users u ON u.id=v.user_id
        {where} ORDER BY v.created_at DESC LIMIT 500""", args)
    result = [{"id": str(v["id"]), "userId": str(v["user_id"]), "productId": str(v["product_id"]),
        "productName": v["snapshot"].get("name", ""), "userPhone": v["phone"], "amount": 0,
        "source": "admin", "status": "revoked" if v["revoked_at"] else "active" if v["expires_at"] > datetime.now(timezone.utc) else "expired",
        "createdAt": v["created_at"]} for v in grants]
    return result


def overview(conn):
    sums = row(conn, """SELECT
        coalesce(sum(amount) FILTER(WHERE kind='admin_credit'),0) AS credits,
        coalesce(-sum(amount) FILTER(WHERE kind='withdrawal' AND metadata->>'status'='successful'),0) AS withdrawn
        FROM op_ledger""")
    stats = {"users": row(conn, "SELECT count(*) AS n FROM op_users")["n"],
        "approvedDeposits": row(conn, "SELECT coalesce(sum(amount),0) AS n FROM op_deposits")["n"],
        "approvedWithdrawals": sums["withdrawn"], "adminCredits": sums["credits"],
        "approvedDepositCount": row(conn, "SELECT count(*) AS n FROM op_deposits")["n"],
        "approvedWithdrawalCount": row(conn, "SELECT count(*) AS n FROM op_withdrawals WHERE status='successful'")["n"],
        "pendingDeposits": row(conn, """SELECT
            (SELECT count(*) FROM op_manual_deposits WHERE status='pending') +
            (SELECT count(*) FROM op_payment_requests WHERE credited_at IS NULL AND status<>'failed') AS n""")["n"],
        "pendingWithdrawals": row(conn, "SELECT count(*) AS n FROM op_withdrawals WHERE status='pending'")["n"],
        "rejectedDepositCount": row(conn, "SELECT count(*) AS n FROM op_manual_deposits WHERE status='rejected'")["n"],
        "rejectedWithdrawalCount": row(conn, "SELECT count(*) AS n FROM op_withdrawals WHERE status='rejected'")["n"],
        "investments": row(conn, """SELECT
            (SELECT count(*) FROM op_vip WHERE revoked_at IS NULL AND expires_at>now())
            +(SELECT count(*) FROM op_purchases WHERE created_at+make_interval(days=>(snapshot->>'duration_days')::int)>now()) AS n""")["n"]}
    transactions = [] if request.args.get("summary") == "true" else history(conn)["transactions"]
    from .policy import window_override
    override = window_override(conn)
    return {"stats": stats, "users": search_users(conn)["users"], "transactions": transactions,
        "deposits": [t for t in transactions if t["type"] == "deposit"],
        "withdrawals": [t for t in transactions if t["type"] == "withdrawal"],
        "products": list_resources(conn, "products"), "orders": orders(conn),
        "community": {"isOpen": False, "closureMessage": "Le blogue n'est pas activé dans le code fourni."},
        "withdrawOpenOverride": override == "open", "withdrawClosedOverride": override == "closed"}


def detail(conn, user_id):
    user_id = identifier(user_id)
    user = row(conn, "SELECT * FROM op_users WHERE id=%s", (user_id,))
    require(user, "Compte introuvable.", 404)
    values = row(conn, """SELECT
        coalesce(sum(amount) FILTER(WHERE kind='deposit'),0) AS deposits,
        coalesce(-sum(amount) FILTER(WHERE kind='withdrawal' AND metadata->>'status'='successful'),0) AS withdrawals,
        coalesce(sum(amount) FILTER(WHERE kind='commission'),0) AS commissions,
        coalesce(sum(amount) FILTER(WHERE kind='admin_credit'),0) AS credits,
        coalesce(-sum(amount) FILTER(WHERE kind='admin_debit'),0) AS debits
        FROM op_ledger WHERE user_id=%s""", (user_id,))
    values = {key: int(value) for key, value in values.items()}
    reserved = row(conn, "SELECT coalesce(sum(amount),0) AS n FROM op_withdrawals WHERE user_id=%s AND status='pending'", (user_id,))["n"]
    entries = rows(conn, """SELECT id,kind AS type,abs(amount) AS amount,created_at AS "createdAt",
        coalesce(metadata->>'status','completed') AS status FROM op_ledger WHERE user_id=%s ORDER BY created_at DESC,id DESC LIMIT 100""", (user_id,))
    return {"user": user_public(conn, user), "wallet": {"balance": balance(conn, user_id),
        "totalDeposits": values["deposits"], "totalWithdrawals": values["withdrawals"],
        "totalCommissions": values["commissions"], "totalAdminCredits": values["credits"],
        "totalAdminDebits": values["debits"], "reservedAmount": reserved},
        "transactions": entries, "orders": orders(conn, user_id)}


@api.route("/<path:route>", methods=["GET", "POST", "PATCH", "DELETE"])
def dispatch(route):
    method = request.method
    if route == "login" and method == "POST":
        return admin.session()
    actor = require_admin()
    body = request.get_json() if method != "GET" else {}
    if route == "users-purge-preview" and method == "GET":
        from .user_maintenance import preview
        return jsonify(preview())
    if route == "users-purge" and method == "POST":
        from .user_maintenance import purge
        return jsonify(purge(actor, body))
    if route == "logout" and method == "POST":
        with transaction() as conn:
            conn.execute("DELETE FROM op_sessions WHERE token_hash=%s AND user_id IS NULL", (digest(request.cookies.get(ADMIN_COOKIE, "")),))
        response = jsonify({"ok": True})
        response.delete_cookie(ADMIN_COOKIE, secure=True, httponly=True, samesite="Strict", path="/")
        return response
    match = re.fullmatch(r"users/([^/]+)/(credit|debit|grant-vip)", route)
    if match and method == "POST":
        user_id, action = identifier(match[1]), match[2]
        if action == "grant-vip":
            return admin.grant_vip({"user_id": user_id, "product_id": body.get("productId"), "operation_id": body.get("requestId")})
        return admin.adjustment({"user_id": user_id, "amount": body.get("amount"), "direction": action, "operation_id": body.get("requestId")})
    match = re.fullmatch(r"orders/([^/]+)/revoke-vip", route)
    if match and method == "POST":
        return admin.revoke_vip(match[1])
    match = re.fullmatch(r"(deposits|withdrawals)/([^/]+)", route)
    if match and method == "PATCH":
        status = body.get("status")
        require(status in ("approved", "completed", "rejected"), "Décision invalide.")
        decision = {"decision": "reject" if status == "rejected" else "approve",
                    "note": body.get("reason") or ("Refus administratif." if status == "rejected" else "")}
        if match[1] == "withdrawals":
            decision.update(payout_sent=body.get("payoutSent") is True, payout_reference=body.get("proofReference"))
            return finance.review_withdrawal(match[2], decision)
        # Approval UI requires explicit confirmation that funds were received.
        decision["funds_received"] = body.get("fundsReceived") is True
        return finance.review_deposit(match[2], decision)
    with transaction() as conn:
        if route == "overview" and method == "GET":
            return jsonify(overview(conn))
        if route == "users/search" and method == "GET":
            return jsonify(search_users(conn))
        if route == "transaction-history" and method == "GET":
            return jsonify(history(conn))
        match = re.fullmatch(r"users/([^/]+)(?:/(ban|unban|block|unblock|close-withdrawals|open-withdrawals))?", route)
        if match:
            user_id, action = identifier(match[1]), match[2]
            if not action and method == "GET":
                return jsonify(detail(conn, user_id))
            require(action and method == "POST", "Méthode non autorisée.", 405)
            field = "banned" if action in ("ban", "unban") else "blocked" if action in ("block", "unblock") else "withdrawals_blocked"
            value = action in ("ban", "block", "close-withdrawals")
            changed = conn.execute(f"UPDATE op_users SET {field}=%s WHERE id=%s RETURNING id", (value, user_id)).fetchone()
            require(changed, "Compte introuvable.", 404)
            if value and field in ("banned", "blocked"):
                conn.execute("DELETE FROM op_sessions WHERE user_id=%s", (user_id,))
            audit(conn, actor, "archive_user_" + action, user_id)
            return jsonify({"ok": True})
        match = re.fullmatch(r"(products|gift-codes|payment-channels|announcements)(?:/([^/]+)(?:/([a-z-]+))?)?", route)
        if match:
            return jsonify(handle_resource(conn, actor, match[1], match[2], match[3], method, body))
        if route == "popup-config":
            from .policy import ZIP_CONFIG
            if method == "GET":
                return jsonify({"config": ZIP_CONFIG})
            require(False, "Les règles financières du ZIP sont appliquées. Leur modification libre n'est pas prise en charge par le backend fourni.", 409)
        if route == "payment-provider-controls":
            if method == "GET":
                from .sonarapay import configured
                return jsonify({"saspayEnabled": False, "sonarapayAutomaticEnabled": configured(), "sonarapayConfigured": configured()})
            require(False, "SonaraPay est géré par la configuration sécurisée du serveur.", 409)
        if route == "withdraw-override":
            from .policy import set_override
            return jsonify(set_override(conn, actor, body))
        if route == "cameroon-totals" and method == "GET":
            totals = row(conn, """SELECT
                (SELECT coalesce(sum(d.amount),0) FROM op_deposits d JOIN op_users u ON u.id=d.user_id WHERE u.country='+237') AS deposits,
                (SELECT coalesce(sum(w.amount),0) FROM op_withdrawals w JOIN op_users u ON u.id=w.user_id WHERE u.country='+237' AND w.status='successful') AS withdrawals""")
            return jsonify({"country": "Cameroun", "currency": "XAF", "totalDeposits": int(totals["deposits"]), "totalWithdrawals": int(totals["withdrawals"])})
        if route.startswith(("social/", "support/")):
            require(False, "Ce module n'est pas connecté dans le backend fourni par le ZIP. Aucune action n'a été effectuée.", 503)
    require(False, "Route d'administration introuvable.", 404)
