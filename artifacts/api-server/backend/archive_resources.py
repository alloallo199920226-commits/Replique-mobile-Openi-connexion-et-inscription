"""Translate the uploaded administration contract onto existing resources.

No imported database or alternate account/ledger is used.
"""
import re
import secrets
from datetime import datetime, timedelta, timezone
from psycopg.types.json import Jsonb
from .db import uid, row, rows, lock
from .errors import require, text, identifier
from .admin import resource_data
from .accounting import audit
from .config import COUNTRIES

KINDS = {"products": ("products", "products"), "payment-channels": ("channels", "channels"),
         "announcements": ("announcements", "announcements"), "gift-codes": ("gifts", "codes")}


def public_resource(conn, record):
    d, kind = record["data"], record["kind"]
    result = {"id": str(record["id"]), "active": record["active"], "createdAt": record["created_at"],
              "updatedAt": record["updated_at"]}
    if kind == "products":
        result.update(name=d["name"], price=d["price"], dailyIncome=d.get("daily_income", 0),
                      durationDays=d["duration_days"], totalIncome=d.get("daily_income", 0) * d["duration_days"])
    elif kind == "channels":
        country = next((c["name"] for c in COUNTRIES if c["code"] == d["country"]), d["country"])
        result.update(isActive=record["active"], country=country, countryCode=d["country"], operatorName=d["operator"],
                      receiverNumber=d["merchant_account"], receiverName=d["beneficiary"],
                      ussdTemplate=d.get("ussd_template", ""), logoUrl=d.get("logo", ""),
                      logoColor=d.get("archive_logo_color", "#16397c"), logoText=d.get("archive_logo_text", ""))
    elif kind == "announcements":
        result.update(title=d["title"], content=d["body"], status="published" if record["active"] and d["state"] == "published" else "draft",
                      publishedAt=d.get("published_at"), kind=d.get("kind", "announcement"),
                      audience=d.get("audience", "all"), audienceLevel=d.get("audience_level", ""))
    elif kind == "gifts":
        used = row(conn, "SELECT count(*) AS n FROM op_ledger WHERE reference LIKE %s", (f"gift:{record['id']}:%",))["n"]
        result.update(code=d["code"], amount=d["amount"], maxRedemptions=d["limit"],
                      redemptions=used, expiresAt=d["expires_at"])
    return result


def list_resources(conn, segment):
    kind, _ = KINDS[segment]
    return [public_resource(conn, r) for r in rows(conn, "SELECT * FROM op_resources WHERE kind=%s ORDER BY created_at DESC,id DESC", (kind,))
            if kind != "gifts" or r["active"]]


def translate(kind, body, prior):
    old = prior["data"] if prior else {}
    if kind == "products":
        days, daily = body.get("durationDays"), body.get("dailyIncome")
        require(type(days) is int and type(daily) is int, "Durée et revenu entiers requis.")
        require(body.get("totalIncome") == days * daily, "Le revenu total doit être égal au revenu quotidien multiplié par la durée.")
        return resource_data(kind, {**old, "name": body.get("name"), "price": body.get("price"),
            "duration_days": days, "daily_income": daily})
    if kind == "channels":
        country = next((c for c in COUNTRIES if c["code"] == body.get("countryCode")), None)
        require(country, "Pays non pris en charge.")
        result = resource_data(kind, {"country": country["code"], "operator": body.get("operatorName"),
            "merchant_account": body.get("receiverNumber"), "beneficiary": body.get("receiverName"),
            "ussd_template": body.get("ussdTemplate", ""), "logo": body.get("logoUrl", ""), "order": old.get("order", 0)})
        color = body.get("logoColor", "#16397c")
        require(isinstance(color, str) and re.fullmatch(r"#[0-9a-fA-F]{6}", color), "Couleur hexadécimale requise.")
        result.update(archive_logo_color=color, archive_logo_text=str(body.get("logoText", ""))[:80])
        return result
    if kind == "announcements":
        audience, typ = body.get("audience", "all"), body.get("kind", "announcement")
        require(audience in ("all", "level") and typ in ("announcement", "notification"), "Destinataires ou type invalides.")
        level = str(body.get("audienceLevel", "")).strip().upper().replace("VIP", "").strip()
        require(audience != "level" or re.fullmatch(r"(?:[1-9]|1[0-2])", level), "Niveau VIP entre 1 et 12 requis.")
        result = resource_data(kind, {"title": body.get("title"), "body": body.get("content", ""), "state": "draft"})
        result.update(audience=audience, kind=typ, audience_level=level if audience == "level" else "")
        return result
    days = body.get("expiresInDays", 30)
    require(type(days) is int and 1 <= days <= 365, "Expiration entre 1 et 365 jours requise.")
    code = text(body.get("code", "") or secrets.token_hex(16).upper(), "Code", 64).upper()
    require(re.fullmatch(r"[A-Z0-9_-]{16,64}", code), "Le code cadeau doit contenir 16 à 64 caractères.")
    return resource_data(kind, {"code": code, "amount": body.get("amount"),
        "limit": body.get("maxRedemptions", 1),
        "expires_at": (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()})


def handle_resource(conn, actor, segment, ident, action, method, body):
    kind, list_key = KINDS[segment]
    if method == "GET" and ident is None:
        return {list_key: list_resources(conn, segment)}
    require(method in ("POST", "PATCH", "DELETE"), "Méthode non autorisée.", 405)
    prior = None
    if ident:
        ident = identifier(ident)
        prior = row(conn, "SELECT * FROM op_resources WHERE id=%s AND kind=%s FOR UPDATE", (ident, kind))
        require(prior, "Ressource introuvable.", 404)
    else:
        require(method == "POST" and not action, "Méthode non autorisée.", 405)
    active = prior["active"] if prior else kind != "announcements"
    data = dict(prior["data"]) if prior else {}
    if kind == "products" and action == "permanent" and method == "DELETE":
        linked = row(conn, """SELECT (SELECT count(*) FROM op_purchases WHERE product_id=%s)
            +(SELECT count(*) FROM op_vip WHERE product_id=%s) AS n""", (ident, ident))["n"]
        require(not linked, "Produit déjà acheté ou attribué : désactivez-le pour conserver son historique.", 409)
        conn.execute("DELETE FROM op_resources WHERE id=%s", (ident,))
        audit(conn, actor, "delete_product", ident)
        return {"ok": True}
    if method == "DELETE":
        active = False
    elif kind == "products" and action == "activate":
        active = True
    elif kind == "announcements" and action in ("publish", "withdraw"):
        active = action == "publish"
        data.update(state="published" if active else "withdrawn", published_at=datetime.now(timezone.utc).isoformat() if active else None)
    elif kind == "channels" and method == "PATCH" and set(body) == {"isActive"}:
        require(type(body["isActive"]) is bool, "État du canal invalide.")
        active = body["isActive"]
    else:
        require(not action, "Action inconnue.", 404)
        require(not prior or kind != "announcements" or data.get("state") != "published", "Retirez l'annonce avant de la modifier.", 409)
        data = translate(kind, body, prior)
    if kind == "gifts":
        lock(conn, f"gift:{data['code']}")
        duplicate = row(conn, """SELECT id FROM op_resources WHERE kind='gifts' AND data->>'code'=%s AND id<>%s""",
                        (data["code"], ident or "00000000-0000-0000-0000-000000000000"))
        require(not duplicate, "Code cadeau déjà utilisé.", 409)
    if prior:
        result = row(conn, "UPDATE op_resources SET data=%s,active=%s,updated_at=now() WHERE id=%s RETURNING *", (Jsonb(data), active, ident))
    else:
        ident = uid()
        result = row(conn, "INSERT INTO op_resources(id,kind,data,active) VALUES(%s,%s,%s,%s) RETURNING *", (ident, kind, Jsonb(data), active))
    audit(conn, actor, f"archive_{method.lower()}_{kind}", ident, {"action": action, "active": active})
    return {"ok": True, "resource": public_resource(conn, result)}
