"""Real ledger settlement in disposable schemas; no external payment calls."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

from . import test_platform as fixtures
from backend.db import transaction, row, uid, balance
from backend.rewards import settle_rewards, task_status


class VipIncomeTests(fixtures.PlatformTestCase):
    product_fixture = fixtures.PlatformTests.product_fixture

    def grant_fixture(self, daily=315):
        account = self.register()
        product = self.product_fixture(daily=daily)
        admin = self.admin()
        body = {"user_id": account["id"], "product_id": product, "operation_id": uid()}
        response = self.req("POST", "/admin/vip", body, client=admin)
        self.assertEqual(response.status_code, 200, response.json)
        start = datetime.now(timezone.utc) - timedelta(days=3)
        with transaction() as conn:
            conn.execute("UPDATE op_vip SET created_at=%s,expires_at=%s WHERE id=%s",
                         (start, start + timedelta(days=150), response.json["id"]))
        return account, product, response.json["id"], start, admin, body

    def test_first_24_hours_snapshot_catchup_and_retries(self):
        account, product, grant, start, admin, body = self.grant_fixture()
        with transaction() as conn:
            before = balance(conn, account["id"])
            settle_rewards(conn, account["id"], start + timedelta(hours=23, minutes=59))
            self.assertEqual(balance(conn, account["id"]), before)
            settle_rewards(conn, account["id"], start + timedelta(days=1))
            self.assertEqual(balance(conn, account["id"]), before + 315)
            conn.execute("UPDATE op_resources SET data=data||'{\"daily_income\":9999}' WHERE id=%s", (product,))
            settle_rewards(conn, account["id"], start + timedelta(days=3))
            settle_rewards(conn, account["id"], start + timedelta(days=3))
            self.assertEqual(balance(conn, account["id"]), before + 945)
            self.assertEqual(row(conn, "SELECT income_days FROM op_vip WHERE id=%s", (grant,))["income_days"], 3)
        # Admin replay cannot reset the clock or the number of paid days.
        self.assertEqual(self.req("POST", "/admin/vip", body, client=admin).json["id"], grant)
        owned = self.req("GET", "/owned-products").json
        self.assertEqual(owned["income"], 945)
        self.assertEqual(owned["items"][0]["snapshot"]["daily_income"], 315)
        self.assertEqual(self.req("GET", "/owned-products").json["income"], 945)
        self.assertEqual(self.req("GET", "/me").json["balance"], before + 945)
        with transaction() as conn:
            self.assertFalse(any(t["current"] for t in task_status(conn, account["id"])["items"]))

    def test_existing_active_grants_activate_but_expired_access_grants_do_not(self):
        account, _, grant, start, _, _ = self.grant_fixture()
        with transaction() as conn:
            conn.execute("UPDATE op_vip SET income_enabled=false WHERE id=%s", (grant,))
            settle_rewards(conn, account["id"], start + timedelta(days=2))
            saved = row(conn, "SELECT income_enabled,income_days FROM op_vip WHERE id=%s", (grant,))
            self.assertEqual(saved, {"income_enabled": True, "income_days": 2})
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_ledger WHERE kind='deposit'")["n"], 0)

    def test_expiry_caps_income_and_keeps_earned_history_visible(self):
        account, _, grant, start, _, _ = self.grant_fixture()
        with transaction() as conn:
            conn.execute("""UPDATE op_vip SET expires_at=%s,
                snapshot=snapshot||'{"duration_days":2}' WHERE id=%s""", (start + timedelta(days=2), grant))
            before = balance(conn, account["id"])
            settle_rewards(conn, account["id"], start + timedelta(days=9))
            settle_rewards(conn, account["id"], start + timedelta(days=20))
            self.assertEqual(balance(conn, account["id"]), before + 630)
        owned = self.req("GET", "/owned-products").json
        self.assertEqual((owned["quantity"], owned["income"]), (1, 630))

    def test_revocation_settles_completed_days_once_and_stops_future_income(self):
        account, _, grant, start, admin, _ = self.grant_fixture()
        with patch("backend.rewards.datetime") as clock:
            clock.now.return_value = start + timedelta(days=1, hours=12)
            response = self.req("DELETE", f"/admin/vip/{grant}", client=admin)
        self.assertEqual(response.status_code, 200, response.json)
        with transaction() as conn:
            # Freeze the stop date to exercise future reconciliation deterministically.
            conn.execute("UPDATE op_vip SET revoked_at=%s WHERE id=%s", (start + timedelta(days=1, hours=12), grant))
            before = balance(conn, account["id"])
            settle_rewards(conn, account["id"], start + timedelta(days=10))
            self.assertEqual(balance(conn, account["id"]), before)
            self.assertEqual(row(conn, "SELECT income_days FROM op_vip WHERE id=%s", (grant,))["income_days"], 1)
        self.assertEqual(self.req("GET", "/owned-products").json["income"], 315)

    def test_parallel_settlement_credits_once_and_blocked_accounts_cannot_earn(self):
        account, _, grant, start, _, _ = self.grant_fixture()
        with transaction() as conn:
            before = balance(conn, account["id"])
            conn.execute("UPDATE op_users SET blocked=true WHERE id=%s", (account["id"],))
            settle_rewards(conn, account["id"], start + timedelta(days=2))
            self.assertEqual(balance(conn, account["id"]), before)
            conn.execute("UPDATE op_users SET blocked=false WHERE id=%s", (account["id"],))

        def settle(_):
            with transaction() as conn:
                settle_rewards(conn, account["id"], start + timedelta(days=2))

        with ThreadPoolExecutor(max_workers=4) as pool:
            list(pool.map(settle, range(4)))
        with transaction() as conn:
            self.assertEqual(balance(conn, account["id"]), before + 630)
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_ledger WHERE metadata->>'vip_id'=%s", (grant,))["n"], 1)

    def test_grant_and_purchase_income_remain_separate(self):
        account, product, grant, start, _, _ = self.grant_fixture(daily=100)
        purchase = self.req("POST", "/purchases", {"product_id": product, "client_request_id": uid()})
        self.assertEqual(purchase.status_code, 200, purchase.json)
        with transaction() as conn:
            conn.execute("UPDATE op_purchases SET created_at=%s WHERE id=%s", (start, purchase.json["id"]))
            settle_rewards(conn, account["id"], start + timedelta(days=3))
        owned = self.req("GET", "/owned-products").json
        self.assertEqual(owned["quantity"], 2)
        self.assertEqual(owned["income"], 600)
        self.assertEqual({p["income"] for p in owned["items"]}, {300})
        self.assertEqual({p["id"] for p in owned["items"]}, {grant, purchase.json["id"]})
