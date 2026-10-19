"""Server-only SDK transport and durable payment state machine.

The public brief does not provide SDK creation/OTP field names. Require an
explicit documented contract rather than sending an invented payment payload.
"""
import json
import os
import re
import threading
import time
from datetime import datetime, timezone
from urllib.parse import quote
import requests
from flask import Blueprint, jsonify, request
from .config import OPERATORS, MIN_DEPOSIT, SONARAPAY_ENABLED
from .db import transaction, row, rows, lock, uid
from .errors import ApiError, require, identifier, money
from .security import require_user, normalize, digest
from .accounting import approve_deposit

api = Blueprint("payments", __name__)
STATES = {"pending", "processing", "settling", "otp_required", "successful", "failed", "unknown", "review"}
transport = requests


def contract():
    try:
        value = json.loads(os.getenv("SONARAPAY_CONTRACT", "{}"))
        fields = value.get("create_fields", {})
        if (not isinstance(fields, dict) or set(fields) != {"amount", "currency", "operator", "phone", "description"}
                or not all(isinstance(s, str) and re.fullmatch(r"[a-zA-Z_][a-zA-Z0-9_]{0,63}", s) for s in fields.values())
                or len(set(fields.values())) != 5
                or not re.fullmatch(r"[a-zA-Z][a-zA-Z0-9-]{0,63}", value.get("idempotency_header", ""))
                or value["idempotency_header"].lower() in {"api-key", "host", "authorization", "content-type"}):
            return None
        return value
    except (ValueError, AttributeError, TypeError):
        return None


def configured():
    return SONARAPAY_ENABLED and bool(os.getenv("SONARAPAY_KEY") and contract())


def public_payment(payment):
    return {k: payment[k] for k in ("id", "amount", "operator", "payer_phone", "reference", "status", "ussd", "error_code", "created_at", "credited_at")}


class ProviderError(Exception):
    def __init__(self, code):
        self.code = code


def provider_request(method, path, body=None, payment_id=None):
    if not SONARAPAY_ENABLED:
        raise ProviderError("disabled")
    key = os.getenv("SONARAPAY_KEY")
    if not key or not contract():
        raise ProviderError("not_configured")
    headers = {"Api-Key": key, "User-Agent": "OpeniAccountPortal/1.0", "Accept": "application/json"}
    if payment_id:
        headers[contract()["idempotency_header"]] = payment_id
    try:
        response = transport.request(method, f"https://sonarapay.app{path}", json=body, headers=headers, timeout=(5, 20), allow_redirects=False)
    except requests.RequestException:
        raise ProviderError("network_uncertain")
    if "json" not in response.headers.get("Content-Type", "").lower():
        raise ProviderError("gateway_non_json")
    try:
        payload = response.json()
    except ValueError:
        raise ProviderError("gateway_non_json")
    if response.status_code in (401, 403):
        raise ProviderError("provider_authentication")
    if not response.ok or not isinstance(payload, dict):
        raise ProviderError("provider_rejected")
    return payload


def get_transaction(payload):
    value = payload.get("transaction")
    if not isinstance(value, dict) and isinstance(payload.get("data"), dict):
        value = payload["data"].get("transaction")
    require(isinstance(value, dict), "Réponse de vérification non conforme.", 502, "provider_schema")
    return value


def settle(payment_id, payload):
    tx = get_transaction(payload)
    with transaction() as conn:
        p = row(conn, "SELECT * FROM op_payment_requests WHERE id=%s FOR UPDATE", (payment_id,))
        if p["credited_at"]:
            return public_payment(p)
        status = tx.get("status")
        status = status if status in STATES else "unknown"
        mismatch = str(tx.get("reference", "")) != p["reference"]
        if status == "successful":
            # Decimal strings accepted only for exactly integral XOF values.
            from decimal import Decimal, InvalidOperation
            try:
                amount = Decimal(str(tx.get("amount")))
                mismatch |= not amount.is_finite() or amount != p["amount"] or amount != amount.to_integral_value()
            except InvalidOperation:
                mismatch = True
            mismatch |= tx.get("currency") != "XOF"
        for field, expected in (("operator", p["operator"]), ("phone", p["payer_phone"]),
                                ("description", f"Openi:{p['id']}"), ("country", "BJ")):
            if field in tx:
                mismatch |= tx[field] != expected
        if mismatch:
            status = "review"
        if status == "successful":
            approve_deposit(conn, p["user_id"], p["amount"], p["reference"], "automatic", verified=True)
        p = row(conn, """UPDATE op_payment_requests SET status=%s, error_code=%s, checked_at=now(),locked_until=NULL,
            credited_at=CASE WHEN %s='successful' THEN now() ELSE credited_at END
            WHERE id=%s RETURNING *""", (status, "verification_mismatch" if mismatch else None, status, payment_id))
        return public_payment(p)


def process_payment(payment_id, retry=False, otp=None):
    with transaction() as conn:
        p = row(conn, "SELECT * FROM op_payment_requests WHERE id=%s FOR UPDATE", (payment_id,))
        require(p is not None, "Demande introuvable.", 404)
        if p["credited_at"] or p["status"] in ("failed", "review"):
            return public_payment(p)
        now = datetime.now(timezone.utc)
        if p["locked_until"] and p["locked_until"] > now:
            return public_payment(p)
        if p["checked_at"] and (now-p["checked_at"]).total_seconds() < 5:
            return public_payment(p)
        # Never re-initiate under a rotated integration identity.
        if p["key_fingerprint"] != digest(os.getenv("SONARAPAY_KEY", "")):
            p = row(conn, "UPDATE op_payment_requests SET error_code='integration_key_changed' WHERE id=%s RETURNING *", (payment_id,))
            return public_payment(p)
        if not configured():
            return public_payment(p)
        if not p["reference"] and p["attempts"] and (not retry or p["attempts"] >= 3):
            return public_payment(p)
        conn.execute("UPDATE op_payment_requests SET locked_until=now()+interval '45 seconds',checked_at=now(),attempts=attempts+%s WHERE id=%s",
                     (0 if p["reference"] else 1, payment_id))
    try:
        if not p["reference"]:
            values = {"amount": p["amount"], "currency": "XOF", "operator": p["operator"],
                      "phone": p["payer_phone"], "description": f"Openi:{p['id']}"}
            body = {contract()["create_fields"][k]: v for k, v in values.items()}
            created = provider_request("POST", "/api/public/v1/payments", body, str(p["id"]))
            tx = get_transaction(created)
            reference = tx.get("reference")
            if not isinstance(reference, str) or not 1 <= len(reference) <= 200:
                raise ProviderError("creation_reference_missing")
            ussd = tx.get("ussd_code")
            with transaction() as conn:
                conn.execute("""UPDATE op_payment_requests SET reference=%s,ussd=%s,status='processing',initiated_at=now()
                    WHERE id=%s AND reference IS NULL""", (reference, ussd if isinstance(ussd, str) and len(ussd) <= 256 else None, payment_id))
            p["reference"] = reference
        if otp:
            route, field = contract().get("otp_path"), contract().get("otp_field")
            # An OTP route is never guessed. Only a documented relative route
            # anchored under this provider's payments path may be configured.
            require(isinstance(route, str) and re.fullmatch(r"/api/public/v1/payments/\{reference\}/[a-z_-]+", route)
                    and isinstance(field, str) and re.fullmatch(r"[a-zA-Z_][a-zA-Z0-9_]{0,63}", field),
                    "Le contrat OTP officiel n’est pas configuré.", 503, "otp_contract_missing")
            provider_request("POST", route.replace("{reference}", quote(p["reference"], safe="")), {field: otp}, str(p["id"]))
        verified = provider_request("GET", f"/api/public/v1/payments/{quote(p['reference'], safe='')}")
        return settle(payment_id, verified)
    except (ProviderError, ApiError) as error:
        code = error.code
        with transaction() as conn:
            updated = row(conn, """UPDATE op_payment_requests SET error_code=%s,status=CASE WHEN credited_at IS NULL THEN 'unknown' ELSE status END,
                locked_until=NULL WHERE id=%s RETURNING *""", (code, payment_id))
            return public_payment(updated)
    finally:
        # No OTP, request body, API key or raw provider response is ever persisted.
        otp = None


@api.get("/sonarapay/payments")
def list_payments():
    user = require_user()
    with transaction() as conn:
        return jsonify([public_payment(p) for p in rows(conn, "SELECT * FROM op_payment_requests WHERE user_id=%s ORDER BY created_at DESC LIMIT 100", (user["id"],))])


@api.post("/sonarapay/payments")
def create_payment():
    user, data = require_user(), request.get_json()
    require(user["country"] == "+229", "SonaraPay est réservé aux comptes du Bénin.", 403)
    require(configured(), "SonaraPay non configuré : clé et contrat SDK officiel requis.", 503, "sonarapay_not_configured")
    amount = money(data.get("amount"))
    require(amount >= MIN_DEPOSIT, "Le minimum est de 500 FCFA.")
    operator = data.get("operator")
    require(operator in OPERATORS, "Opérateur invalide.")
    phone = normalize("+229", data.get("payer_phone"))
    require(phone.startswith("+22901"), "Le numéro payeur doit commencer par +22901.")
    client_id = identifier(data.get("client_request_id"))
    with transaction() as conn:
        lock(conn, f"payment-user:{user['id']}")
        existing = row(conn, "SELECT * FROM op_payment_requests WHERE user_id=%s AND client_request_id=%s", (user["id"], client_id))
        if existing:
            require((existing["amount"], existing["operator"], existing["payer_phone"]) == (amount, operator, phone),
                    "Identifiant de demande déjà utilisé avec d’autres données.", 409)
            payment_id = existing["id"]
        else:
            # Resume an unfinished identical request instead of charging twice.
            existing = row(conn, """SELECT * FROM op_payment_requests WHERE user_id=%s AND amount=%s AND operator=%s AND payer_phone=%s
                AND status NOT IN ('successful','failed') ORDER BY created_at DESC LIMIT 1""", (user["id"], amount, operator, phone))
            if existing:
                payment_id = existing["id"]
            else:
                n = row(conn, "SELECT count(*) AS n FROM op_payment_requests WHERE user_id=%s AND created_at>now()-interval '1 hour'", (user["id"],))["n"]
                require(n < 10, "Maximum dix nouvelles demandes par heure.", 429)
                payment_id = uid()
                conn.execute("""INSERT INTO op_payment_requests(id,user_id,client_request_id,amount,operator,payer_phone,key_fingerprint)
                    VALUES(%s,%s,%s,%s,%s,%s,%s)""", (payment_id, user["id"], client_id, amount, operator, phone, digest(os.environ["SONARAPAY_KEY"])))
    return jsonify(process_payment(payment_id)), 201


@api.route("/sonarapay/payments/<payment_id>", methods=["GET"])
@api.route("/sonarapay/payments/<payment_id>/retry", methods=["POST"])
def payment_detail(payment_id):
    user, payment_id = require_user(), identifier(payment_id)
    with transaction() as conn:
        require(row(conn, "SELECT id FROM op_payment_requests WHERE id=%s AND user_id=%s", (payment_id, user["id"])), "Demande introuvable.", 404)
    otp = request.get_json().get("otp") if request.method == "POST" else None
    require(otp is None or isinstance(otp, str) and bool(re.fullmatch(r"[0-9A-Za-z-]{3,16}", otp)), "OTP invalide.")
    return jsonify(process_payment(payment_id, retry=request.method == "POST", otp=otp))


def reconciliation_loop():
    while True:
        time.sleep(60)
        if not configured():
            continue
        try:
            with transaction() as conn:
                pending = rows(conn, """SELECT id FROM op_payment_requests WHERE reference IS NOT NULL AND credited_at IS NULL
                    AND status NOT IN ('failed','review') ORDER BY checked_at NULLS FIRST LIMIT 30""")
            for p in pending:
                try:
                    process_payment(p["id"])
                except Exception:
                    # Log only controlled event names, never provider responses.
                    print("payment_reconciliation_failed", flush=True)
        except Exception:
            print("payment_reconciliation_database_unavailable", flush=True)


def start_reconciler():
    threading.Thread(target=reconciliation_loop, name="payment-reconciler", daemon=True).start()
