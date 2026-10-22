"""Withdrawal recipients can be linked without configuring deposit channels."""
from . import test_platform as fixtures
from backend.db import transaction, uid, row
from backend.accounting import admin_adjust


class WalletOperatorTests(fixtures.PlatformTestCase):
    product_fixture = fixtures.PlatformTests.product_fixture

    def test_all_requested_operators_can_be_saved_and_reloaded(self):
        self.register("+229")
        for index, operator in enumerate(("Moov", "MTN", "Orange", "Togocom", "Wave")):
            response = self.req("POST", "/wallets", {
                "operator": operator, "phone": f"01000000{index:02d}", "holder": "TEST HOLDER",
            })
            self.assertEqual(response.status_code, 201, response.json)
            self.assertEqual(response.json["operator"], operator)
        wallets = self.req("GET", "/wallets").json
        self.assertEqual({w["operator"] for w in wallets}, {"Moov", "MTN", "Orange", "Togocom", "Wave"})
        self.assertEqual(self.req("GET", "/payment-channels/me").json, [])

    def test_invalid_operator_is_rejected(self):
        self.register("+229")
        response = self.req("POST", "/wallets", {
            "operator": "FAKE", "phone": "0100000011", "holder": "TEST HOLDER",
        })
        self.assertEqual(response.status_code, 400, response.json)
        self.assertEqual(self.req("GET", "/wallets").json, [])

    def test_operator_wallet_withdrawal_is_pending_with_existing_safeguards(self):
        account = self.register("+229")
        wallet = self.req("POST", "/wallets", {
            "operator": "Wave", "phone": "0100000011", "holder": "TEST HOLDER",
        }).json
        body = {"amount": 1500, "wallet_id": wallet["id"], "client_request_id": uid()}
        # Saving a recipient does not bypass the active-product prerequisite.
        self.assertEqual(self.req("POST", "/withdrawals", body).status_code, 409)
        product = self.product_fixture(price=500)
        with transaction() as conn:
            admin_adjust(conn, "isolated-test", account["id"], 5000, "credit", uid())
        self.assertEqual(self.req("POST", "/purchases", {
            "product_id": product, "client_request_id": uid(),
        }).status_code, 200)
        before = self.req("GET", "/me").json["balance"]
        response = self.req("POST", "/withdrawals", body)
        self.assertEqual(response.status_code, 200, response.json)
        self.assertEqual(response.json["status"], "pending")
        self.assertEqual(response.json["fee"], 300)
        self.assertEqual(response.json["received_amount"], 1200)
        self.assertEqual(self.req("GET", "/me").json["balance"], before - 1500)
        self.assertEqual(self.req("POST", "/withdrawals", body).json["id"], response.json["id"])
        with transaction() as conn:
            saved = row(conn, "SELECT snapshot FROM op_withdrawals WHERE id=%s", (response.json["id"],))
        self.assertEqual(saved["snapshot"]["wallet"]["operator"], "Wave")
        self.assertEqual(saved["snapshot"]["channel"]["mode"], "manual")
