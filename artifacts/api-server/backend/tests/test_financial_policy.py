"""Current financial policy, in disposable schemas; no real payment requests."""
from unittest.mock import patch

from . import test_platform as fixtures
from backend.db import transaction, row, balance, uid


class FinancialPolicyTests(fixtures.PlatformTestCase):
    # Reuse fixtures only, without inheriting historical-policy test cases.
    channel_fixture = fixtures.PlatformTests.channel_fixture
    product_fixture = fixtures.PlatformTests.product_fixture
    parallel_requests = fixtures.PlatformTests.parallel_requests
    withdrawal_fixture = fixtures.PlatformTests.withdrawal_fixture

    def test_public_and_administration_policy_agree(self):
        self.register()
        config = self.req("GET", "/config").json
        self.assertEqual((config["bonus"], config["min_deposit"]), (1500, 3000))
        admin = self.admin()
        response = self.req("GET", "/archive-admin/popup-config", client=admin)
        self.assertEqual(response.status_code, 200, response.json)
        config = response.json["config"]
        self.assertEqual(
            {key: config[key] for key in ("depositMin", "withdrawalMin", "signupBonus", "checkinBonus")},
            {"depositMin": 3000, "withdrawalMin": 1500, "signupBonus": 1500, "checkinBonus": 200},
        )
        self.assertEqual(config["withdrawalFeePercent"], 20)
        self.assertIsNone(config["maxWithdrawals"])

    def test_new_account_bonus_does_not_rewrite_existing_bonus(self):
        old = self.register()
        with transaction() as conn:
            conn.execute("UPDATE op_ledger SET amount=2300 WHERE user_id=%s AND kind='bonus'", (old["id"],))
        current = self.register()
        self.assertEqual(current["balance"], 1500)
        with transaction() as conn:
            self.assertEqual(balance(conn, old["id"]), 2300)
            self.assertEqual(balance(conn, current["id"]), 1500)
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_ledger WHERE user_id=%s AND kind='bonus'", (current["id"],))["n"], 1)

    def test_checkin_credits_200_once_even_with_concurrent_clicks(self):
        self.register()
        self.assertEqual(self.req("GET", "/attendance").json["daily_amount"], 200)
        results = self.parallel_requests("/attendance", [{}] * 5)
        self.assertTrue(all(result.status_code == 200 for result in results))
        stats = self.req("GET", "/attendance").json
        self.assertEqual((stats["days"], stats["total"], stats["daily_amount"]), (1, 200, 200))
        self.assertTrue(stats["checked_in"])
        self.req("POST", "/attendance", {})
        self.assertEqual(self.req("GET", "/me").json["balance"], 1700)

    def test_manual_minimum_and_confirmed_credit(self):
        account = self.register("+229")
        channel = self.channel_fixture("+229")
        body = {"client_request_id": uid(), "channel_id": channel, "amount": 2999,
                "payer_phone": account["phone"], "receipt_reference": "POLICY-MANUAL-ONLY-TEST"}
        rejected = self.req("POST", "/manual-deposits", body)
        self.assertEqual(rejected.status_code, 400, rejected.json)
        self.assertIn("3 000", rejected.json["error"])
        body["amount"] = 3000
        created = self.req("POST", "/manual-deposits", body)
        self.assertEqual(created.status_code, 200, created.json)
        self.assertEqual(self.req("GET", "/me").json["balance"], 1500)
        admin = self.admin()
        for _ in range(2):
            response = self.req("POST", f"/admin/manual-deposits/{created.json['id']}",
                                {"decision": "approve", "funds_received": True}, client=admin)
            self.assertEqual(response.status_code, 200, response.json)
        self.assertEqual(self.req("GET", "/me").json["balance"], 4500)

    def test_automatic_minimum_checked_before_any_provider_call(self):
        account = self.register("+229")
        body = {"client_request_id": uid(), "amount": 2999, "operator": "mtn_bj",
                "payer_phone": account["phone"]}
        with patch("backend.sonarapay.process_payment", return_value={"status": "pending"}) as process:
            rejected = self.req("POST", "/sonarapay/payments", body)
            self.assertEqual(rejected.status_code, 400, rejected.json)
            process.assert_not_called()
            with transaction() as conn:
                self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_payment_requests")["n"], 0)
            body["amount"] = 3000
            created = self.req("POST", "/sonarapay/payments", body)
            self.assertEqual(created.status_code, 201, created.json)
            self.assertEqual(process.call_count, 1)
        self.assertEqual(self.req("GET", "/me").json["balance"], 1500)

    def test_old_deposit_requests_can_be_replayed_without_duplicates(self):
        account = self.register("+229")
        channel = self.channel_fixture("+229")
        body = {"client_request_id": uid(), "channel_id": channel, "amount": 1000,
                "payer_phone": account["phone"], "receipt_reference": "LEGACY-POLICY-ONLY-TEST"}
        with patch("backend.finance.MIN_DEPOSIT", 500):
            original = self.req("POST", "/manual-deposits", body)
        self.assertEqual(original.status_code, 200, original.json)
        replay = self.req("POST", "/manual-deposits", body)
        self.assertEqual(replay.status_code, 200, replay.json)
        self.assertEqual(replay.json["id"], original.json["id"])
        admin = self.admin()
        approved = self.req("POST", f"/admin/manual-deposits/{original.json['id']}",
                            {"decision": "approve", "funds_received": True}, client=admin)
        self.assertEqual(approved.status_code, 200, approved.json)
        self.assertEqual(self.req("GET", "/me").json["balance"], 2500)
        direct = {"client_request_id": uid(), "amount": 1000, "operator": "mtn_bj", "payer_phone": account["phone"]}
        with patch("backend.sonarapay.process_payment", return_value={"status": "pending"}):
            with patch("backend.sonarapay.MIN_DEPOSIT", 500):
                original = self.req("POST", "/sonarapay/payments", direct)
            self.assertEqual(original.status_code, 201, original.json)
            self.assertEqual(self.req("POST", "/sonarapay/payments", direct).status_code, 201)
        with transaction() as conn:
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_payment_requests")["n"], 1)

    def test_withdrawal_1500_accepted_and_1499_rejected(self):
        account, body = self.withdrawal_fixture()
        product = self.product_fixture(price=500)
        self.assertEqual(self.req("POST", "/purchases", {"product_id": product, "client_request_id": uid()}).status_code, 200)
        body["amount"] = 1499
        rejected = self.req("POST", "/withdrawals", body)
        self.assertEqual(rejected.status_code, 400, rejected.json)
        self.assertIn("1 500", rejected.json["error"])
        body["amount"] = 1500
        accepted = self.req("POST", "/withdrawals", body)
        self.assertEqual(accepted.status_code, 200, accepted.json)
        self.assertEqual((accepted.json["fee"], accepted.json["received_amount"]), (300, 1200))
        replay = self.req("POST", "/withdrawals", body)
        self.assertEqual(replay.json["id"], accepted.json["id"])
        self.assertEqual(self.req("GET", "/me").json["balance"], 9500)

    def test_multiple_large_withdrawals_have_no_business_cap(self):
        from backend.accounting import admin_adjust
        account, body = self.withdrawal_fixture()
        product = self.product_fixture(price=500)
        self.assertEqual(self.req("POST", "/purchases", {
            "product_id": product, "client_request_id": uid()}).status_code, 200)
        with transaction() as conn:
            for _ in range(3):
                admin_adjust(conn, "isolated-test", account["id"], 500_000_000, "credit", uid())
        before = self.req("GET", "/me").json["balance"]
        for _ in range(2):
            payload = {**body, "amount": 600_000_003, "client_request_id": uid()}
            response = self.req("POST", "/withdrawals", payload)
            self.assertEqual(response.status_code, 200, response.json)
            self.assertEqual((response.json["fee"], response.json["received_amount"]),
                             (120_000_000, 480_000_003))
            self.assertEqual(self.req("POST", "/withdrawals", payload).json["id"], response.json["id"])
        self.assertEqual(self.req("GET", "/me").json["balance"], before - 1_200_000_006)
        rejected = self.req("POST", "/withdrawals", {
            **body, "amount": before, "client_request_id": uid()})
        self.assertEqual(rejected.status_code, 409, rejected.json)
        self.assertEqual(rejected.json["code"], "insufficient_funds")

    def test_invalid_withdrawal_numbers_do_not_create_holds(self):
        self.register()
        before = self.req("GET", "/me").json["balance"]
        for amount in (True, "1500", 1500.5, 0, -1500, 2**63):
            response = self.req("POST", "/withdrawals", {
                "amount": amount, "wallet_id": uid(), "client_request_id": uid()})
            self.assertEqual(response.status_code, 400, response.json)
        self.assertEqual(self.req("GET", "/me").json["balance"], before)
