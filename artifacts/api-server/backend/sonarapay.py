"""SonaraPay Direct v1, server-only transport and verified, once-only credits."""
import os
import logging
import re
import threading
import time
from datetime import datetime, timezone
from urllib.parse import quote
import requests
from flask import Blueprint, jsonify, request
from .config import MIN_DEPOSIT, SONARAPAY_ENABLED, MANUAL_DEPOSITS_ONLY
from .db import transaction, row, rows, lock, uid
from .errors import ApiError, require, identifier, money
from .security import require_user, normalize, digest, throttle
from .accounting import approve_deposit, audit

api = Blueprint("payments", __name__)
STATES = {"pending", "processing", "settling", "otp_required", "successful", "failed", "unknown", "review"}
transport = requests
logger = logging.getLogger(__name__)
# IDs verified against the supplied SDK guide and the public /api/countries.
# Countries remain limited to those supported by existing account registration.
COUNTRY_OPERATORS = {
    "+229": ("BJ", "XOF", (("mtn_bj", "MTN Mobile Money"), ("moov_bj", "Moov Money"), ("celtiis_bj", "Celtiis Cash"))),
    "+228": ("TG", "XOF", (("tmoney_tg", "T-Money (Togocom)"), ("moov_tg", "Moov Money (Flooz)"))),
    "+225": ("CI", "XOF", (("orange_ci", "Orange Money"), ("mtn_ci", "MTN Mobile Money"), ("moov_ci", "Moov Money"))),
    "+226": ("BF", "XOF", (("orange_bf", "Orange Money"), ("moov_bf", "Moov Money"), ("telecel_bf", "Telecel Cash"))),
    "+237": ("CM", "XAF", (("mtn_cm", "MTN Mobile Money"), ("orange_cm", "Orange Money"))),
}


def sdk_key():
    return os.getenv("SONARAPAY_SDK_KEY", "")


def configured():
    return SONARAPAY_ENABLED and bool(sdk_key())


def public_payment(payment):
    return {k: payment[k] for k in ("id", "client_request_id", "amount", "operator", "payer_phone", "reference", "status", "ussd", "error_code", "created_at", "credited_at", "country_code", "currency")}


class ProviderError(Exception):
    def __init__(self, code):
        self.code = code


def provider_failure_category(payload):
    """Only allowlisted categories may reach diagnostics; never provider text."""
    if not isinstance(payload, dict):
        return "unspecified"
    text = " ".join(str(payload.get(k, "")) for k in ("error", "message", "code", "errorCode")).lower()
    for category, terms in (
        ("phone_validation", ("phone", "msisdn", "numéro", "numero")),
        ("operator_rejection", ("operator", "opérateur", "operateur")),
        ("country_rejection", ("country", "pays")),
        ("access_restriction", ("permission", "autoris", "désactiv", "desactiv")),
        ("balance_rejection", ("balance", "solde")),
        ("amount_validation", ("minimum", "maximum", "montant", "amount")),
    ):
        if any(term in text for term in terms):
            return category
    return "unspecified"


def provider_request(method, path, body=None, payment_id=None):
    if not SONARAPAY_ENABLED:
        raise ProviderError("disabled")
    key = sdk_key()
    if not key:
        raise ProviderError("not_configured")
    headers = {"Api-Key": key, "User-Agent": "OpeniAccountPortal/1.0", "Accept": "application/json"}
    if payment_id:
        headers["Idempotency-Key"] = payment_id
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
    if not response.ok or isinstance(payload, dict) and payload.get("success") is False:
        # Safe, country/operator-scoped evidence for real customer attempts.
        # No phone, order reference, key, OTP, raw payload or error prose.
        operator = body.get("operatorId") if isinstance(body, dict) else None
        country = body.get("countryCode") if isinstance(body, dict) else None
        known = {(c, op) for c, _, choices in COUNTRY_OPERATORS.values() for op, _ in choices}
        if (country, operator) not in known:
            country, operator = "unknown", "unknown"
        logger.warning("payment_provider_rejection action=%s http_status=%s country=%s operator=%s category=%s",
                       "create" if method == "POST" else "verify", response.status_code,
                       country, operator, provider_failure_category(payload))
    if response.status_code in (401, 403):
        raise ProviderError("provider_authentication")
    if response.status_code == 429:
        raise ProviderError("provider_rate_limited")
    if response.status_code >= 500:
        raise ProviderError("provider_unavailable")
    if response.status_code in (400, 422):
        raise ProviderError("provider_validation")
    if not response.ok or not isinstance(payload, dict) or payload.get("success") is False:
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
            mismatch |= tx.get("currency") != p["currency"]
        # The live API also returns camelCase, unlike some SDK guide examples.
        # Validate every spelling present, including conflicting duplicate aliases.
        for field, expected in (("operator_id", p["operator"]), ("customer_phone", p["payer_phone"]),
                                ("country_code", p["country_code"]), ("operatorId", p["operator"]),
                                ("customerPhone", p["payer_phone"]), ("countryCode", p["country_code"]),
                                ("operator", p["operator"]), ("phone", p["payer_phone"]),
                                ("description", f"Openi:{p['id']}"), ("country", p["country_code"])):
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


def process_payment(payment_id, retry=False, otp=None, confirm_key_rotation=False):
    with transaction() as conn:
        p = row(conn, "SELECT * FROM op_payment_requests WHERE id=%s FOR UPDATE", (payment_id,))
        require(p is not None, "Demande introuvable.", 404)
        if p["credited_at"] or p["status"] in ("failed", "review"):
            return public_payment(p)
        now = datetime.now(timezone.utc)
        if p["locked_until"] and p["locked_until"] > now:
            return public_payment(p)
        if not otp and p["checked_at"] and (now-p["checked_at"]).total_seconds() < 5:
            return public_payment(p)
        if not configured():
            return public_payment(p)
        if not p["reference"]:
            permitted = not MANUAL_DEPOSITS_ONLY and any(p["country_code"] == country and p["operator"] in dict(choices)
                            for country, _, choices in COUNTRY_OPERATORS.values())
            if not permitted:
                updated = row(conn, """UPDATE op_payment_requests SET status='review',error_code='manual_only',
                    locked_until=NULL WHERE id=%s RETURNING *""", (payment_id,))
                return public_payment(updated)
        current_fingerprint = digest(sdk_key())
        if p["key_fingerprint"] != current_fingerprint and not p["reference"]:
            # Never auto-submit on a key change. Only an explicit, authenticated
            # customer retry with separate consent can authorize this handover.
            # Keep the original order/payer/amount/idempotency key; record its
            # prior integration identity without retaining either credential.
            if not (retry and confirm_key_rotation and not otp):
                p = row(conn, """UPDATE op_payment_requests SET error_code='integration_key_changed',
                    status='unknown',ussd=NULL WHERE id=%s RETURNING *""", (payment_id,))
                return public_payment(p)
            audit(conn, "customer-retry", "payment_key_rotation", payment_id, {
                "previous_fingerprint": p["key_fingerprint"],
                "current_fingerprint": current_fingerprint,
                "reason": "explicit_customer_consent",
            })
            conn.execute("""UPDATE op_payment_requests SET key_fingerprint=%s,
                status='unknown',ussd=NULL,error_code=NULL WHERE id=%s""",
                (current_fingerprint, payment_id))
            p["key_fingerprint"] = current_fingerprint
            p["status"], p["ussd"] = "unknown", None
        # A known reference only needs an authenticated read, not another
        # payment creation. Rotation must not prevent that verification.
        # OTP responses create no provider payment: GET must not re-initiate.
        if not p["reference"] and p["status"] == "otp_required" and not otp:
            return public_payment(p)
        if otp:
            require(not p["reference"] and p["status"] == "otp_required",
                    "Aucun code OTP n’est attendu pour ce paiement.", 409)
            require(p["attempts"] < 10, "Trop de tentatives OTP. Contactez le service client.", 429)
        # A GET must never re-initiate. An explicit retry keeps the original
        # provider idempotency key and payload, even after three failed calls.
        # Otherwise the UI's safe-retry button silently becomes a no-op.
        if not p["reference"] and p["attempts"] and not otp and not retry:
            return public_payment(p)
        conn.execute("UPDATE op_payment_requests SET locked_until=now()+interval '45 seconds',checked_at=now(),attempts=attempts+%s WHERE id=%s",
                     (0 if p["reference"] else 1, payment_id))
    try:
        if not p["reference"]:
            body = {"amount": p["amount"], "currency": p["currency"], "countryCode": p["country_code"],
                    "operatorId": p["operator"], "customerPhone": p["payer_phone"], "description": f"Openi:{p['id']}"}
            if otp:
                body["otp"] = otp
            created = provider_request("POST", "/api/public/v1/payments", body, str(p["id"]))
            if created.get("requiresOtp") is True and created.get("status") == "otp_required":
                ussd = created.get("ussdCode")
                with transaction() as conn:
                    updated = row(conn, """UPDATE op_payment_requests SET status='otp_required',ussd=%s,
                        error_code=NULL,locked_until=NULL WHERE id=%s RETURNING *""",
                        (ussd if isinstance(ussd, str) and len(ussd) <= 256 else None, payment_id))
                return public_payment(updated)
            tx = get_transaction(created)
            reference = tx.get("reference")
            if not isinstance(reference, str) or not 1 <= len(reference) <= 200:
                raise ProviderError("creation_reference_missing")
            ussd = tx.get("ussd_code", tx.get("ussdCode"))
            with transaction() as conn:
                conn.execute("""UPDATE op_payment_requests SET reference=%s,ussd=%s,status='processing',initiated_at=now()
                    WHERE id=%s AND reference IS NULL""", (reference, ussd if isinstance(ussd, str) and len(ussd) <= 256 else None, payment_id))
            p["reference"] = reference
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


@api.get("/sonarapay/operators")
def operators():
    user = require_user()
    if MANUAL_DEPOSITS_ONLY or not configured():
        return jsonify([])
    settings = COUNTRY_OPERATORS.get(user["country"])
    if settings is None:
        return jsonify([])
    country, currency, choices = settings
    return jsonify([{"id": code, "name": name, "country_code": country, "currency": currency} for code, name in choices])


@api.get("/sonarapay/payments")
def list_payments():
    user = require_user()
    with transaction() as conn:
        return jsonify([public_payment(p) for p in rows(conn, "SELECT * FROM op_payment_requests WHERE user_id=%s ORDER BY created_at DESC LIMIT 100", (user["id"],))])


@api.post("/sonarapay/payments")
def create_payment():
    user, data = require_user(), request.get_json()
    require(not MANUAL_DEPOSITS_ONLY, "Les dépôts sont exclusivement manuels pour tous les pays.", 403, "manual_only")
    require(configured(), "SonaraPay non configuré : clé API SDK requise.", 503, "sonarapay_not_configured")
    amount = money(data.get("amount"))
    operator = data.get("operator")
    settings = COUNTRY_OPERATORS.get(user["country"])
    require(settings is not None, "Les recharges de votre pays sont exclusivement manuelles.", 403, "manual_only")
    country, currency, choices = settings
    require(operator in dict(choices), "Opérateur invalide pour votre pays.")
    phone = normalize(user["country"], data.get("payer_phone"))
    require(user["country"] != "+229" or phone.startswith("+22901"), "Le numéro payeur doit commencer par +22901.")
    client_id = identifier(data.get("client_request_id"))
    with transaction() as conn:
        lock(conn, f"payment-user:{user['id']}")
        existing = row(conn, "SELECT * FROM op_payment_requests WHERE user_id=%s AND client_request_id=%s", (user["id"], client_id))
        if existing:
            require((existing["amount"], existing["operator"], existing["payer_phone"]) == (amount, operator, phone),
                    "Identifiant de demande déjà utilisé avec d’autres données.", 409)
            payment_id = existing["id"]
        else:
            # Only an attempt UUID defines idempotency, not a matching payload.
            # A deliberately new payment must remain separate from old ones.
            require(amount >= MIN_DEPOSIT, f"Le dépôt minimum est de {MIN_DEPOSIT:,} FCFA.".replace(",", " "))
            n = row(conn, "SELECT count(*) AS n FROM op_payment_requests WHERE user_id=%s AND created_at>now()-interval '1 hour'", (user["id"],))["n"]
            require(n < 10, "Maximum dix nouvelles demandes par heure.", 429)
            payment_id = uid()
            conn.execute("""INSERT INTO op_payment_requests(id,user_id,client_request_id,amount,operator,payer_phone,key_fingerprint,country_code,currency)
                VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s)""", (payment_id, user["id"], client_id, amount, operator, phone, digest(sdk_key()), country, currency))
    return jsonify(process_payment(payment_id)), 201


@api.route("/sonarapay/payments/<payment_id>", methods=["GET"])
@api.route("/sonarapay/payments/<payment_id>/retry", methods=["POST"])
def payment_detail(payment_id):
    user, payment_id = require_user(), identifier(payment_id)
    with transaction() as conn:
        payment = row(conn, "SELECT id,payer_phone FROM op_payment_requests WHERE id=%s AND user_id=%s", (payment_id, user["id"]))
        require(payment, "Demande introuvable.", 404)
    data = request.get_json() if request.method == "POST" else {}
    require(isinstance(data, dict), "Données invalides.")
    otp = data.get("otp")
    confirm_rotation = data.get("confirm_key_rotation", False)
    require(isinstance(confirm_rotation, bool), "Confirmation invalide.")
    require(otp is None or isinstance(otp, str) and bool(re.fullmatch(r"[0-9A-Za-z-]{3,16}", otp)), "OTP invalide.")
    if otp:
        # Codes bypass the passive polling delay; independently cap guessing
        # across all payment attempts belonging to the same authenticated user.
        throttle("payment-otp-user", digest(str(user["id"])), 5)
        throttle("payment-otp-phone", digest(payment["payer_phone"]), 5)
    return jsonify(process_payment(payment_id, retry=request.method == "POST", otp=otp,
                                   confirm_key_rotation=confirm_rotation))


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
