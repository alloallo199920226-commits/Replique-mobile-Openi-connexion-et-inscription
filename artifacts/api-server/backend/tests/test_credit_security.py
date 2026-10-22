"""Adversarial API checks using disposable accounts and mocked provider calls."""
import json
from unittest.mock import patch
from psycopg.types.json import Jsonb
from . import test_platform as fixtures
from backend.app import app
from backend.config import BONUS
from backend.db import transaction, row, balance, uid
from backend.security import ADMIN_COOKIE, CLIENT_COOKIE
from backend.errors import ApiError


class CreditSecurityTests(fixtures.PlatformTestCase):
    channel_fixture = fixtures.PlatformTests.channel_fixture
    payment_fixture = fixtures.PlatformTests.payment_fixture

    def assert_no_deposit(self, user_id, initial=BONUS):
        with transaction() as conn:
            self.assertEqual(balance(conn, user_id), initial)
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_deposits WHERE user_id=%s", (user_id,))["n"], 0)

    def test_normal_user_and_anonymous_cannot_use_credit_administration(self):
        user = self.register()
        for client in (self.client, app.test_client()):
            for path in (
                "/admin/adjustments", "/admin/deposits", "/admin/vip",
                f"/admin/manual-deposits/{uid()}",
                f"/archive-admin/users/{user['id']}/credit",
                f"/archive-admin/deposits/{uid()}/approve",
            ):
                with self.subTest(path=path):
                    result = self.req("POST", path, {
                        "user_id": user["id"], "amount": 999999, "direction": "credit",
                        "verified": True, "funds_received": True, "admin": True,
                    }, client=client)
                    self.assertEqual(result.status_code, 401)
        # An ordinary session token cannot be repurposed as an admin session.
        self.client.set_cookie(ADMIN_COOKIE, self.client.get_cookie(CLIENT_COOKIE).value)
        self.assertEqual(self.req("POST", "/admin/adjustments", {"amount": 999999}).status_code, 401)
        self.assert_no_deposit(user["id"])

    def test_registration_cannot_choose_balance_or_admin_privileges(self):
        result = self.req("POST", "/auth/register", {
            "country": "+228", "phone": "90000001", "password": fixtures.PASSWORD,
            "balance": 99999999, "bonus": 99999999, "admin": True, "role": "admin",
        })
        self.assertEqual(result.status_code, 201)
        self.assert_no_deposit(result.json["id"])
        self.assertEqual(self.req("GET", "/admin/summary").status_code, 401)

    def test_manual_receipt_and_forged_success_never_credit(self):
        user, channel = self.register(), self.channel_fixture()
        result = self.req("POST", "/manual-deposits", {
            "channel_id": str(channel), "client_request_id": str(uid()), "amount": 3000,
            "payer_phone": user["phone"], "receipt_reference": "FABRICATED-TEST-ONLY",
            "status": "successful", "verified": True, "credited_at": "2026-01-01",
            "funds_received": True,
        })
        self.assertEqual(result.status_code, 200, result.json)
        self.assertEqual(result.json["status"], "pending")
        self.assert_no_deposit(user["id"])
        path = f"/admin/manual-deposits/{result.json['id']}"
        self.assertEqual(self.req("POST", path, {"status": "successful", "funds_received": True}).status_code, 401)
        # Even an administrator must explicitly confirm receipt of funds.
        self.assertEqual(self.req("POST", path, {"status": "successful"}, client=self.admin()).status_code, 400)
        self.assert_no_deposit(user["id"])

    def test_automatic_retry_ignores_forged_client_confirmation(self):
        user, payment_id, payload = self.payment_fixture()
        payload["transaction"]["status"] = "pending"
        with patch("backend.sonarapay.provider_request", return_value=payload) as provider:
            result = self.req("POST", f"/sonarapay/payments/{payment_id}/retry", {
                "status": "successful", "verified": True, "amount": 999999, "funds_received": True,
            })
            self.assertEqual(result.status_code, 200, result.json)
            self.assertEqual(result.json["status"], "pending")
            self.assertIsNone(result.json["credited_at"])
            self.assertEqual(provider.call_args.args[0], "GET")
        self.assert_no_deposit(user["id"])

    def test_foreign_payment_and_fake_callback_cannot_credit(self):
        user, payment_id, _ = self.payment_fixture()
        stranger = app.test_client()
        self.register(client=stranger)
        with patch("backend.sonarapay.provider_request") as provider:
            for method, path in (
                ("GET", f"/sonarapay/payments/{payment_id}"),
                ("POST", f"/sonarapay/payments/{payment_id}/retry"),
            ):
                self.assertEqual(self.req(method, path, client=stranger).status_code, 404)
            provider.assert_not_called()
        for path in ("/sonarapay/webhook", "/sonarapay/callback", "/deposits", "/me/balance"):
            self.assertIn(self.req("POST", path, {"status": "successful", "amount": 999999}).status_code, (404, 405))
        self.assert_no_deposit(user["id"])

    def test_failed_server_verification_never_trusts_client_success(self):
        user, payment_id, _ = self.payment_fixture()
        with patch("backend.sonarapay.provider_request", side_effect=ApiError("Refus", 502, "provider_rejected")):
            result = self.req("POST", f"/sonarapay/payments/{payment_id}/retry", {"status": "successful"})
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.json["status"], "unknown")
        self.assertIsNone(result.json["credited_at"])
        self.assert_no_deposit(user["id"])

    def test_public_config_filters_internal_fields_and_secrets(self):
        canary = "NOT-A-REAL-SECRET-SECURITY-CANARY"
        with transaction() as conn:
            conn.execute("INSERT INTO op_resources(id,kind,data) VALUES(%s,'settings',%s)",
                         (uid(), Jsonb({"about_text": "Public", "internal_key": canary,
                                       "SONARAPAY_SDK_KEY": canary, "password": canary})))
        result = self.req("GET", "/config")
        self.assertEqual(result.json["site"]["about_text"], "Public")
        self.assertNotIn(canary, json.dumps(result.json))
        for key in ("internal_key", "SONARAPAY_SDK_KEY", "password"):
            self.assertNotIn(key, result.json["site"])

    def test_api_responses_are_non_executable_and_not_cacheable(self):
        response = self.req("GET", "/config")
        self.assertEqual(response.headers["Cache-Control"], "no-store")
        self.assertIn("default-src 'none'", response.headers["Content-Security-Policy"])
        self.assertEqual(response.headers["X-Content-Type-Options"], "nosniff")
        self.assertIn("max-age=", response.headers["Strict-Transport-Security"])
