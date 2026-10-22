"""Manual app payments must not require a USSD template."""
from . import test_platform as fixtures
from backend.db import uid


class ManualChannelsTests(fixtures.PlatformTestCase):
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
