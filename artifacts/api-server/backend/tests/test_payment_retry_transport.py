"""Local-only payment transport/retry regression tests; no database or network."""
import unittest
from datetime import datetime, timedelta, timezone
from unittest.mock import MagicMock, patch

from backend import sonarapay as sp


class PaymentTransportTests(unittest.TestCase):
    def test_diagnostics_never_return_raw_provider_text(self):
        cases = [
            ("Invalid phone +2290100000000 private-value", "phone_validation"),
            ("Operator unavailable private-value", "operator_rejection"),
            ("Permission denied private-value", "access_restriction"),
            ("Unrecognized provider prose private-value", "unspecified"),
        ]
        for message, expected in cases:
            with self.subTest(category=expected):
                self.assertEqual(sp.provider_failure_category({"error": message}), expected)

    def test_safe_log_contains_no_payer_credentials_or_raw_error(self):
        response = MagicMock(status_code=400, ok=False)
        response.headers = {"Content-Type": "application/json"}
        response.json.return_value = {"success": False, "error": "Invalid phone +2290100000000 private-value"}
        with patch.object(sp, "SONARAPAY_ENABLED", True), \
                patch.object(sp, "sdk_key", return_value="synthetic-test-key"), \
                patch.object(sp, "transport") as transport, \
                self.assertLogs(sp.logger, level="WARNING") as logs:
            transport.request.return_value = response
            with self.assertRaises(sp.ProviderError):
                sp.provider_request("POST", "/api/public/v1/payments", {
                    "countryCode": "BJ", "operatorId": "mtn_bj",
                    "customerPhone": "+2290100000000", "otp": "123456",
                }, "synthetic-request")
        output = " ".join(logs.output)
        for allowed in ("country=BJ", "operator=mtn_bj", "http_status=400", "phone_validation"):
            self.assertIn(allowed, output)
        for private in ("+2290100000000", "private-value", "synthetic-test-key", "123456", "synthetic-request"):
            self.assertNotIn(private, output)

    def test_safe_http_error_categories(self):
        for status, code in [(400, "provider_validation"), (422, "provider_validation"),
                             (401, "provider_authentication"), (403, "provider_authentication"),
                             (429, "provider_rate_limited"), (500, "provider_unavailable"),
                             (503, "provider_unavailable")]:
            response = MagicMock(status_code=status, ok=False)
            response.headers = {"Content-Type": "application/json"}
            response.json.return_value = {"success": False, "error": "sensitive provider details"}
            with self.subTest(status=status), patch.object(sp, "SONARAPAY_ENABLED", True), \
                    patch.object(sp, "sdk_key", return_value="synthetic-test-key"), \
                    patch.object(sp, "transport") as transport:
                transport.request.return_value = response
                with self.assertRaises(sp.ProviderError) as caught:
                    sp.provider_request("POST", "/api/public/v1/payments", {}, "same-request")
                self.assertEqual(caught.exception.code, code)
                self.assertNotIn("sensitive", str(caught.exception))
                self.assertEqual(transport.request.call_args.kwargs["headers"]["Idempotency-Key"], "same-request")


class ExplicitRetryTests(unittest.TestCase):
    def payment(self, attempts=3, **overrides):
        payment = dict(id="synthetic-request", client_request_id="synthetic-client-request", user_id="synthetic-user", amount=3000,
                       country_code="BJ", currency="XOF", operator="mtn_bj",
                       payer_phone="+2290100000000", reference=None, status="unknown",
                       credited_at=None, checked_at=None, locked_until=None,
                       attempts=attempts, key_fingerprint="test-fingerprint", ussd=None,
                       error_code="provider_rejected", created_at=datetime.now(timezone.utc))
        return {**payment, **overrides}

    def run_request(self, payment, retry, confirm=False, otp=None, manual_only=False):
        with patch.object(sp, "transaction") as transaction, \
                patch.object(sp, "MANUAL_DEPOSITS_ONLY", manual_only), \
                patch.object(sp, "row", return_value=payment), \
                patch.object(sp, "configured", return_value=True), \
                patch.object(sp, "sdk_key", return_value="synthetic-test-key"), \
                patch.object(sp, "digest", return_value="test-fingerprint"), \
                patch.object(sp, "audit") as audit, \
                patch.object(sp, "settle", return_value={"status": "pending"}) as settle, \
                patch.object(sp, "provider_request") as provider:
            transaction.return_value.__enter__.return_value = MagicMock()
            provider.side_effect = [
                {"transaction": {"reference": "synthetic-reference", "status": "pending"}},
                {"transaction": {"reference": "synthetic-reference", "status": "pending"}},
            ]
            result = sp.process_payment(payment["id"], retry=retry, otp=otp,
                                        confirm_key_rotation=confirm)
            self.audit_calls = list(audit.call_args_list)
            return result, list(provider.call_args_list), settle.call_count

    def test_manual_mode_blocks_unsent_attempts_even_with_retry_consent(self):
        for overrides in ({}, {"status": "otp_required"}, {"key_fingerprint": "previous-key"}):
            with self.subTest(overrides=overrides):
                _, calls, settled = self.run_request(
                    self.payment(**overrides), retry=True, confirm=True, manual_only=True)
                self.assertEqual(calls, [])
                self.assertEqual(settled, 0)

    def test_manual_mode_preserves_verification_of_existing_provider_reference(self):
        _, calls, settled = self.run_request(
            self.payment(reference="existing-reference"), retry=True, manual_only=True)
        self.assertEqual(len(calls), 1)
        self.assertEqual(calls[0].args[0], "GET")
        self.assertEqual(settled, 1)

    def test_explicit_retry_after_three_attempts_keeps_original_key_and_payload(self):
        for attempts in (3, 4, 20):
            with self.subTest(attempts=attempts):
                payment = self.payment(attempts)
                result, calls, settled = self.run_request(payment, retry=True)
                self.assertEqual(result["status"], "pending")
                self.assertEqual(len(calls), 2)
                args = calls[0].args
                self.assertEqual(args[0], "POST")
                self.assertEqual(args[3], payment["id"])
                self.assertEqual(args[2]["customerPhone"], "+2290100000000")
                self.assertEqual(args[2]["operatorId"], "mtn_bj")
                self.assertEqual(args[2]["amount"], 3000)
                self.assertEqual(settled, 1)

    def test_get_never_reinitiates_after_three_attempts(self):
        _, calls, settled = self.run_request(self.payment(), retry=False)
        self.assertEqual(calls, [])
        self.assertEqual(settled, 0)

    def test_lock_cooldown_and_rotated_key_block_resubmission(self):
        now = datetime.now(timezone.utc)
        for overrides in ({"locked_until": now + timedelta(seconds=40)},
                          {"checked_at": now},
                          {"key_fingerprint": "previous-key"}):
            with self.subTest(overrides=overrides):
                _, calls, _ = self.run_request(self.payment(**overrides), retry=True)
                self.assertEqual(calls, [])

    def test_known_reference_is_only_verified_never_recreated(self):
        _, calls, _ = self.run_request(self.payment(reference="existing-reference"), retry=True)
        self.assertEqual(len(calls), 1)
        self.assertEqual(calls[0].args[0], "GET")

    def test_rotated_key_requires_explicit_retry_and_separate_consent(self):
        for retry, consent in ((False, False), (True, False), (False, True)):
            with self.subTest(retry=retry, consent=consent):
                _, calls, _ = self.run_request(self.payment(key_fingerprint="previous-key"),
                                              retry=retry, confirm=consent)
                self.assertEqual(calls, [])
                self.assertEqual(self.audit_calls, [])

    def test_consented_rotation_keeps_id_amount_operator_and_phone_and_audits(self):
        payment = self.payment(key_fingerprint="previous-key")
        _, calls, _ = self.run_request(payment, retry=True, confirm=True)
        self.assertEqual(len(calls), 2)
        self.assertEqual(calls[0].args[0], "POST")
        self.assertEqual(calls[0].args[3], "synthetic-request")
        self.assertEqual(calls[0].args[2], {
            "amount": 3000, "currency": "XOF", "countryCode": "BJ",
            "operatorId": "mtn_bj", "customerPhone": "+2290100000000",
            "description": "Openi:synthetic-request",
        })
        self.assertEqual(len(self.audit_calls), 1)
        self.assertEqual(self.audit_calls[0].args[4]["previous_fingerprint"], "previous-key")

    def test_rotated_key_with_known_reference_only_reads(self):
        _, calls, _ = self.run_request(
            self.payment(key_fingerprint="previous-key", reference="existing-reference"),
            retry=True, confirm=True)
        self.assertEqual(len(calls), 1)
        self.assertEqual(calls[0].args[0], "GET")
        self.assertEqual(self.audit_calls, [])

    def test_old_otp_is_never_forwarded_on_rotation(self):
        _, calls, _ = self.run_request(
            self.payment(key_fingerprint="previous-key", status="otp_required"),
            retry=True, confirm=True, otp="123456")
        self.assertEqual(calls, [])

    def test_credit_and_terminal_states_never_create_again_after_rotation(self):
        for overrides in ({"credited_at": datetime.now(timezone.utc)},
                          {"status": "failed"}, {"status": "review"}):
            with self.subTest(overrides=overrides):
                _, calls, _ = self.run_request(
                    self.payment(key_fingerprint="previous-key", **overrides),
                    retry=True, confirm=True)
                self.assertEqual(calls, [])


if __name__ == "__main__":
    unittest.main()
