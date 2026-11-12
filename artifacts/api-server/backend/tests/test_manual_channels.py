"""Manual app payments must not require a USSD template."""
from . import test_platform as fixtures
from backend.db import uid
from backend.config import COUNTRIES
from backend import sonarapay
from unittest.mock import patch


class ManualChannelsTests(fixtures.PlatformTestCase):
    channel_fixture = fixtures.PlatformTests.channel_fixture
    parallel_requests = fixtures.PlatformTests.parallel_requests

    @patch.object(sonarapay, "MANUAL_DEPOSITS_ONLY", True)
    def test_every_country_uses_manual_deposits_when_forced(self):
        for country in COUNTRIES:
            with self.subTest(country=country["code"]):
                account = self.register(country["code"])
                self.assertEqual(self.req("GET", "/sonarapay/operators").json, [])
                response = self.req("POST", "/sonarapay/payments", {
                    "client_request_id": uid(), "amount": 3000,
                    "operator": "mtn_bj", "payer_phone": account["phone"],
                })
                self.assertEqual(response.status_code, 403, response.json)
                self.assertEqual(response.json["code"], "manual_only")
                channel_id = self.channel_fixture(country["code"])
                before = self.req("GET", "/me").json["balance"]
                response = self.req("POST", "/manual-deposits", {
                    "client_request_id": uid(), "channel_id": channel_id,
                    "amount": 3000, "payer_phone": account["phone"],
                })
                self.assertEqual(response.status_code, 200, response.json)
                self.assertEqual(response.json["status"], "pending")
                self.assertEqual(self.req("GET", "/me").json["balance"], before)

    def test_automatic_country_catalog_is_restored(self):
        expected = {
            "+229": {"mtn_bj", "moov_bj", "celtiis_bj"},
            "+228": {"tmoney_tg", "moov_tg"},
            "+225": {"orange_ci", "mtn_ci", "moov_ci"},
            "+226": set(),
            "+237": {"mtn_cm", "orange_cm"},
            "+227": set(),
        }
        self.assertFalse(sonarapay.MANUAL_DEPOSITS_ONLY)
        for country, operators in expected.items():
            with self.subTest(country=country):
                account = self.register(country)
                self.assertEqual(
                    {choice["id"] for choice in self.req("GET", "/sonarapay/operators").json},
                    operators)
                with patch.object(sonarapay, "process_payment", return_value={"status": "pending"}) as process:
                    for operator in sorted(operators):
                        response = self.req("POST", "/sonarapay/payments", {
                            "client_request_id": uid(), "amount": 3000,
                            "operator": operator, "payer_phone": account["phone"],
                        })
                        self.assertEqual(response.status_code, 201, response.json)
                    self.assertEqual(process.call_count, len(operators))
                if not operators:
                    response = self.req("POST", "/sonarapay/payments", {
                        "client_request_id": uid(), "amount": 3000,
                        "operator": "airtel_ne", "payer_phone": account["phone"],
                    })
                    self.assertEqual(response.status_code, 403, response.json)
                    self.assertEqual(response.json["code"], "manual_only")

    def test_burkina_manual_declarations_remain_available_and_do_not_credit(self):
        account = self.register("+226")
        self.assertEqual(self.req("GET", "/sonarapay/operators").json, [])
        with patch.object(sonarapay, "process_payment") as process:
            for operator in ("orange_bf", "moov_bf", "telecel_bf"):
                response = self.req("POST", "/sonarapay/payments", {
                    "client_request_id": uid(), "amount": 3000,
                    "operator": operator, "payer_phone": account["phone"],
                })
                self.assertEqual(response.status_code, 403, response.json)
                self.assertEqual(response.json["code"], "manual_only")
            process.assert_not_called()
        channel_id = self.channel_fixture("+226")
        before = self.req("GET", "/me").json["balance"]
        response = self.req("POST", "/manual-deposits", {
            "client_request_id": uid(), "channel_id": channel_id,
            "amount": 3000, "payer_phone": account["phone"],
        })
        self.assertEqual(response.status_code, 200, response.json)
        self.assertEqual(response.json["status"], "pending")
        self.assertEqual(self.req("GET", "/me").json["balance"], before)

    def test_declaration_without_receipt_is_pending_idempotent_and_visible(self):
        account = self.register("+229")
        channel_id = self.channel_fixture("+229")
        before = self.req("GET", "/me").json["balance"]
        payer = "+2290199988877"
        body = {"client_request_id": uid(), "channel_id": channel_id, "amount": 3000,
                "payer_phone": payer}
        created = self.req("POST", "/manual-deposits", body)
        self.assertEqual(created.status_code, 200, created.json)
        self.assertEqual(created.json["status"], "pending")
        self.assertIsNone(created.json["receipt_reference"])
        repeated = self.parallel_requests("/manual-deposits", [body] * 4)
        self.assertTrue(all(r.status_code == 200 and r.json["id"] == created.json["id"]
                            for r in repeated), [r.json for r in repeated])
        self.assertEqual(len(self.req("GET", "/manual-deposits").json), 1)
        self.assertEqual(self.req("GET", "/me").json["balance"], before)
        self.assertEqual(self.req("POST", "/manual-deposits", {**body, "amount": 3001}).status_code, 409)
        # A deliberate new declaration is independent of the preceding one.
        another = self.req("POST", "/manual-deposits", {**body, "client_request_id": uid()})
        self.assertEqual(another.status_code, 200, another.json)
        self.assertNotEqual(another.json["id"], created.json["id"])
        admin = self.admin()
        finance = self.req("GET", "/admin/finance", client=admin)
        self.assertEqual(finance.status_code, 200, finance.json)
        self.assertIn(created.json["id"], [d["id"] for d in finance.json["deposits"]])
        queue = self.req("GET", "/archive-admin/transaction-history?type=deposit&status=pending", client=admin)
        self.assertEqual(queue.status_code, 200, queue.json)
        self.assertEqual(queue.json["total"], 2, queue.json)
        self.assertIn(created.json["id"], [d["id"] for d in queue.json["transactions"]])
        expected_reference = f"MANUAL-REQUEST:{payer}:{created.json['id']}"
        listed = next(d for d in queue.json["transactions"] if d["id"] == created.json["id"])
        self.assertEqual(listed["reference"], expected_reference)
        self.assertNotIn(account["phone"], expected_reference)
        pending_history = self.req("GET", "/transaction-history?kind=deposit").json
        self.assertIn(expected_reference, [d["reference"] for d in pending_history["items"]])
        path = f"/admin/manual-deposits/{created.json['id']}"
        self.assertEqual(self.req("POST", path, {"decision": "approve"}, client=admin).status_code, 400)
        for _ in range(2):
            approved = self.req("POST", path, {"decision": "approve", "funds_received": True}, client=admin)
            self.assertEqual(approved.status_code, 200, approved.json)
        self.assertEqual(self.req("GET", "/me").json["balance"], before + 3000)
        # One settled request plus the other pending declaration, no double row.
        history = self.req("GET", "/transaction-history?kind=deposit").json
        self.assertEqual(history["total"], 2, history)
        self.assertIn(expected_reference, [d["reference"] for d in history["items"]])
        archive = self.req("GET", "/archive-admin/transaction-history?type=deposit", client=admin).json
        self.assertEqual(archive["total"], 2, archive)

    def test_legacy_settlement_is_not_credited_twice_after_reference_change(self):
        account = self.register("+229")
        channel_id = self.channel_fixture("+229")
        before = self.req("GET", "/me").json["balance"]
        created = self.req("POST", "/manual-deposits", {
            "client_request_id": uid(), "channel_id": channel_id, "amount": 3000,
            "payer_phone": account["phone"]})
        self.assertEqual(created.status_code, 200, created.json)
        legacy_reference = f"MANUAL-REQUEST:{created.json['id']}"
        with fixtures.transaction() as conn:
            fixtures.approve_deposit(conn, account["id"], 3000, legacy_reference,
                                     "manual", admin="isolated-legacy-test")
        admin = self.admin()
        for _ in range(2):
            approved = self.req("POST", f"/admin/manual-deposits/{created.json['id']}",
                                {"decision": "approve", "funds_received": True}, client=admin)
            self.assertEqual(approved.status_code, 200, approved.json)
        self.assertEqual(self.req("GET", "/me").json["balance"], before + 3000)
        self.assertEqual(self.req("GET", "/transaction-history?kind=deposit").json["total"], 1)
        archive = self.req("GET", "/archive-admin/transaction-history?type=deposit", client=admin).json
        self.assertEqual(archive["total"], 1, archive)

    def test_bad_provided_receipt_is_still_rejected(self):
        account = self.register("+229")
        channel_id = self.channel_fixture("+229")
        for receipt in ("", "AB", 123):
            response = self.req("POST", "/manual-deposits", {
                "client_request_id": uid(), "channel_id": channel_id, "amount": 3000,
                "payer_phone": account["phone"], "receipt_reference": receipt})
            self.assertEqual(response.status_code, 400, response.json)

    def test_wave_ci_without_ussd_can_be_created_edited_and_used(self):
        account = self.register("+225")
        admin = self.admin()
        channel = {"country": "Côte d’Ivoire", "countryCode": "+225", "operatorName": "Wave",
                   "receiverNumber": "0700000000", "receiverName": "TEST MERCHANT",
                   "logoUrl": "", "logoColor": "#123456", "logoText": "WAVE"}
        response = self.req("POST", "/archive-admin/payment-channels", channel, client=admin)
        self.assertEqual(response.status_code, 200, response.json)
        channel_id = response.json["resource"]["id"]
        response = self.req("PATCH", f"/archive-admin/payment-channels/{channel_id}",
                            {**channel, "ussdTemplate": "  "}, client=admin)
        self.assertEqual(response.status_code, 200, response.json)
        available = self.req("GET", "/payment-channels/me").json
        self.assertEqual(available[0]["data"]["ussd_template"], "")
        before = self.req("GET", "/me").json["balance"]
        response = self.req("POST", "/manual-deposits", {
            "client_request_id": uid(), "channel_id": channel_id, "amount": 3000,
            "payer_phone": account["phone"], "receipt_reference": "WAVE-TEST-RECEIPT",
        })
        self.assertEqual(response.status_code, 200, response.json)
        self.assertEqual(response.json["status"], "pending")
        self.assertEqual(self.req("GET", "/me").json["balance"], before)

    def test_ussd_validation_still_rejects_invalid_templates(self):
        self.register()
        admin = self.admin()
        base = {"countryCode": "+225", "operatorName": "Wave", "receiverNumber": "0700000000",
                "receiverName": "TEST MERCHANT"}
        for invalid in (123, None, "x" * 201, "*123*{pin}#"):
            response = self.req("POST", "/archive-admin/payment-channels",
                                {**base, "ussdTemplate": invalid}, client=admin)
            self.assertEqual(response.status_code, 400, response.json)
        response = self.req("POST", "/archive-admin/payment-channels",
                            {**base, "ussdTemplate": "*123*{account}*{amount}#"}, client=admin)
        self.assertEqual(response.status_code, 200, response.json)
