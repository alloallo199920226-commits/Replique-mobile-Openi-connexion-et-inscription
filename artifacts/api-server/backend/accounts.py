import hmac
import secrets
import string
from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from psycopg.errors import UniqueViolation
from .config import COUNTRIES, BONUS, RATES
from .db import transaction, row, rows, uid, ledger, balance, lock
from .errors import require, ApiError, text, identifier
from .security import (
    normalize, password_hash, create_session, set_cookie, current_user, require_user,
    throttle, attempt_subject, clear_attempts, digest, CLIENT_COOKIE,
)

api = Blueprint("accounts", __name__)

REFERRAL_ALPHABET = string.ascii_uppercase + string.digits


def generate_referral_code():
    return "".join(secrets.choice(REFERRAL_ALPHABET) for _ in range(8))


def public_account(conn, user):
    amounts = row(conn, """SELECT coalesce(sum(amount) FILTER(WHERE kind IN ('bonus','commission','vip_income','product_income','gift','attendance','task')),0) AS income,
        coalesce(-sum(amount) FILTER(WHERE kind='withdrawal' AND metadata->>'status'='successful'),0) AS withdrawn FROM op_ledger WHERE user_id=%s""", (user["id"],))
    return {
        **{k: user[k] for k in ("id", "phone", "country", "referral_code", "blocked", "banned", "withdrawals_blocked")},
        "balance": balance(conn, user["id"]), "income": int(amounts["income"]), "withdrawn": int(amounts["withdrawn"]),
        "vip": rows(conn, "SELECT id,product_id,snapshot,created_at,expires_at,revoked_at FROM op_vip WHERE user_id=%s ORDER BY created_at DESC", (user["id"],)),
    }


@api.get("/countries")
def countries():
    return jsonify(COUNTRIES)


@api.post("/auth/register")
def register():
    data = request.get_json()
    phone = normalize(data.get("country"), data.get("phone"))
    throttle("register", attempt_subject(), 8)
    salt, hashed = password_hash(data.get("password"))
    referral = data.get("referral_code", "")
    require(isinstance(referral, str) and len(referral) <= 40, "Code de parrainage invalide.")
    try:
        with transaction() as conn:
            sponsor = row(conn, "SELECT id FROM op_users WHERE referral_code=%s", (referral.strip(),)) if referral.strip() else None
            require(not referral.strip() or sponsor is not None, "Code de parrainage introuvable.")
            user_id = uid()
            # Let PostgreSQL arbitrate collisions, including concurrent registrations.
            # Only a referral-code conflict is retried; duplicate phones still fail.
            user = None
            for _ in range(10):
                user = row(conn, """INSERT INTO op_users(id,phone,country,salt,password_hash,referral_code,sponsor_id)
                    VALUES(%s,%s,%s,%s,%s,%s,%s)
                    ON CONFLICT (referral_code) DO NOTHING RETURNING *""",
                    (user_id, phone, data["country"], salt, hashed, generate_referral_code(), sponsor["id"] if sponsor else None))
                if user is not None:
                    break
            require(user is not None, "Impossible de générer un code unique. Veuillez réessayer.", 503, "referral_code_unavailable")
            ledger(conn, user_id, "bonus", BONUS, f"signup:{user_id}", "Bonus de bienvenue")
            token, expiry = create_session(conn, user_id)
            result = public_account(conn, user)
    except UniqueViolation:
        raise ApiError("Ce numéro est déjà enregistré.", 409, "phone_exists")
    return set_cookie(jsonify(result), token, expiry), 201


@api.post("/auth/login")
def login():
    data = request.get_json()
    phone = normalize(data.get("country"), data.get("phone"))
    # Both limits are database-shared. Success removes only its reservations.
    ids = [throttle("login-ip", attempt_subject(), 8), throttle("login-phone", digest(phone), 8)]
    password = data.get("password")
    require(isinstance(password, str) and len(password) <= 256 and len(password.encode()) <= 1024,
            "Numéro ou mot de passe incorrect.", 401)
    with transaction() as conn:
        user = row(conn, "SELECT * FROM op_users WHERE phone=%s", (phone,))
        # Equal-cost PBKDF2 for nonexistent accounts.
        salt = user["salt"] if user else "00" * 24
        candidate = password_hash(password if len(password) >= 8 else "invalid-password", salt)[1]
        valid = user is not None and hmac.compare_digest(candidate, user["password_hash"]) and len(password) >= 8
        require(valid, "Numéro ou mot de passe incorrect.", 401, "invalid_credentials")
        require(not user["blocked"] and not user["banned"], "Compte bloqué ou banni.", 403, "account_blocked")
        require(type(data.get("remember", False)) is bool, "Option de session invalide.")
        token, expiry = create_session(conn, user["id"], remember=data.get("remember", False))
        result = public_account(conn, user)
    clear_attempts(ids)
    return set_cookie(jsonify(result), token, expiry)


@api.post("/auth/logout")
def logout():
    with transaction() as conn:
        conn.execute("DELETE FROM op_sessions WHERE token_hash=%s AND user_id IS NOT NULL", (digest(request.cookies.get(CLIENT_COOKIE, "")),))
    response = jsonify({"ok": True})
    response.delete_cookie(CLIENT_COOKIE, secure=True, httponly=True, samesite="Lax", path="/")
    return response


@api.get("/me")
def me():
    user = require_user()
    with transaction() as conn:
        from .rewards import settle_rewards
        settle_rewards(conn, user["id"])
        return jsonify(public_account(conn, user))


@api.post("/auth/password")
def change_password():
    user = require_user()
    data = request.get_json()
    old = data.get("old_password")
    require(isinstance(old, str) and 8 <= len(old) <= 256 and len(old.encode()) <= 1024,
            "Ancien mot de passe incorrect.", 400)
    attempts = [throttle("password-user", digest(str(user["id"])), 8)]
    salt, hashed = password_hash(data.get("new_password"))
    with transaction() as conn:
        fresh = row(conn, "SELECT * FROM op_users WHERE id=%s FOR UPDATE", (user["id"],))
        require(fresh and not fresh["blocked"] and not fresh["banned"], "Compte bloqué.", 403)
        require(hmac.compare_digest(password_hash(old, fresh["salt"])[1], fresh["password_hash"]),
                "Ancien mot de passe incorrect.")
        require(not hmac.compare_digest(password_hash(data["new_password"], fresh["salt"])[1], fresh["password_hash"]),
                "Choisissez un mot de passe différent.")
        conn.execute("UPDATE op_users SET salt=%s,password_hash=%s WHERE id=%s", (salt, hashed, user["id"]))
        conn.execute("DELETE FROM op_sessions WHERE user_id=%s", (user["id"],))
        token, expiry = create_session(conn, user["id"])
    clear_attempts(attempts)
    return set_cookie(jsonify({"ok": True}), token, expiry)


@api.get("/announcements")
def announcements():
    user = require_user()
    with transaction() as conn:
        published = rows(conn, """SELECT id,data,created_at,updated_at FROM op_resources
            WHERE kind='announcements' AND active AND data->>'state'='published'
            ORDER BY updated_at DESC LIMIT 50""")
        snapshots = rows(conn, """SELECT snapshot FROM op_purchases WHERE user_id=%s
                AND created_at+make_interval(days=>(snapshot->>'duration_days')::int)>now()
            UNION ALL SELECT snapshot FROM op_vip WHERE user_id=%s AND revoked_at IS NULL AND expires_at>now()""", (user["id"], user["id"]))
        import re
        levels = set()
        for snapshot in snapshots:
            match = re.match(r"VIP\s*(1[0-2]|[1-9])(?:\D|$)", snapshot["snapshot"].get("name", ""), re.I)
            if match:
                levels.add(match[1])
        return jsonify([p for p in published if p["data"].get("audience", "all") == "all"
                        or p["data"].get("audience_level") in levels])


@api.post("/gifts/redeem")
def redeem_gift():
    user = require_user()
    code = text(request.get_json().get("code"), "Code cadeau", 80)
    attempts = [throttle("gift-user", digest(str(user["id"])), 8)]
    with transaction() as conn:
        gift = row(conn, """SELECT * FROM op_resources WHERE kind='gifts'
            AND data->>'code'=%s FOR UPDATE""", (code,))
        require(gift is not None and gift["active"], "Code cadeau invalide.")
        lock(conn, f"user:{user['id']}")
        fresh = row(conn, "SELECT blocked,banned FROM op_users WHERE id=%s FOR UPDATE", (user["id"],))
        require(fresh and not fresh["blocked"] and not fresh["banned"], "Compte bloqué.", 403)
        gift_id = str(gift["id"])
        reference = f"gift:{gift_id}:{user['id']}"
        require(not row(conn, "SELECT id FROM op_ledger WHERE reference=%s", (reference,)),
                "Ce code cadeau a déjà été utilisé.", 409)
        data = gift["data"]
        require(datetime.fromisoformat(data["expires_at"]) > datetime.now(timezone.utc), "Code cadeau expiré.")
        used = row(conn, """SELECT count(*) AS n FROM op_ledger
            WHERE kind='gift' AND metadata->>'gift_id'=%s""", (gift_id,))["n"]
        require(used < data["limit"], "Ce code cadeau est épuisé.")
        ledger(conn, user["id"], "gift", data["amount"], reference, "Code cadeau", {"gift_id": gift_id})
        result = {"ok": True, "amount": data["amount"], "balance": balance(conn, user["id"])}
    clear_attempts(attempts)
    return jsonify(result)


@api.get("/team")
def team():
    user = require_user()
    with transaction() as conn:
        members = rows(conn, """WITH RECURSIVE team AS (
          SELECT id,phone,created_at,1 AS level,ARRAY[id] AS visited FROM op_users WHERE sponsor_id=%s
          UNION ALL
          SELECT u.id,u.phone,u.created_at,t.level+1,t.visited||u.id FROM op_users u JOIN team t ON u.sponsor_id=t.id
          WHERE t.level<3 AND NOT u.id=ANY(t.visited)
        ) SELECT t.*, (SELECT count(*) FROM op_purchases p WHERE p.user_id=t.id) AS purchases,
          (SELECT coalesce(sum(amount),0)::bigint FROM op_deposits d WHERE d.user_id=t.id) AS deposit_amount
          FROM team t ORDER BY created_at DESC,id DESC""", (user["id"],))
        commissions = rows(conn, """SELECT (metadata->>'level')::int AS level,sum(amount)::bigint AS amount
            FROM op_ledger WHERE user_id=%s AND kind='commission' GROUP BY metadata->>'level'""", (user["id"],))
        by_level = {r["level"]: int(r["amount"]) for r in commissions}
        levels = []
        for level, rate in enumerate(RATES, 1):
            group = [m for m in members if m["level"] == level]
            levels.append({"level": level, "rate": rate, "count": len(group), "commission": by_level.get(level, 0),
                           "members": [{"phone": m["phone"][:4] + "****" + m["phone"][-3:], "created_at": m["created_at"],
                                        "purchases": m["purchases"], "deposit_amount": int(m["deposit_amount"])} for m in group]})
    return jsonify({"total": len(members), "commissions": sum(by_level.values()), "referral_code": user["referral_code"], "levels": levels})


def page_number():
    try:
        value = int(request.args.get("page", "1"))
        require(1 <= value <= 100000, "Page invalide.")
        return value
    except ValueError:
        raise ApiError("Page invalide.")


@api.get("/activity")
def activity():
    user, page = require_user(), page_number()
    kind = request.args.get("kind")
    require(kind is None or kind in ("withdrawal", "withdrawal_refund", "deposit", "bonus", "commission", "admin_credit", "admin_debit", "purchase", "product_income", "attendance", "task", "gift"), "Type invalide.")
    with transaction() as conn:
        total = row(conn, "SELECT count(*) AS n FROM op_ledger WHERE user_id=%s AND (%s::text IS NULL OR kind=%s)", (user["id"], kind, kind))["n"]
        items = rows(conn, """SELECT id,kind,label,amount,created_at FROM op_ledger WHERE user_id=%s AND (%s::text IS NULL OR kind=%s)
            ORDER BY created_at DESC,id DESC LIMIT 30 OFFSET %s""", (user["id"], kind, kind, (page-1)*30))
    return jsonify({"items": items, "total": total, "page": page})


@api.get("/products")
def products():
    with transaction() as conn:
        return jsonify(rows(conn, "SELECT id,kind,data,active FROM op_resources WHERE kind='products' AND active ORDER BY created_at"))


@api.get("/transaction-history")
def transaction_history():
    user, page = require_user(), page_number()
    kind = request.args.get("kind")
    require(kind in ("deposit", "withdrawal"), "Type invalide.")
    with transaction() as conn:
        if kind == "deposit":
            # Successful payment requests also appear in op_deposits: include them only once.
            source = """(
                SELECT d.id,d.reference,d.amount,
                    CASE WHEN d.mode='manual' THEN 'Recharge manuelle'
                         ELSE coalesce(p.operator,'Recharge mobile') END AS channel,
                    NULL::bigint AS received_amount,'successful'::text AS status,d.created_at
                FROM op_deposits d LEFT JOIN op_payment_requests p
                    ON p.reference=d.reference AND p.user_id=d.user_id WHERE d.user_id=%s
                UNION ALL
                SELECT p.id,coalesce(p.reference,p.id::text),p.amount,p.operator,
                    NULL::bigint,CASE WHEN p.status='successful' THEN 'processing' ELSE p.status END,p.created_at
                FROM op_payment_requests p WHERE p.user_id=%s
                    AND NOT EXISTS(SELECT 1 FROM op_deposits d
                        WHERE d.reference=p.reference AND d.user_id=p.user_id)
                UNION ALL
                SELECT m.id,coalesce(m.receipt_reference,'MANUAL-REQUEST:' || m.payer_phone || ':' || m.id::text),m.amount,m.snapshot->>'operator',
                    NULL::bigint,CASE WHEN m.status='rejected' THEN 'failed' ELSE m.status END,m.created_at
                FROM op_manual_deposits m WHERE m.user_id=%s
                    AND NOT EXISTS(SELECT 1 FROM op_deposits d
                        WHERE (lower(d.reference)=lower(coalesce(m.receipt_reference,'MANUAL-REQUEST:' || m.payer_phone || ':' || m.id::text))
                            OR (m.receipt_reference IS NULL AND d.reference='MANUAL-REQUEST:' || m.id::text))
                            AND d.mode='manual' AND d.user_id=m.user_id)
            ) h"""
            args = (user["id"], user["id"], user["id"])
        else:
            # A ledger debit is not proof of an external payout. Never infer a net amount or success.
            source = """(
                SELECT id,reference,abs(amount)::bigint AS amount,
                    coalesce(metadata->>'channel','') AS channel,
                    CASE WHEN jsonb_typeof(metadata->'received_amount')='number'
                         AND metadata->>'received_amount' ~ '^[0-9]{1,12}$'
                         THEN (metadata->>'received_amount')::bigint ELSE NULL END AS received_amount,
                    coalesce(metadata->>'status','unknown') AS status,created_at
                FROM op_ledger WHERE user_id=%s AND kind='withdrawal'
            ) h"""
            args = (user["id"],)
        total = row(conn, f"SELECT count(*) AS n FROM {source}", args)["n"]
        items = rows(conn, f"SELECT * FROM {source} ORDER BY created_at DESC,id DESC LIMIT 30 OFFSET %s",
                     (*args, (page - 1) * 30))
    return jsonify({"items": items, "total": total, "page": page})


@api.get("/owned-products")
def owned_products():
    user = require_user()
    with transaction() as conn:
        from .rewards import settle_rewards
        settle_rewards(conn, user["id"])
        # Separate immutable snapshots and ledger references prevent double-counting.
        items = rows(conn, """SELECT p.id,p.amount,p.created_at,p.snapshot,
            (SELECT coalesce(sum(l.amount),0)::bigint FROM op_ledger l
             WHERE l.user_id=p.user_id AND l.kind='product_income'
                AND l.metadata->>'purchase_id'=p.id::text) AS income,
            'purchase' AS source, NULL::timestamptz AS expires_at
            FROM op_purchases p WHERE p.user_id=%s
            UNION ALL
            SELECT v.id,0 AS amount,v.created_at,v.snapshot,
                (SELECT coalesce(sum(l.amount),0)::bigint FROM op_ledger l
                 WHERE l.user_id=v.user_id AND l.kind='product_income'
                    AND l.metadata->>'vip_id'=v.id::text) AS income,
                'admin_grant' AS source,least(v.expires_at,coalesce(v.revoked_at,v.expires_at)) AS expires_at
            FROM op_vip v WHERE v.user_id=%s
                AND (v.income_enabled OR (v.revoked_at IS NULL AND v.expires_at>now()))
            ORDER BY created_at DESC,id DESC""", (user["id"], user["id"]))
    return jsonify({"items": items, "quantity": len(items), "income": sum(int(p["income"]) for p in items)})


@api.get("/wallets")
def wallets():
    user = require_user()
    with transaction() as conn:
        return jsonify(rows(conn, "SELECT id,operator,phone,holder FROM op_wallets WHERE user_id=%s ORDER BY created_at DESC", (user["id"],)))


@api.post("/wallets")
def add_wallet():
    user, data = require_user(), request.get_json()
    phone, holder = normalize(user["country"], data.get("phone")), text(data.get("holder"), "Nom du titulaire", 120)
    try:
        with transaction() as conn:
            from .finance import active_channel, locked_user
            locked_user(conn, user["id"])
            channel_id = data.get("channel_id")
            operator = data.get("operator")
            if operator is not None:
                require(operator in ("Moov", "MTN", "Orange", "Togocom", "Wave"), "Opérateur de retrait invalide.")
                require(channel_id is None, "Sélectionnez un opérateur ou un canal, pas les deux.")
                result = row(conn, """INSERT INTO op_wallets(id,user_id,operator,phone,holder)
                    VALUES(%s,%s,%s,%s,%s) RETURNING id,operator,phone,holder""",
                    (uid(), user["id"], operator, phone, holder))
                return jsonify(result), 201
            # Backwards-compatible only when there is a real active Togocel channel.
            if channel_id is None and user["country"] == "+228":
                channel = row(conn, """SELECT id FROM op_resources WHERE kind='channels' AND active
                    AND data->>'country'='+228' AND upper(data->>'operator')='TOGOCEL' ORDER BY id LIMIT 1""")
                channel_id = str(channel["id"]) if channel else None
            channel = active_channel(conn, identifier(channel_id), user["country"])
            result = row(conn, """INSERT INTO op_wallets(id,user_id,operator,phone,holder,channel_id)
                VALUES(%s,%s,%s,%s,%s,%s) RETURNING id,operator,phone,holder""",
                (uid(), user["id"], channel["data"]["operator"], phone, holder, channel["id"]))
    except UniqueViolation:
        raise ApiError("Ce portefeuille existe déjà.", 409)
    return jsonify(result), 201


@api.delete("/wallets/<wallet_id>")
def delete_wallet(wallet_id):
    user = require_user()
    with transaction() as conn:
        deleted = conn.execute("DELETE FROM op_wallets WHERE id=%s AND user_id=%s RETURNING id", (identifier(wallet_id), user["id"])).fetchone()
        require(deleted, "Portefeuille introuvable.", 404)
    return jsonify({"ok": True})


@api.get("/payment-channels/me")
def channels():
    user = require_user()
    with transaction() as conn:
        return jsonify(rows(conn, """SELECT id,kind,data,active FROM op_resources WHERE kind='channels' AND active
             AND data->>'country'=%s ORDER BY (data->>'order')::int,created_at""", (user["country"],)))
