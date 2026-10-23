"""Manual payout approval without a reference; isolated data, no real transfer."""
from . import test_platform as fixtures


class OptionalPayoutReferenceTests(fixtures.PlatformTestCase):
    withdrawal_fixture = fixtures.PlatformTests.withdrawal_fixture
    channel_fixture = fixtures.PlatformTests.channel_fixture
    product_fixture = fixtures.PlatformTests.product_fixture

    def test_manual_approval_without_reference_requires_confirmation_and_is_idempotent(self):
        from backend.db import uid
        self.withdrawal_fixture()
        product = self.product_fixture(price=500)
        self.assertEqual(self.req("POST", "/purchases", {
            "product_id": product, "client_request_id": uid(),
        }).status_code, 200)
        wallet = self.req("GET", "/wallets").json[0]
        before = self.req("GET", "/me").json["balance"]
        admin = self.admin()
        for index in range(2):
            created = self.req("POST", "/withdrawals", {
                "amount": 1500, "wallet_id": wallet["id"], "client_request_id": uid(),
            })
            self.assertEqual(created.status_code, 200, created.json)
            path = f"/admin/withdrawals/{created.json['id']}"
            self.assertEqual(self.req("POST", path, {"decision": "approve"}, client=admin).status_code, 400)
            approved = {"decision": "approve", "payout_sent": True}
            for _ in range(2):
                if index:
                    response = self.req("PATCH", f"/archive-admin/withdrawals/{created.json['id']}",
                                        {"status": "completed", "payoutSent": True}, client=admin)
                else:
                    response = self.req("POST", path, approved, client=admin)
                self.assertEqual(response.status_code, 200, response.json)
                self.assertEqual(response.json["status"], "successful")
                self.assertIsNone(response.json["payout_reference"])
            self.assertEqual(self.req("POST", path, {"decision": "reject", "note": "test"}, client=admin).status_code, 409)
        self.assertEqual(self.req("GET", "/me").json["balance"], before - 3000)
