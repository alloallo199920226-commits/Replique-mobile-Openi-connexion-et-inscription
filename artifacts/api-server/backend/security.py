import hashlib
import hmac
import re
import secrets
from datetime import datetime, timedelta, timezone
from flask import request, g
from .config import COUNTRIES, admin_secret
from .db import transaction, row, lock
from .errors import ApiError, require

CLIENT_COOKIE = "__Host-openi"
ADMIN_COOKIE = "__Host-openi-admin"


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def normalize(code, phone):
    country = next((c for c in COUNTRIES if c["code"] == code), None)
    require(country is not None, "Pays non autorisé.")
    require(isinstance(phone, str) and len(phone) <= 40, "Numéro invalide.")
    phone = re.sub(r"[\s().-]", "", phone)
    if phone.startswith(code):
        phone = phone[len(code):]
    require(phone.isascii() and phone.isdigit() and len(phone) == country["length"], "Longueur ou format du numéro invalide.")
    return code + phone


def password_hash(password, salt=None):
    require(isinstance(password, str) and 8 <= len(password) <= 256 and len(password.encode()) <= 1024,
            "Le mot de passe doit contenir de 8 à 256 caractères.")
    salt = salt or secrets.token_hex(24)
    return salt, hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), 310_000).hex()


def create_session(conn, user_id=None, admin=False, remember=False):
    token = secrets.token_urlsafe(48)
    expiry = datetime.now(timezone.utc) + (timedelta(hours=10) if admin else timedelta(days=7 if remember else 1))
    fingerprint = digest(admin_secret()) if admin else None
    conn.execute("INSERT INTO op_sessions(token_hash,user_id,admin_fingerprint,expires_at) VALUES(%s,%s,%s,%s)",
                 (digest(token), user_id, fingerprint, expiry))
    return token, expiry


def set_cookie(response, token, expiry, admin=False):
    response.set_cookie(ADMIN_COOKIE if admin else CLIENT_COOKIE, token, expires=expiry,
                        secure=True, httponly=True, samesite="Strict" if admin else "Lax", path="/")
    return response


def current_user():
    token = request.cookies.get(CLIENT_COOKIE)
    if not token:
        return None
    with transaction() as conn:
        user = row(conn, """SELECT u.* FROM op_sessions s JOIN op_users u ON u.id=s.user_id
            WHERE s.token_hash=%s AND s.expires_at>now() AND NOT u.blocked AND NOT u.banned""", (digest(token),))
    return user


def require_user():
    user = current_user()
    require(user is not None, "Veuillez vous connecter.", 401, "unauthenticated")
    g.user = user
    return user


def require_admin():
    secret = admin_secret()
    require(secret is not None, "Administration non configurée.", 503, "admin_not_configured")
    token = request.cookies.get(ADMIN_COOKIE, "")
    with transaction() as conn:
        session = row(conn, "SELECT * FROM op_sessions WHERE token_hash=%s AND user_id IS NULL AND expires_at>now()", (digest(token),))
    require(session is not None and hmac.compare_digest(session["admin_fingerprint"], digest(secret)),
            "Session administrateur requise.", 401, "admin_unauthenticated")
    g.admin = digest(secret)
    return g.admin


def throttle(scope, subject, limit):
    """DB-shared window. Reserve an attempt before expensive password verification.

    Successful attempts are removed after verification; failures remain 15 minutes.
    Simultaneous in-flight attempts count, so concurrency cannot bypass the limit.
    """
    with transaction() as conn:
        lock(conn, f"attempt:{scope}:{subject}")
        count = row(conn, "SELECT count(*) AS n FROM op_attempts WHERE scope=%s AND subject=%s AND created_at>now()-interval '15 minutes'", (scope, subject))["n"]
        require(count < limit, "Trop de tentatives. Réessayez dans quinze minutes.", 429, "rate_limited")
        return row(conn, "INSERT INTO op_attempts(scope,subject) VALUES(%s,%s) RETURNING id", (scope, subject))["id"]


def attempt_subject():
    # ProxyFix config in app trusts the one platform reverse proxy, not arbitrary hops.
    return digest(request.remote_addr or "unknown")


def clear_attempts(ids):
    with transaction() as conn:
        conn.execute("DELETE FROM op_attempts WHERE id=ANY(%s)", (ids,))
