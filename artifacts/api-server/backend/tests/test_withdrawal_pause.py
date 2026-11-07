from datetime import datetime, timezone
from unittest.mock import patch
from . import test_platform as fixtures
from backend.db import transaction, row, uid
from backend.policy import withdrawal_window_open, window_override, withdrawal_closed_message, WITHDRAWAL_ZONE


class WithdrawalPauseTests(fixtures.PlatformTestCase):
    def local(self, day, hour, minute=0, second=0):
        return datetime(2026, 10, day, hour, minute, second, tzinfo=WITHDRAWAL_ZONE)

    def test_exact_reopening_and_normal_hours_next_day(self):
        with transaction() as conn:
            for instant, expected in (
                (self.local(22, 18, 49), False),
                (self.local(22, 20, 14, 59), False),
                (self.local(22, 20, 15), True),
                (self.local(22, 23, 59), True),
                (self.local(23, 0), False),
                (self.local(23, 10), True),
                (self.local(23, 18), True),
            ):
                with self.subTest(instant=instant):
                    self.assertEqual(withdrawal_window_open(conn, instant), expected)
                    self.assertEqual(withdrawal_window_open(conn, instant.astimezone(timezone.utc)), expected)

    def test_old_override_does_not_prevent_requested_schedule(self):
        with transaction() as conn:
            conn.execute("""INSERT INTO op_console_state(key,value,updated_at)
                VALUES('withdrawal_window','closed',%s)""", (self.local(21, 15),))
            self.assertEqual(window_override(conn, self.local(22, 20, 15)), "open")
            self.assertTrue(withdrawal_window_open(conn, self.local(22, 20, 15)))

    def test_later_administrative_decision_remains_effective(self):
        with transaction() as conn:
            conn.execute("""INSERT INTO op_console_state(key,value,updated_at)
                VALUES('withdrawal_window','closed',%s)""", (self.local(22, 20, 16),))
            self.assertFalse(withdrawal_window_open(conn, self.local(22, 20, 17)))

    def test_closed_submission_cannot_hold_or_spend_user_funds(self):
        user = self.register()
        before = self.req("GET", "/me").json["balance"]
        # No valid wallet is needed: the closed-window check runs before any
        # funds or wallet mutation. Patch only the clock/policy, not accounting.
        with patch("backend.finance.withdrawal_window_open", return_value=False):
            response = self.req("POST", "/withdrawals", {
                "client_request_id": str(uid()), "wallet_id": str(uid()), "amount": 1500,
            })
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.json["code"], "withdrawal_window_closed")
        self.assertEqual(self.req("GET", "/me").json["balance"], before)
        with transaction() as conn:
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_withdrawals WHERE user_id=%s", (user["id"],))["n"], 0)

    def test_closed_message_has_the_announced_local_time(self):
        self.assertIn("20 h 15", withdrawal_closed_message(self.local(22, 20, 0)))

    def test_evening_open_supersedes_old_closure_and_ends_exactly_at_midnight(self):
        with transaction() as conn:
            conn.execute("""INSERT INTO op_console_state(key,value,updated_at)
                VALUES('withdrawal_window','closed',%s)""", (self.local(22, 20, 30),))
            for instant, expected in (
                (self.local(22, 20, 34, 40), False),
                (self.local(22, 20, 34, 41), True),
                (self.local(22, 23, 59, 59), True),
                (self.local(23, 0), False),
                (self.local(23, 9, 59), False),
                (self.local(23, 10), True),
                (self.local(23, 18), True),
            ):
                with self.subTest(instant=instant):
                    self.assertEqual(withdrawal_window_open(conn, instant), expected)
                    self.assertEqual(withdrawal_window_open(conn, instant.astimezone(timezone.utc)), expected)

    def test_manual_change_after_evening_open_remains_prioritary(self):
        with transaction() as conn:
            conn.execute("""INSERT INTO op_console_state(key,value,updated_at)
                VALUES('withdrawal_window','closed',%s)""", (self.local(22, 20, 35),))
            self.assertFalse(withdrawal_window_open(conn, self.local(22, 20, 36)))
            conn.execute("UPDATE op_console_state SET value='open' WHERE key='withdrawal_window'")
            self.assertTrue(withdrawal_window_open(conn, self.local(22, 20, 36)))

    def test_nigeria_daily_boundaries_and_utc_conversion(self):
        self.assertEqual(WITHDRAWAL_ZONE.key, "Africa/Lagos")
        with transaction() as conn:
            for instant, expected in (
                (datetime(2026, 11, 7, 8, 59, 59, tzinfo=timezone.utc), False),
                (datetime(2026, 11, 7, 9, 0, 0, tzinfo=timezone.utc), True),
                (datetime(2026, 11, 7, 17, 0, 0, tzinfo=timezone.utc), True),
                (datetime(2026, 11, 7, 22, 59, 59, tzinfo=timezone.utc), True),
                (datetime(2026, 11, 7, 23, 0, 0, tzinfo=timezone.utc), False),
                (datetime(2026, 11, 8, 8, 59, 59, tzinfo=timezone.utc), False),
                (datetime(2026, 11, 8, 9, 0, 0, tzinfo=timezone.utc), True),
            ):
                with self.subTest(instant=instant):
                    self.assertEqual(withdrawal_window_open(conn, instant), expected)
                    self.assertEqual(withdrawal_window_open(conn, instant.astimezone(WITHDRAWAL_ZONE)), expected)
        message = withdrawal_closed_message(datetime(2026, 11, 7, 0, tzinfo=WITHDRAWAL_ZONE))
        self.assertIn("10 h à 00 h", message)
        self.assertIn("Nigeria", message)
        self.assertIn("Africa/Lagos", message)
