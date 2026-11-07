"""Attempt boundaries with an in-memory SQL double; never opens a database."""
import unittest
from unittest.mock import MagicMock, patch
from flask import Flask
from backend import sonarapay as sp


class PaymentAttemptIdentityTests(unittest.TestCase):
    def setUp(self):
        self.app = Flask(__name__)
        self.app.register_blueprint(sp.api, url_prefix="/api")
        self.app.register_error_handler(sp.ApiError, lambda error: ({"code": error.code}, error.status))
        self.client = self.app.test_client()
        self.orders = {}
        self.inserts = []
        self.conn = MagicMock()
        self.conn.execute.side_effect = self.execute
        self.body = {"client_request_id": "11111111-1111-4111-8111-111111111111",
                     "amount": 3000, "operator": "mtn_bj", "payer_phone": "+2290100000000"}
        self.patches = [
            patch.object(sp, "require_user", return_value={"id": "local-user", "country": "+229"}),
            patch.object(sp, "configured", return_value=True),
            patch.object(sp, "transaction"),
            patch.object(sp, "row", side_effect=self.select),
            patch.object(sp, "sdk_key", return_value="synthetic-key"),
            patch.object(sp, "uid", side_effect=["payment-one", "payment-two"]),
            patch.object(sp, "process_payment", side_effect=lambda pid: {"id": pid, "status": "pending"}),
        ]
        for p in self.patches:
            p.start()
            self.addCleanup(p.stop)
        sp.transaction.return_value.__enter__.return_value = self.conn

    def execute(self, sql, args=()):
        if "INSERT INTO op_payment_requests" in sql:
            pid, user, client, amount, operator, phone, _, _, _ = args
            self.orders[(user, client)] = {"id": pid, "amount": amount, "operator": operator, "payer_phone": phone}
            self.inserts.append(args)
        return MagicMock()

    def select(self, conn, sql, args=()):
        if "client_request_id=%s" in sql:
            return self.orders.get(tuple(args))
        if "count(*) AS n" in sql:
            return {"n": len(self.orders)}
        raise AssertionError("Unexpected identity lookup: " + sql)

    def test_two_deliberate_attempts_with_identical_payload_are_separate(self):
        first = self.client.post("/api/sonarapay/payments", json=self.body)
        second = self.client.post("/api/sonarapay/payments", json={
            **self.body, "client_request_id": "22222222-2222-4222-8222-222222222222"})
        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 201)
        self.assertNotEqual(first.json["id"], second.json["id"])
        self.assertEqual(len(self.inserts), 2)
        self.assertEqual(self.inserts[0][3:6], self.inserts[1][3:6])

    def test_technical_replay_keeps_same_attempt_and_does_not_insert_again(self):
        first = self.client.post("/api/sonarapay/payments", json=self.body)
        replay = self.client.post("/api/sonarapay/payments", json=self.body)
        self.assertEqual(first.json["id"], replay.json["id"])
        self.assertEqual(len(self.inserts), 1)

    def test_reusing_attempt_uuid_for_changed_amount_is_rejected(self):
        self.client.post("/api/sonarapay/payments", json=self.body)
        conflict = self.client.post("/api/sonarapay/payments", json={**self.body, "amount": 6000})
        self.assertEqual(conflict.status_code, 409)
        self.assertEqual(len(self.inserts), 1)

    def test_new_attempt_still_obeys_minimum_and_creation_limit(self):
        below_minimum = self.client.post("/api/sonarapay/payments", json={**self.body, "amount": 299})
        self.assertEqual(below_minimum.status_code, 400)
        self.orders.update({("local-user", str(i)): {} for i in range(10)})
        limited = self.client.post("/api/sonarapay/payments", json=self.body)
        self.assertEqual(limited.status_code, 429)
        self.assertEqual(self.inserts, [])

    def test_current_minimum_3000_is_accepted_without_live_provider(self):
        accepted = self.client.post("/api/sonarapay/payments", json={**self.body, "amount": 3000})
        self.assertEqual(accepted.status_code, 201)
        self.assertEqual(self.inserts[0][3], 3000)
        sp.process_payment.assert_called_once_with(accepted.json["id"])

    def test_togo_new_attempts_are_also_distinct(self):
        sp.require_user.return_value = {"id": "local-user", "country": "+228"}
        body = {**self.body, "operator": "tmoney_tg", "payer_phone": "+22890000000"}
        first = self.client.post("/api/sonarapay/payments", json=body)
        second = self.client.post("/api/sonarapay/payments", json={
            **body, "client_request_id": "22222222-2222-4222-8222-222222222222"})
        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 201)
        self.assertNotEqual(first.json["id"], second.json["id"])


if __name__ == "__main__":
    unittest.main()
