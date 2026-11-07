"""Account erasure tests use disposable schemas, never production or providers."""
from unittest.mock import patch
from . import test_platform as fixtures
from backend.db import transaction, row, uid
from backend.user_maintenance import CONFIRMATION


class UserMaintenanceTests(fixtures.PlatformTestCase):
    channel_fixture = fixtures.PlatformTests.channel_fixture
    product_fixture = fixtures.PlatformTests.product_fixture
    withdrawal_fixture = fixtures.PlatformTests.withdrawal_fixture

    def payload(self, admin):
        preview = self.req("GET", "/archive-admin/users-purge-preview", client=admin)
        self.assertEqual(preview.status_code, 200, preview.json)
        return {
            "requestId": uid(), "confirmationToken": preview.json["confirmationToken"],
            "confirmation": CONFIRMATION, "password": fixtures.ADMIN_PASSWORD,
            "acknowledgeLoss": True,
        }

    def test_admin_password_phrase_acknowledgement_and_csrf_required(self):
        self.register()
        self.assertEqual(self.req("GET", "/archive-admin/users-purge-preview").status_code, 401)
        self.assertEqual(self.req("POST", "/archive-admin/users-purge", {}).status_code, 401)
        admin = self.admin()
        body = self.payload(admin)
        for field, value in (("password", "wrong"), ("confirmation", "SUPPRIMER"),
                             ("acknowledgeLoss", False), ("confirmationToken", "tampered")):
            response = self.req("POST", "/archive-admin/users-purge", {**body, field: value}, client=admin)
            self.assertIn(response.status_code, (400, 401, 409), response.json)
        self.assertEqual(self.req("POST", "/archive-admin/users-purge", body,
                                  client=admin, headers={}).status_code, 403)
        with transaction() as conn:
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_users")["n"], 1)

    def test_erasure_removes_finance_preserves_configuration_and_new_users(self):
        account, withdrawal = self.withdrawal_fixture()
        product = self.product_fixture(price=500)
        self.assertEqual(self.req("POST", "/purchases", {
            "product_id": product, "client_request_id": uid()}).status_code, 200)
        self.assertEqual(self.req("POST", "/withdrawals", withdrawal).status_code, 200)
        channel = self.channel_fixture()
        self.assertEqual(self.req("POST", "/manual-deposits", {
            "amount": 3000, "channel_id": channel, "payer_phone": account["phone"],
            "client_request_id": uid()}).status_code, 200)
        admin = self.admin()
        body = self.payload(admin)
        later_client = fixtures.app.test_client()
        later = self.register(sponsor=account, client=later_client)
        with transaction() as conn:
            resources = row(conn, "SELECT count(*) AS n FROM op_resources")["n"]
        result = self.req("POST", "/archive-admin/users-purge", body, client=admin)
        self.assertEqual(result.status_code, 200, result.json)
        self.assertEqual(result.json["deletedUsers"], 1)
        self.assertEqual(self.req("GET", "/me").status_code, 401)
        self.assertEqual(self.req("GET", "/me", client=later_client).status_code, 200)
        self.assertEqual(self.req("GET", "/archive-admin/overview?summary=true", client=admin).status_code, 200)
        with transaction() as conn:
            for table in ("op_withdrawals", "op_manual_deposits", "op_purchases", "op_wallets", "op_ledger", "op_sessions"):
                self.assertEqual(row(conn, f"SELECT count(*) AS n FROM {table} WHERE user_id=%s",
                                     (account["id"],))["n"], 0, table)
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_resources")["n"], resources)
            self.assertIsNone(row(conn, "SELECT sponsor_id FROM op_users WHERE id=%s", (later["id"],))["sponsor_id"])
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_audit WHERE action='users_purge'")["n"], 1)
        replay = self.req("POST", "/archive-admin/users-purge", body, client=admin)
        self.assertEqual(replay.json, result.json)
        self.assertEqual(self.req("GET", "/me", client=later_client).status_code, 200)

    def test_changed_finance_stale_preview_and_foreign_session_refused(self):
        self.register()
        admin = self.admin()
        body = self.payload(admin)
        other_admin = self.admin()
        self.assertEqual(self.req("POST", "/archive-admin/users-purge", body,
                                  client=other_admin).status_code, 403)
        self.req("POST", "/attendance")
        response = self.req("POST", "/archive-admin/users-purge", body, client=admin)
        self.assertEqual(response.status_code, 409, response.json)
        self.assertEqual(self.req("GET", "/me").status_code, 200)

    def test_failure_rolls_back_all_deletion(self):
        account = self.register()
        admin = self.admin()
        body = self.payload(admin)
        with patch("backend.user_maintenance.audit", side_effect=RuntimeError("isolated rollback test")):
            response = self.req("POST", "/archive-admin/users-purge", body, client=admin)
            self.assertEqual(response.status_code, 500, response.json)
        self.assertEqual(self.req("GET", "/me").status_code, 200)
        with transaction() as conn:
            self.assertIsNotNone(row(conn, "SELECT id FROM op_users WHERE id=%s", (account["id"],)))

    def test_expired_preview_refused(self):
        self.register()
        admin = self.admin()
        body = self.payload(admin)
        with patch("itsdangerous.timed.time.time", return_value=4_000_000_000):
            response = self.req("POST", "/archive-admin/users-purge", body, client=admin)
        self.assertEqual(response.status_code, 409, response.json)
        self.assertEqual(self.req("GET", "/me").status_code, 200)

    def test_settled_deposit_vip_and_gifts_are_handled_without_quota_reuse(self):
        from backend.accounting import approve_deposit
        from backend.db import ledger
        from psycopg.types.json import Jsonb
        account = self.register()
        product = self.product_fixture(price=500)
        gift_id = uid()
        with transaction() as conn:
            approve_deposit(conn, account["id"], 3000, "ISOLATED-RESET-DEPOSIT", "manual", admin="isolated-test")
            conn.execute("""INSERT INTO op_resources(id,kind,data) VALUES(%s,'gifts',%s)""",
                         (gift_id, Jsonb({"code": "ISOLATED-GIFT", "limit": 1})))
            ledger(conn, account["id"], "gift", 100, f"gift:{gift_id}:{account['id']}",
                   "Isolated gift", {"gift_id": gift_id})
            conn.execute("""INSERT INTO op_vip(id,user_id,product_id,snapshot,operation_id,expires_at)
                VALUES(%s,%s,%s,%s,%s,now()+interval '30 days')""",
                         (uid(), account["id"], product, Jsonb({"duration_days": 30}), uid()))
        admin = self.admin()
        result = self.req("POST", "/archive-admin/users-purge", self.payload(admin), client=admin)
        self.assertEqual(result.status_code, 200, result.json)
        self.assertEqual(result.json["disabledGiftCodes"], 1)
        with transaction() as conn:
            for table in ("op_users", "op_first_deposits", "op_deposits", "op_ledger", "op_vip"):
                self.assertEqual(row(conn, f"SELECT count(*) AS n FROM {table}")["n"], 0, table)
            self.assertFalse(row(conn, "SELECT active FROM op_resources WHERE id=%s", (gift_id,))["active"])
            self.assertTrue(row(conn, "SELECT active FROM op_resources WHERE id=%s", (product,))["active"])
