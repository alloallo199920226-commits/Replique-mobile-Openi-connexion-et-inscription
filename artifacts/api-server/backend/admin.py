import hmac
import re
from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from psycopg.types.json import Jsonb
from .db import transaction, row, rows, uid, lock, balance
from .config import admin_secret, COUNTRIES, DISABLED
from .security import (
    require_admin, create_session, set_cookie, digest, throttle, attempt_subject,
    clear_attempts, ADMIN_COOKIE,
)
from .errors import require, text, money, identifier, ApiError
from .accounts import public_account, page_number
from .accounting import admin_adjust, approve_deposit, audit
from .sonarapay import configured, public_payment

api = Blueprint("admin", __name__, url_prefix="/admin")


@api.route("/session", methods=["GET", "POST", "DELETE"])
def session():
    if request.method == "POST":
        secret = admin_secret()
        require(secret, "Administration non configurée : ADMIN_ACCESS_PASSWORD requis (16 à 256 caractères).", 503, "admin_not_configured")
        attempt = throttle("admin-login", attempt_subject(), 5)
        candidate = request.get_json().get("password")
        require(isinstance(candidate, str) and 16 <= len(candidate) <= 256 and hmac.compare_digest(digest(candidate), digest(secret)),
                "Accès administrateur refusé.", 401, "admin_invalid_credentials")
        with transaction() as conn:
            token, expiry = create_session(conn, admin=True)
        clear_attempts([attempt])
        return set_cookie(jsonify({"authenticated": True}), token, expiry, admin=True)
    if request.method == "DELETE":
        with transaction() as conn:
            conn.execute("DELETE FROM op_sessions WHERE token_hash=%s AND user_id IS NULL", (digest(request.cookies.get(ADMIN_COOKIE, "")),))
        response = jsonify({"ok": True})
        response.delete_cookie(ADMIN_COOKIE, secure=True, httponly=True, samesite="Strict", path="/")
        return response
    require_admin()
    return jsonify({"authenticated": True})


@api.before_request
def authorize():
    if request.endpoint != "admin.session":
        require_admin()


@api.get("/summary")
def summary():
    with transaction() as conn:
        users = row(conn, "SELECT count(*) AS n FROM op_users")["n"]
        balances = row(conn, "SELECT coalesce(sum(amount),0) AS n FROM op_ledger")["n"]
        deposits = row(conn, "SELECT coalesce(sum(amount),0) AS n FROM op_deposits")["n"]
        pending = row(conn, """SELECT (SELECT count(*) FROM op_payment_requests WHERE credited_at IS NULL AND status NOT IN ('failed','successful'))
            +(SELECT count(*) FROM op_manual_deposits WHERE status='pending')
            +(SELECT count(*) FROM op_withdrawals WHERE status='pending') AS n""")["n"]
        by_country = rows(conn, "SELECT country,count(*) AS count FROM op_users GROUP BY country ORDER BY country")
    actual = {c["country"]: c["count"] for c in by_country}
    return jsonify({"users": users, "balances": int(balances), "deposits": int(deposits), "pending_payments": pending,
                    "countries": [{"country": c["code"], "count": actual.get(c["code"], 0)} for c in COUNTRIES],
                    "sonar_configured": configured(), "disabled": DISABLED})


@api.get("/users")
def users():
    page, query = page_number(), request.args.get("q", "").strip()
    require(len(query) <= 40, "Recherche trop longue.")
    with transaction() as conn:
        total = row(conn, "SELECT count(*) AS n FROM op_users WHERE position(%s in phone)>0", (query,))["n"]
        items = rows(conn, "SELECT * FROM op_users WHERE position(%s in phone)>0 ORDER BY created_at DESC,id DESC LIMIT 30 OFFSET %s", (query, (page-1)*30))
        result = [public_account(conn, u) for u in items]
    return jsonify({"items": result, "total": total, "page": page})


@api.route("/users/<user_id>", methods=["GET", "PATCH"])
def user_detail(user_id):
    admin, user_id = require_admin(), identifier(user_id)
    with transaction() as conn:
        user = row(conn, "SELECT * FROM op_users WHERE id=%s FOR UPDATE", (user_id,))
        require(user, "Compte introuvable.", 404)
        if request.method == "PATCH":
            data = request.get_json()
            allowed = {"blocked", "banned", "withdrawals_blocked"}
            require(bool(data) and set(data) <= allowed and all(type(v) is bool for v in data.values()), "Indicateurs invalides.")
            values = {key: data.get(key, user[key]) for key in allowed}
            user = row(conn, """UPDATE op_users SET blocked=%s,banned=%s,withdrawals_blocked=%s WHERE id=%s RETURNING *""",
                       (values["blocked"], values["banned"], values["withdrawals_blocked"], user_id))
            if user["blocked"] or user["banned"]:
                conn.execute("DELETE FROM op_sessions WHERE user_id=%s", (user_id,))
            audit(conn, admin, "user_flags", user_id, data)
            return jsonify(public_account(conn, user))
        entries = rows(conn, "SELECT id,kind,label,amount,created_at FROM op_ledger WHERE user_id=%s ORDER BY created_at DESC,id DESC LIMIT 100", (user_id,))
        payments = rows(conn, "SELECT * FROM op_payment_requests WHERE user_id=%s ORDER BY created_at DESC LIMIT 100", (user_id,))
        account = public_account(conn, user)
        return jsonify({"user": account, "activity": entries, "payments": [public_payment(p) for p in payments], "vip": account["vip"]})


@api.post("/adjustments")
def adjustment(data=None):
    admin, data = require_admin(), request.get_json() if data is None else data
    with transaction() as conn:
        result = admin_adjust(conn, admin, identifier(data.get("user_id")), money(data.get("amount")),
                              data.get("direction"), identifier(data.get("operation_id")))
    return jsonify(result)


@api.post("/deposits")
def deposit():
    admin, data = require_admin(), request.get_json()
    require(data.get("funds_received") is True, "Confirmez explicitement que les fonds ont été reçus.")
    phone = text(data.get("phone"), "Numéro international", 20)
    from .security import normalize
    country = next((c for c in COUNTRIES if phone.startswith(c["code"])), None)
    require(country and normalize(country["code"], phone) == phone, "Numéro international valide d’un pays pris en charge requis.")
    with transaction() as conn:
        user = row(conn, "SELECT * FROM op_users WHERE phone=%s", (phone,))
        require(user, "Compte introuvable.", 404)
        result = approve_deposit(conn, user["id"], money(data.get("amount")), text(data.get("reference"), "Référence", 200), "manual", admin=admin)
        if not result["duplicate"]:
            audit(conn, admin, "manual_deposit", user["id"], {"amount": data["amount"], "reference": data["reference"]})
    return jsonify(result)


KINDS = {"products", "channels", "announcements", "gifts", "settings"}


def resource_data(kind, data):
    require(kind in KINDS, "Ressource inconnue.", 404)
    require(isinstance(data, dict), "Données de ressource invalides.")
    if kind == "settings":
        result = {}
        for name in ("support_url", "whatsapp_url", "telegram_group_url", "telegram_channel_url", "app_url", "service_image_url"):
            value = data.get(name, "")
            require(isinstance(value, str) and (not value or re.fullmatch(r"https://[^\s]{1,500}", value)),
                    "Lien HTTPS requis.")
            result[name] = value
        for name in ("about_text", "rules_text", "support_hours"):
            value = data.get(name, "")
            require(isinstance(value, str) and len(value) <= (5000 if name != "support_hours" else 150), "Texte trop long.")
            result[name] = value.strip()
        return result
    if kind == "products":
        daily = data.get("daily_income", 0)
        require(type(daily) is int and 0 <= daily <= 500000000, "Revenu quotidien entier positif ou nul requis.")
        image = data.get("image_url", "")
        require(isinstance(image, str) and (not image or re.fullmatch(r"https://[^\s]{1,500}", image)), "Image HTTPS requise.")
        return {"name": text(data.get("name"), "Nom", 120), "price": money(data.get("price")),
                "duration_days": bounded_int(data.get("duration_days"), 1, 3650),
                "daily_income": daily, "image_url": image}
    if kind == "channels":
        country = data.get("country")
        require(country in [c["code"] for c in COUNTRIES], "Canal manuel non autorisé pour ce pays.")
        logo = data.get("logo", "")
        require(isinstance(logo, str) and (not logo or re.fullmatch(r"https://[^\s]{1,500}", logo)), "Logo HTTPS requis.")
        template = data.get("ussd_template", "")
        require(isinstance(template, str) and len(template) <= 200, "Modèle USSD invalide (200 caractères maximum).")
        template = template.strip()
        require(not re.search(r"\{(?!amount\}|account\})[^}]*\}", template), "Variables autorisées : {amount} et {account}.")
        return {"country": country, "operator": text(data.get("operator"), "Opérateur", 80),
                "beneficiary": text(data.get("beneficiary"), "Bénéficiaire", 120),
                "merchant_account": text(data.get("merchant_account"), "Compte marchand", 80),
                "logo": logo, "ussd_template": template, "order": bounded_int(data.get("order", 0), 0, 10000)}
    if kind == "announcements":
        require(data.get("state") in ("draft", "published", "withdrawn"), "État de publication invalide.")
        return {"title": text(data.get("title"), "Titre", 150), "body": text(data.get("body"), "Texte", 5000), "state": data["state"]}
    expiry = text(data.get("expires_at"), "Expiration", 50)
    try:
        dt = datetime.fromisoformat(expiry.replace("Z", "+00:00"))
        require(dt.tzinfo is not None, "Fuseau horaire requis pour l’expiration.")
    except ValueError:
        raise ApiError("Date d’expiration invalide.")
    return {"code": text(data.get("code"), "Code", 80), "amount": money(data.get("amount")),
            "expires_at": dt.isoformat(), "limit": bounded_int(data.get("limit"), 1, 1000000)}


def bounded_int(value, minimum, maximum):
    require(type(value) is int and minimum <= value <= maximum, f"Entier entre {minimum} et {maximum} requis.")
    return value


@api.route("/resources/<kind>", methods=["GET", "POST"])
@api.route("/resources/<kind>/<resource_id>", methods=["PATCH", "DELETE"])
def resources(kind, resource_id=None):
    admin = require_admin()
    require(kind in KINDS, "Ressource inconnue.", 404)
    if resource_id:
        resource_id = identifier(resource_id)
    with transaction() as conn:
        if request.method == "GET":
            return jsonify(rows(conn, "SELECT * FROM op_resources WHERE kind=%s ORDER BY created_at DESC", (kind,)))
        old = row(conn, "SELECT * FROM op_resources WHERE kind=%s AND id=%s FOR UPDATE", (kind, resource_id)) if resource_id else None
        require(not resource_id or old, "Ressource introuvable.", 404)
        if request.method == "DELETE":
            require(kind == "products", "Désactivez cette ressource pour conserver son historique.", 409)
            linked = row(conn, """SELECT (SELECT count(*) FROM op_purchases WHERE product_id=%s)
                +(SELECT count(*) FROM op_vip WHERE product_id=%s) AS n""", (resource_id, resource_id))["n"]
            require(not linked, "Suppression refusée : achats ou attributions liés. Désactivez le produit.", 409)
            conn.execute("DELETE FROM op_resources WHERE id=%s", (resource_id,))
            audit(conn, admin, "delete_product", resource_id)
            return jsonify({"ok": True})
        body = request.get_json()
        require(type(body.get("active")) is bool, "État actif requis.")
        data = resource_data(kind, body.get("data"))
        if kind == "gifts":
            lock(conn, f"gift:{data['code']}")
            duplicate = row(conn, "SELECT id FROM op_resources WHERE kind='gifts' AND data->>'code'=%s AND id<>%s", (data["code"], resource_id or "00000000-0000-0000-0000-000000000000"))
            require(not duplicate, "Code cadeau déjà utilisé.", 409)
        if old:
            result = row(conn, "UPDATE op_resources SET data=%s,active=%s,updated_at=now() WHERE id=%s RETURNING *", (Jsonb(data), body["active"], resource_id))
        else:
            resource_id = uid()
            result = row(conn, "INSERT INTO op_resources(id,kind,data,active) VALUES(%s,%s,%s,%s) RETURNING *", (resource_id, kind, Jsonb(data), body["active"]))
        audit(conn, admin, f"{'update' if old else 'create'}_{kind}", resource_id, {"active": body["active"]})
        return jsonify(result), 200 if old else 201


@api.post("/vip")
def grant_vip(data=None):
    admin, data = require_admin(), request.get_json() if data is None else data
    user_id, product_id, operation_id = (identifier(data.get(k)) for k in ("user_id", "product_id", "operation_id"))
    with transaction() as conn:
        lock(conn, f"account:{user_id}")
        lock(conn, f"vip-operation:{operation_id}")
        old = row(conn, "SELECT * FROM op_vip WHERE operation_id=%s", (operation_id,))
        if old:
            require(str(old["user_id"]) == user_id and str(old["product_id"]) == product_id, "Opération déjà utilisée.", 409)
            return jsonify(old)
        require(row(conn, "SELECT id FROM op_users WHERE id=%s", (user_id,)), "Compte introuvable.", 404)
        product = row(conn, "SELECT * FROM op_resources WHERE id=%s AND kind='products' AND active FOR UPDATE", (product_id,))
        require(product, "Produit actif introuvable.", 404)
        lock(conn, f"vip:{user_id}:{product_id}")
        conn.execute("UPDATE op_vip SET revoked_at=now() WHERE user_id=%s AND product_id=%s AND expires_at<=now() AND revoked_at IS NULL", (user_id, product_id))
        require(not row(conn, "SELECT id FROM op_vip WHERE user_id=%s AND product_id=%s AND revoked_at IS NULL", (user_id, product_id)), "Ce VIP est déjà attribué.", 409)
        result = row(conn, """INSERT INTO op_vip(id,user_id,product_id,snapshot,operation_id,expires_at,income_enabled)
            VALUES(%s,%s,%s,%s,%s,now()+make_interval(days => %s),true) RETURNING *""",
            (uid(), user_id, product_id, Jsonb(product["data"]), operation_id, product["data"]["duration_days"]))
        audit(conn, admin, "grant_vip_free", user_id, {"vip_id": str(result["id"]), "product_id": product_id})
        return jsonify(result)


@api.delete("/vip/<vip_id>")
def revoke_vip(vip_id):
    admin = require_admin()
    with transaction() as conn:
        grant = row(conn, "SELECT user_id FROM op_vip WHERE id=%s", (identifier(vip_id),))
        require(grant, "Attribution introuvable.", 404)
        lock(conn, f"account:{grant['user_id']}")
        result = conn.execute("UPDATE op_vip SET revoked_at=coalesce(revoked_at,now()) WHERE id=%s RETURNING id", (identifier(vip_id),)).fetchone()
        require(result, "Attribution introuvable.", 404)
        from .rewards import settle_rewards
        settle_rewards(conn, grant["user_id"])
        audit(conn, admin, "revoke_vip", vip_id)
    return jsonify({"ok": True})


@api.get("/audit")
def audit_log():
    page = page_number()
    with transaction() as conn:
        total = row(conn, "SELECT count(*) AS n FROM op_audit")["n"]
        items = rows(conn, "SELECT id,action,target,detail,created_at FROM op_audit ORDER BY created_at DESC LIMIT 30 OFFSET %s", ((page-1)*30,))
    return jsonify({"items": items, "total": total, "page": page})
