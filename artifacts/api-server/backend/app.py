import json
import os
from datetime import date, datetime
from uuid import UUID
from urllib.parse import urlsplit
from flask import Flask, request, jsonify, Response
from flask.json.provider import DefaultJSONProvider
from werkzeug.middleware.proxy_fix import ProxyFix
from werkzeug.exceptions import HTTPException
from psycopg import Error as DatabaseError
from psycopg.errors import UniqueViolation, ForeignKeyViolation
from .accounts import api as account_routes
from .admin import api as admin_routes
from .archive_admin import api as archive_admin_routes
from .finance import api as finance_routes
from .rewards import start_reward_reconciler
from .sonarapay import api as payment_routes, configured, start_reconciler
from .config import BONUS, MIN_DEPOSIT, MAX_DEPOSIT, RATES, DISABLED, SITE_CONTACTS, admin_path
from .errors import ApiError, require
from .db import transaction, row


class JSONProvider(DefaultJSONProvider):
    @staticmethod
    def default(value):
        if isinstance(value, (date, datetime)):
            return value.isoformat()
        if isinstance(value, UUID):
            return str(value)
        return DefaultJSONProvider.default(value)


app = Flask(__name__, static_folder=None)
app.json = JSONProvider(app)
app.config["MAX_CONTENT_LENGTH"] = 16 * 1024
app.config["JSON_SORT_KEYS"] = False
# One Replit reverse-proxy hop. Direct internal API callers are not trusted users.
app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)


@app.before_request
def validate_request():
    if request.method in ("POST", "PUT", "PATCH", "DELETE"):
        # Requiring a non-simple header and JSON prevents browser CSRF even when
        # Origin is absent. No CORS access or preflight permission is granted.
        require(request.headers.get("X-Openi-Request") == "1", "Requête intersite refusée.", 403, "csrf")
        origin = request.headers.get("Origin")
        require(not origin or urlsplit(origin).netloc == request.host, "Origine non autorisée.", 403, "csrf")
        require(request.is_json, "Corps JSON requis.", 415)
        data = request.get_json()
        require(isinstance(data, dict), "Un objet JSON est requis.")


@app.after_request
def secure_headers(response):
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "same-origin"
    response.headers["X-Frame-Options"] = "DENY"
    return response


@app.get("/api/healthz")
def health():
    with transaction() as conn:
        row(conn, "SELECT 1")
    return jsonify({"status": "ok"})


@app.get("/api/config")
def config():
    with transaction() as conn:
        settings = row(conn, """SELECT data FROM op_resources WHERE kind='settings' AND active
            ORDER BY updated_at DESC,id DESC LIMIT 1""")
    return jsonify({"bonus": BONUS, "min_deposit": MIN_DEPOSIT, "max_deposit": MAX_DEPOSIT,
                    "rates": RATES, "sonar_configured": configured(), "admin_path": admin_path(),
                    "site": {**SITE_CONTACTS, **(settings["data"] if settings else {})}, "disabled": DISABLED})


@app.get("/api/openapi")
def openapi():
    # Serve the canonical source, not a second hand-maintained contract.
    from pathlib import Path
    return Response((Path(__file__).resolve().parents[3] / "lib/api-spec/openapi.yaml").read_text(), mimetype="application/yaml")


app.register_blueprint(account_routes, url_prefix="/api")
app.register_blueprint(payment_routes, url_prefix="/api")
app.register_blueprint(finance_routes, url_prefix="/api")
# Blueprint's own prefix must be supplied explicitly when registering.
app.register_blueprint(admin_routes, url_prefix="/api/admin")
app.register_blueprint(archive_admin_routes, url_prefix="/api/archive-admin")


@app.errorhandler(ApiError)
def api_error(error):
    return jsonify({"error": error.message, "code": error.code}), error.status


@app.errorhandler(HTTPException)
def http_error(error):
    messages = {404: "Route introuvable.", 405: "Méthode non autorisée.", 413: "Corps de requête trop volumineux.", 400: "JSON ou requête invalide."}
    return jsonify({"error": messages.get(error.code, "Requête refusée.")}), error.code


@app.errorhandler(DatabaseError)
def database_error(error):
    if isinstance(error, (UniqueViolation, ForeignKeyViolation)):
        return jsonify({"error": "Conflit de données ou ressource utilisée.", "code": "conflict"}), 409
    app.logger.error("database_operation_failed")
    return jsonify({"error": "Service de données temporairement indisponible.", "code": "database_unavailable"}), 503


@app.errorhandler(Exception)
def unexpected_error(error):
    # Never log repr(error), locals, bodies, cookies, payment responses or secrets.
    app.logger.error("unexpected_server_error type=%s", type(error).__name__)
    return jsonify({"error": "Erreur interne. Réessayez plus tard.", "code": "internal_error"}), 500


if os.getenv("OPENI_DISABLE_RECONCILER") != "1":
    start_reconciler()
    start_reward_reconciler()
