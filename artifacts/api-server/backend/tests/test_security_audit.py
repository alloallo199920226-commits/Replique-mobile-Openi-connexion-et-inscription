"""Security-audit regressions. Disposable database schemas; no external traffic."""
from unittest.mock import patch
from . import test_platform as fixtures
from backend.db import transaction, row, uid
from backend.errors import ApiError
from backend.security import digest
from backend.user_maintenance import CONFIRMATION


class SecurityAuditTests(fixtures.PlatformTestCase):
    channel_fixture = fixtures.PlatformTests.channel_fixture
    payment_fixture = fixtures.PlatformTests.payment_fixture
    parallel_requests = fixtures.PlatformTests.parallel_requests

    def test_registration_limit_precedes_expensive_password_hash(self):
        with patch("backend.accounts.throttle", side_effect=ApiError("Limite", 429)), \
                patch("backend.accounts.password_hash") as expensive:
            response = self.req("POST", "/auth/register", {
                "country": "+228", "phone": "12345678", "password": fixtures.PASSWORD})
            self.assertEqual(response.status_code, 429, response.json)
            expensive.assert_not_called()

    def test_password_change_limit_precedes_expensive_new_hash(self):
        self.register()
        with patch("backend.accounts.throttle", side_effect=ApiError("Limite", 429)), \
                patch("backend.accounts.password_hash") as expensive:
            response = self.req("POST", "/auth/password", {
                "old_password": fixtures.PASSWORD, "new_password": "new-test-only-password"})
            self.assertEqual(response.status_code, 429, response.json)
            expensive.assert_not_called()

    def test_otp_attempts_are_bounded_before_any_provider_processing(self):
        account, payment, _ = self.payment_fixture()
        with patch("backend.sonarapay.process_payment", return_value={"status": "otp_required"}) as provider:
            for n in range(6):
                response = self.req("POST", f"/sonarapay/payments/{payment}/retry", {"otp": "123456"})
                self.assertEqual(response.status_code, 200 if n < 5 else 429, response.json)
            self.assertEqual(provider.call_count, 5)
            self.assertEqual(self.req("GET", f"/sonarapay/payments/{payment}").status_code, 200)
        with transaction() as conn:
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_deposits WHERE user_id=%s",
                                 (account["id"],))["n"], 0)

    def test_phone_otp_limit_cannot_be_evaded_by_changing_account(self):
        account, payment, _ = self.payment_fixture()
        with transaction() as conn:
            conn.execute("""INSERT INTO op_attempts(scope,subject)
                SELECT 'payment-otp-phone',%s FROM generate_series(1,5)""", (digest(account["phone"]),))
        with patch("backend.sonarapay.process_payment") as provider:
            response = self.req("POST", f"/sonarapay/payments/{payment}/retry", {"otp": "123456"})
            self.assertEqual(response.status_code, 429, response.json)
            provider.assert_not_called()

    def test_manual_request_limit_preserves_idempotent_recovery(self):
        account = self.register()
        channel = self.channel_fixture()
        body = {"amount": 3000, "payer_phone": account["phone"],
                "channel_id": channel, "client_request_id": uid()}
        created = self.req("POST", "/manual-deposits", body)
        self.assertEqual(created.status_code, 200, created.json)
        with transaction() as conn:
            conn.execute("""INSERT INTO op_attempts(scope,subject)
                SELECT 'manual-deposit-create',%s FROM generate_series(1,59)""", (digest(account["id"]),))
        replay = self.req("POST", "/manual-deposits", body)
        self.assertEqual(replay.json["id"], created.json["id"])
        response = self.req("POST", "/manual-deposits", {**body, "client_request_id": uid()})
        self.assertEqual(response.status_code, 429, response.json)
        with transaction() as conn:
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_manual_deposits")["n"], 1)
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_deposits")["n"], 0)

    def test_large_or_cross_origin_mutation_cannot_reach_finance(self):
        self.register()
        with patch("backend.sonarapay.process_payment") as provider:
            oversized = self.req("POST", "/sonarapay/payments", {"padding": "x" * 20000})
            self.assertEqual(oversized.status_code, 413, oversized.json)
            response = self.req("POST", "/withdrawals", {"amount": 1500}, headers={
                "Origin": "https://untrusted.example", "X-Openi-Request": "1"})
            self.assertEqual(response.status_code, 403, response.json)
            provider.assert_not_called()

    def test_simultaneous_purge_retries_execute_once(self):
        self.register()
        admin = self.admin()
        preview = self.req("GET", "/archive-admin/users-purge-preview", client=admin).json
        body = {"password": fixtures.ADMIN_PASSWORD, "confirmation": CONFIRMATION,
                "acknowledgeLoss": True, "confirmationToken": preview["confirmationToken"], "requestId": uid()}
        results = self.parallel_requests("/archive-admin/users-purge", [body, body], client=admin)
        self.assertTrue(all(r.status_code == 200 for r in results), [r.json for r in results])
        self.assertEqual(results[0].json, results[1].json)
        with transaction() as conn:
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_users")["n"], 0)
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_audit WHERE action='users_purge'")["n"], 1)
