"""Integration tests in a disposable PostgreSQL schema. No external HTTP calls."""
import contextlib
import json
import os
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from unittest import TestCase, main
from unittest.mock import patch
from uuid import uuid4
import psycopg
from psycopg import sql

from backend.app import app
from backend.db import transaction, row, rows, balance, uid
from backend.accounting import approve_deposit, admin_adjust
from backend import sonarapay
from backend.security import normalize, password_hash, digest, CLIENT_COOKIE, ADMIN_COOKIE

HEADERS = {"X-Openi-Request": "1", "Origin": "https://localhost"}
PASSWORD = "test-only-password-12345"
ADMIN_PASSWORD = "test-only-admin-password-123456"
CONTRACT = {"create_fields": {"amount": "amount", "currency": "currency", "operator": "operator",
                             "phone": "phone", "description": "description"}, "idempotency_header": "Idempotency-Key",
            "otp_path": "/api/public/v1/payments/{reference}/otp", "otp_field": "otp"}


class FakeResponse:
    def __init__(self, body, status=200, content_type="application/json"):
        self.body, self.status_code = body, status
        self.ok = 200 <= status < 300
        self.headers = {"Content-Type": content_type}

    def json(self):
        return self.body


class PlatformTestCase(TestCase):
    @classmethod
    def setUpClass(cls):
        cls.real_connect = psycopg.connect
        cls.schema = "test_openi_" + uuid4().hex
        with cls.real_connect(os.environ["DATABASE_URL"], autocommit=True) as conn:
            conn.execute(sql.SQL("CREATE SCHEMA {}").format(sql.Identifier(cls.schema)))
            conn.execute(sql.SQL("SET search_path TO {}").format(sql.Identifier(cls.schema)))
            for migration in sorted((Path(__file__).parents[1] / "migrations").glob("*.sql")):
                conn.execute(migration.read_text())

        def isolated_connect(*args, **kwargs):
            kwargs["options"] = f"-c search_path={cls.schema}"
            return cls.real_connect(*args, **kwargs)

        cls.connection_patch = patch("psycopg.connect", isolated_connect)
        cls.connection_patch.start()
        cls.environment_patch = patch.dict(os.environ, {
            "ADMIN_ACCESS_PASSWORD": ADMIN_PASSWORD, "SONARAPAY_SDK_KEY": "test-key-never-real",
            "SONARAPAY_CONTRACT": json.dumps(CONTRACT), "OPENI_DISABLE_RECONCILER": "1",
        })
        cls.environment_patch.start()
        # SDK calls are always mocked in this isolated schema; no real payments.
        cls.adapter_patch = patch.object(sonarapay, "SONARAPAY_ENABLED", True)
        cls.adapter_patch.start()
        app.config["TESTING"] = True

    @classmethod
    def tearDownClass(cls):
        cls.connection_patch.stop()
        cls.environment_patch.stop()
        cls.adapter_patch.stop()
        with cls.real_connect(os.environ["DATABASE_URL"], autocommit=True) as conn:
            conn.execute(sql.SQL("DROP SCHEMA {} CASCADE").format(sql.Identifier(cls.schema)))

    def setUp(self):
        # Even a missing mock must never reach an external payment service.
        guard = patch.object(sonarapay.transport, "request",
                             side_effect=AssertionError("Unmocked provider transport is forbidden in tests"))
        guard.start()
        self.addCleanup(guard.stop)
        # Most finance tests are about holds/accounting, not wall-clock schedules.
        clock = patch("backend.finance.withdrawal_window_open", return_value=True)
        clock.start()
        self.addCleanup(clock.stop)
        with transaction() as conn:
            conn.execute("""TRUNCATE op_console_state,op_audit,op_admin_operations,op_purchases,op_vip,op_resources,
                op_wallets,op_payment_requests,op_first_deposits,op_deposits,op_ledger,op_sessions,
                op_attempts,op_users RESTART IDENTITY CASCADE""")
        self.client = app.test_client()
        self.counter = 0

    def req(self, method, path, data=None, client=None, headers=None):
        return (client or self.client).open("/api" + path, method=method, json=data or {},
                                           base_url="https://localhost", headers=HEADERS if headers is None else headers)

    def register(self, country="+228", sponsor=None, client=None):
        self.counter += 1
        length = {"+228": 8, "+225": 10, "+229": 10, "+226": 8, "+227": 8, "+237": 9}[country]
        phone = ("01" + str(self.counter).zfill(8)) if country == "+229" else str(self.counter).zfill(length)
        data = {"country": country, "phone": phone, "password": PASSWORD}
        if sponsor:
            data["referral_code"] = sponsor["referral_code"]
        response = self.req("POST", "/auth/register", data, client=client)
        self.assertEqual(response.status_code, 201, response.json)
        return response.json

    def admin(self):
        client = app.test_client()
        response = self.req("POST", "/admin/session", {"password": ADMIN_PASSWORD}, client=client)
        self.assertEqual(response.status_code, 200, response.json)
        return client

class PlatformTests(PlatformTestCase):
    def setUp(self):
        super().setUp()
        # These integration fixtures use the original financial amounts, so
        # their accounting/concurrency assertions remain independent of tariff
        # changes. test_financial_policy exercises the current production rules.
        for module, values in (
            ("backend.accounts", {"BONUS": 2300}),
            ("backend.accounting", {"MIN_DEPOSIT": 500}),
            ("backend.finance", {"MIN_DEPOSIT": 500, "MIN_WITHDRAWAL": 2300, "ATTENDANCE_BONUS": 50}),
            ("backend.sonarapay", {"MIN_DEPOSIT": 500}),
        ):
            fixture_policy = patch.multiple(module, **values)
            fixture_policy.start()
            self.addCleanup(fixture_policy.stop)

    def test_transaction_history_is_owned_paginated_and_deduplicated(self):
        owner = self.register()
        other_client = app.test_client()
        other = self.register(client=other_client)
        with transaction() as conn:
            approve_deposit(conn, owner["id"], 8000, "owner-confirmed", "manual", admin="test")
            approve_deposit(conn, other["id"], 4000, "foreign-confirmed", "manual", admin="test")
            for ref, state in (("owner-confirmed", "successful"), ("owner-pending", "pending"),
                               ("owner-failed", "failed"), ("owner-uncredited", "successful")):
                conn.execute("""INSERT INTO op_payment_requests
                    (id,user_id,client_request_id,amount,operator,payer_phone,key_fingerprint,reference,status)
                    VALUES(%s,%s,%s,8000,'mtn_bj','0100000001','test',%s,%s)""",
                    (uid(), owner["id"], uid(), ref, state))
            conn.execute("""INSERT INTO op_payment_requests
                (id,user_id,client_request_id,amount,operator,payer_phone,key_fingerprint,reference,status)
                VALUES(%s,%s,%s,9000,'mtn_bj','0100000002','test','foreign-pending','pending')""",
                (uid(), other["id"], uid()))
        result = self.req("GET", "/transaction-history?kind=deposit").json
        self.assertEqual(result["total"], 4)
        by_reference = {x["reference"]: x for x in result["items"]}
        self.assertEqual(by_reference["owner-confirmed"]["status"], "successful")
        self.assertEqual(by_reference["owner-pending"]["status"], "pending")
        self.assertEqual(by_reference["owner-failed"]["status"], "failed")
        self.assertEqual(by_reference["owner-uncredited"]["status"], "processing")
        self.assertNotIn("foreign-pending", by_reference)
        self.assertEqual(self.req("GET", "/transaction-history?kind=deposit&page=2").json["items"], [])
        self.assertEqual(self.req("GET", "/transaction-history?kind=invalid").status_code, 400)
        self.assertEqual(self.req("GET", "/transaction-history?kind=deposit&page=0").status_code, 400)
        self.assertEqual(self.req("GET", "/transaction-history?kind=deposit", client=app.test_client()).status_code, 401)
        self.assertEqual(self.req("GET", "/me").json["balance"], 10300)

    def test_withdrawal_history_does_not_invent_payout_details(self):
        owner = self.register()
        with transaction() as conn:
            conn.execute("""INSERT INTO op_ledger(id,user_id,kind,label,amount,reference,metadata)
                VALUES(%s,%s,'withdrawal','Retrait',-1000,'withdrawal-pending','{}')""", (uid(), owner["id"]))
            conn.execute("""INSERT INTO op_ledger(id,user_id,kind,label,amount,reference,metadata)
                VALUES(%s,%s,'withdrawal','Retrait',-500,'withdrawal-complete',
                '{"received_amount":400,"status":"successful"}')""", (uid(), owner["id"]))
        data = self.req("GET", "/transaction-history?kind=withdrawal").json
        records = {x["reference"]: x for x in data["items"]}
        self.assertEqual(data["total"], 2)
        self.assertEqual(records["withdrawal-pending"]["amount"], 1000)
        self.assertIsNone(records["withdrawal-pending"]["received_amount"])
        self.assertEqual(records["withdrawal-pending"]["status"], "unknown")
        self.assertEqual(records["withdrawal-complete"]["received_amount"], 400)
        self.assertEqual(records["withdrawal-complete"]["status"], "successful")

    def test_owned_products_snapshot_income_and_ownership(self):
        owner = self.register()
        other = self.register(client=app.test_client())
        product_id, purchase_id = uid(), uid()
        with transaction() as conn:
            conn.execute("""INSERT INTO op_resources(id,kind,data)
                VALUES(%s,'products','{"name":"Catalogue modifié","price":9000,"duration_days":180}')""", (product_id,))
            for user_id, purchase in ((owner["id"], purchase_id), (other["id"], uid())):
                conn.execute("""INSERT INTO op_purchases(id,user_id,product_id,snapshot,amount)
                    VALUES(%s,%s,%s,'{"name":"VIP acheté","price":8000,"duration_days":180}',8000)""",
                    (purchase, user_id, product_id))
            conn.execute("""INSERT INTO op_ledger(id,user_id,kind,label,amount,reference,metadata)
                VALUES(%s,%s,'product_income','Revenu produit',600,'income-owner',%s::jsonb)""",
                (uid(), owner["id"], json.dumps({"purchase_id": purchase_id})))
            conn.execute("""INSERT INTO op_ledger(id,user_id,kind,label,amount,reference,metadata)
                VALUES(%s,%s,'product_income','Revenu produit',900,'income-foreign',%s::jsonb)""",
                (uid(), other["id"], json.dumps({"purchase_id": purchase_id})))
        data = self.req("GET", "/owned-products").json
        self.assertEqual(data["quantity"], 1)
        self.assertEqual(data["income"], 600)
        self.assertEqual(data["items"][0]["snapshot"]["name"], "VIP acheté")
        self.assertEqual(data["items"][0]["amount"], 8000)
        self.assertEqual(self.req("GET", "/owned-products", client=app.test_client()).status_code, 401)

    def test_team_member_amounts_only_count_confirmed_deposits(self):
        sponsor_client = app.test_client()
        sponsor = self.register(client=sponsor_client)
        member = self.register(sponsor=sponsor)
        with transaction() as conn:
            approve_deposit(conn, member["id"], 4000, "team-deposit", "manual", admin="test")
            admin_adjust(conn, "test", member["id"], 9000, "credit", uid())
        data = self.req("GET", "/team", client=sponsor_client).json
        first = data["levels"][0]["members"][0]
        self.assertEqual(first["deposit_amount"], 4000)
        self.assertIn("****", first["phone"])
        self.assertNotIn(member["phone"], json.dumps(data))

    def test_password_change_and_session_revocation(self):
        other = app.test_client()
        account = self.register()
        credentials = {"country": "+228", "phone": account["phone"], "password": PASSWORD}
        self.req("POST", "/auth/login", credentials, client=other)
        self.assertEqual(self.req("POST", "/auth/password", {"old_password": "wrong-password", "new_password": "next-test-password-123"}).status_code, 400)
        self.assertEqual(self.req("GET", "/me", client=other).status_code, 200)
        self.assertEqual(self.req("POST", "/auth/password", {"old_password": PASSWORD, "new_password": "next-test-password-123"}).status_code, 200)
        self.assertEqual(self.req("GET", "/me").status_code, 200)
        self.assertEqual(self.req("GET", "/me", client=other).status_code, 401)
        self.assertEqual(self.req("POST", "/auth/login", credentials, client=other).status_code, 401)
        credentials["password"] = "next-test-password-123"
        self.assertEqual(self.req("POST", "/auth/login", credentials, client=other).status_code, 200)
        with transaction() as conn:
            self.assertEqual(balance(conn, account["id"]), 2300)

    def test_settings_publish_and_url_validation(self):
        body = {"active": True, "data": {"about_text": "Notre entreprise", "support_url": "https://example.com/support", "whatsapp_url": "https://wa.me/22800000000"}}
        self.assertEqual(self.req("POST", "/admin/resources/settings", body).status_code, 401)
        admin = self.admin()
        resource = self.req("POST", "/admin/resources/settings", body, client=admin)
        self.assertEqual(resource.status_code, 201, resource.json)
        self.assertEqual(self.req("GET", "/config").json["site"]["about_text"], "Notre entreprise")
        self.assertEqual(self.req("GET", "/config").json["site"]["whatsapp_url"], body["data"]["whatsapp_url"])
        invalid_whatsapp = {"active": True, "data": {"whatsapp_url": "javascript:alert(1)"}}
        self.assertEqual(self.req("PATCH", f"/admin/resources/settings/{resource.json['id']}", invalid_whatsapp, client=admin).status_code, 400)
        bad = {"active": True, "data": {"support_url": "javascript:alert(1)"}}
        self.assertEqual(self.req("PATCH", f"/admin/resources/settings/{resource.json['id']}", bad, client=admin).status_code, 400)
        body["active"] = False
        self.assertEqual(self.req("PATCH", f"/admin/resources/settings/{resource.json['id']}", body, client=admin).status_code, 200)
        from backend.config import SITE_CONTACTS
        self.assertEqual(self.req("GET", "/config").json["site"], SITE_CONTACTS)

    def test_only_published_active_announcements_visible(self):
        admin = self.admin()
        for state, active in (("draft", True), ("withdrawn", True), ("published", False), ("published", True)):
            resource = self.req("POST", "/admin/resources/announcements", {"active": active, "data": {
                "title": state, "body": "Texte publié", "state": state}}, client=admin)
            self.assertEqual(resource.status_code, 201, resource.json)
        self.assertEqual(self.req("GET", "/announcements").status_code, 401)
        self.register()
        result = self.req("GET", "/announcements")
        self.assertEqual(len(result.json), 1)
        self.assertEqual(result.json[0]["data"]["state"], "published")

    def test_gift_single_credit_expiry_and_global_quota(self):
        admin = self.admin()
        for code, expiry, active in (("REAL-GIFT", "2999-01-01T00:00:00+00:00", True),
                                    ("EXPIRED-GIFT", "2000-01-01T00:00:00+00:00", True),
                                    ("INACTIVE-GIFT", "2999-01-01T00:00:00+00:00", False)):
            response = self.req("POST", "/admin/resources/gifts", {"active": active, "data": {
                "code": code, "amount": 500, "limit": 1, "expires_at": expiry}}, client=admin)
            self.assertEqual(response.status_code, 201, response.json)
        self.assertEqual(self.req("POST", "/gifts/redeem", {"code": "REAL-GIFT"}).status_code, 401)
        user = self.register()
        for code in ("not-a-code", "EXPIRED-GIFT", "INACTIVE-GIFT"):
            self.assertEqual(self.req("POST", "/gifts/redeem", {"code": code}).status_code, 400)
        result = self.req("POST", "/gifts/redeem", {"code": "REAL-GIFT"})
        self.assertEqual(result.status_code, 200, result.json)
        self.assertEqual(result.json["balance"], 2800)
        self.assertEqual(self.req("POST", "/gifts/redeem", {"code": "REAL-GIFT"}).status_code, 409)
        other = app.test_client()
        self.register(sponsor=user, client=other)
        self.assertEqual(self.req("POST", "/gifts/redeem", {"code": "REAL-GIFT"}, client=other).status_code, 400)
        with transaction() as conn:
            self.assertEqual(balance(conn, user["id"]), 2800)
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_ledger WHERE kind='commission'")["n"], 0)

    def test_gift_concurrent_quota(self):
        admin = self.admin()
        self.req("POST", "/admin/resources/gifts", {"active": True, "data": {
            "code": "LIMIT-ONE", "amount": 500, "limit": 1, "expires_at": "2999-01-01T00:00:00+00:00"}}, client=admin)
        clients = [app.test_client(), app.test_client()]
        for client in clients:
            self.register(client=client)
        with ThreadPoolExecutor(max_workers=2) as pool:
            statuses = list(pool.map(lambda c: self.req("POST", "/gifts/redeem", {"code": "LIMIT-ONE"}, client=c).status_code, clients))
        self.assertEqual(sorted(statuses), [200, 400])
        with transaction() as conn:
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_ledger WHERE kind='gift'")["n"], 1)

    def test_registration_six_countries_atomic_bonus(self):
        for code in ("+228", "+225", "+229", "+226", "+227", "+237"):
            account = self.register(code)
            self.assertEqual(account["balance"], 2300)
            self.assertTrue(account["phone"].startswith(code))
        with transaction() as conn:
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_users")["n"], 6)
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_ledger WHERE kind='bonus'")["n"], 6)
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_sessions")["n"], 6)

    def test_invalid_duplicate_referral_no_partial_account(self):
        account = self.register()
        data = {"country": "+228", "phone": account["phone"], "password": PASSWORD}
        self.assertEqual(self.req("POST", "/auth/register", data).status_code, 409)
        data["phone"] = "1234"
        self.assertEqual(self.req("POST", "/auth/register", data).status_code, 400)
        data.update(phone="12345678", referral_code="missing")
        self.assertEqual(self.req("POST", "/auth/register", data).status_code, 400)
        with transaction() as conn:
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_users")["n"], 1)

    def test_referral_codes_are_eight_uppercase_alphanumeric_characters(self):
        from backend.accounts import generate_referral_code
        for _ in range(200):
            self.assertRegex(generate_referral_code(), r"^[A-Z0-9]{8}$")
        sponsor = self.register()
        member = self.register(sponsor=sponsor)
        self.assertRegex(sponsor["referral_code"], r"^[A-Z0-9]{8}$")
        self.assertRegex(member["referral_code"], r"^[A-Z0-9]{8}$")
        self.assertNotEqual(sponsor["referral_code"], member["referral_code"])
        with transaction() as conn:
            self.assertEqual(str(row(conn, "SELECT sponsor_id FROM op_users WHERE id=%s", (member["id"],))["sponsor_id"]), sponsor["id"])

    def test_referral_code_collision_is_retried_without_duplicate_bonus(self):
        with patch("backend.accounts.generate_referral_code", return_value="ABCD1234"):
            sponsor = self.register()
        with patch("backend.accounts.generate_referral_code", side_effect=["ABCD1234", "ZXCV5678"]):
            member = self.register(sponsor=sponsor)
        self.assertEqual(member["referral_code"], "ZXCV5678")
        with transaction() as conn:
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_ledger WHERE user_id=%s AND kind='bonus'", (member["id"],))["n"], 1)

    def test_exhausted_referral_collisions_roll_back_registration(self):
        with patch("backend.accounts.generate_referral_code", return_value="ABCD1234"):
            self.register()
            response = self.req("POST", "/auth/register", {"country": "+228", "phone": "98765432", "password": PASSWORD})
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json["code"], "referral_code_unavailable")
        with transaction() as conn:
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_users")["n"], 1)
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_ledger WHERE kind='bonus'")["n"], 1)

    def test_legacy_referral_codes_remain_valid(self):
        sponsor = self.register()
        with transaction() as conn:
            conn.execute("UPDATE op_users SET referral_code='abcdef123456' WHERE id=%s", (sponsor["id"],))
        sponsor["referral_code"] = "abcdef123456"
        member = self.register(sponsor=sponsor)
        self.assertRegex(member["referral_code"], r"^[A-Z0-9]{8}$")
        with transaction() as conn:
            self.assertEqual(str(row(conn, "SELECT sponsor_id FROM op_users WHERE id=%s", (member["id"],))["sponsor_id"]), sponsor["id"])

    def test_registration_rollback_if_session_fails(self):
        with patch("backend.accounts.create_session", side_effect=RuntimeError("test-only-session-failure")):
            response = self.req("POST", "/auth/register", {"country": "+228", "phone": "12345678", "password": PASSWORD})
            self.assertEqual(response.status_code, 500)
        with transaction() as conn:
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_users")["n"], 0)
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_ledger")["n"], 0)
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_sessions")["n"], 0)

    def test_password_hash_cookie_logout_expiry(self):
        account = self.register()
        with transaction() as conn:
            user = row(conn, "SELECT * FROM op_users WHERE id=%s", (account["id"],))
            self.assertNotEqual(user["password_hash"], PASSWORD)
            self.assertEqual(len(user["password_hash"]), 64)
        self.assertEqual(self.req("POST", "/auth/logout").status_code, 200)
        self.assertEqual(self.req("GET", "/me").status_code, 401)
        wrong = self.req("POST", "/auth/login", {"country": "+228", "phone": account["phone"], "password": "incorrect-password"})
        self.assertEqual(wrong.status_code, 401)
        good = self.req("POST", "/auth/login", {"country": "+228", "phone": account["phone"], "password": PASSWORD, "remember": True})
        self.assertEqual(good.status_code, 200)
        cookie = good.headers.get("Set-Cookie")
        for flag in ("Secure", "HttpOnly", "SameSite=Lax", "Path=/"):
            self.assertIn(flag, cookie)
        with transaction() as conn:
            days = row(conn, "SELECT extract(epoch FROM expires_at-created_at)/86400 AS days FROM op_sessions LIMIT 1")["days"]
            self.assertGreater(float(days), 6.99)
            conn.execute("UPDATE op_sessions SET expires_at=now()-interval '1 day'")
        self.assertEqual(self.req("GET", "/me").status_code, 401)

    def test_failures_rate_limited_db(self):
        account = self.register()
        data = {"country": "+228", "phone": account["phone"], "password": "incorrect-password"}
        for _ in range(8):
            self.assertEqual(self.req("POST", "/auth/login", data).status_code, 401)
        self.assertEqual(self.req("POST", "/auth/login", data).status_code, 429)
        with transaction() as conn:
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_attempts WHERE scope='login-phone'")["n"], 8)

    def test_csrf_methods_and_json(self):
        self.assertEqual(self.req("POST", "/auth/register", {}, headers={}).status_code, 403)
        self.assertEqual(self.req("POST", "/auth/register", {}, headers={"X-Openi-Request": "1", "Origin": "https://evil.example"}).status_code, 403)
        self.assertEqual(self.req("PUT", "/countries", {}).status_code, 405)
        response = self.client.post("/api/auth/login", base_url="https://localhost", data="x", headers={"X-Openi-Request": "1"})
        self.assertEqual(response.status_code, 415)

    def test_admin_independence_and_missing_secret(self):
        self.register()
        self.assertEqual(self.req("GET", "/admin/summary").status_code, 401)
        with patch.dict(os.environ, {"ADMIN_ACCESS_PASSWORD": ""}):
            self.assertEqual(self.req("POST", "/admin/session", {"password": ADMIN_PASSWORD}).status_code, 503)
        admin = self.admin()
        self.assertEqual(self.req("GET", "/admin/summary", client=admin).json["users"], 1)
        self.assertEqual(self.req("GET", "/me", client=admin).status_code, 401)
        with patch.dict(os.environ, {"ADMIN_ACCESS_PASSWORD": "new-test-admin-secret-rotated"}):
            self.assertEqual(self.req("GET", "/admin/summary", client=admin).status_code, 401)

    def test_admin_five_failures(self):
        for _ in range(5):
            self.assertEqual(self.req("POST", "/admin/session", {"password": "wrong-admin-password"}).status_code, 401)
        self.assertEqual(self.req("POST", "/admin/session", {"password": ADMIN_PASSWORD}).status_code, 429)

    def test_admin_block_revokes_and_unblock(self):
        account, admin = self.register(), self.admin()
        response = self.req("PATCH", f"/admin/users/{account['id']}", {"blocked": True}, client=admin)
        self.assertEqual(response.status_code, 200, response.json)
        self.assertEqual(self.req("GET", "/me").status_code, 401)
        login = {"country": "+228", "phone": account["phone"], "password": PASSWORD}
        self.assertEqual(self.req("POST", "/auth/login", login).status_code, 403)
        self.req("PATCH", f"/admin/users/{account['id']}", {"blocked": False, "banned": True}, client=admin)
        self.assertEqual(self.req("POST", "/auth/login", login).status_code, 403)
        self.req("PATCH", f"/admin/users/{account['id']}", {"banned": False, "withdrawals_blocked": True}, client=admin)
        self.assertEqual(self.req("POST", "/auth/login", login).status_code, 200)

    def test_first_deposit_commissions_only(self):
        a = self.register()
        b = self.register(sponsor=a)
        c = self.register(sponsor=b)
        d = self.register(sponsor=c)
        with transaction() as conn:
            admin_adjust(conn, "test", d["id"], 1000, "credit", uid())
            self.assertEqual(balance(conn, a["id"]), 2300)
            approve_deposit(conn, d["id"], 1001, "first-ref", "manual", admin="test")
            self.assertEqual(balance(conn, c["id"]), 2700)
            self.assertEqual(balance(conn, b["id"]), 2320)
            self.assertEqual(balance(conn, a["id"]), 2310)
            approve_deposit(conn, d["id"], 1000, "second-ref", "manual", admin="test")
            self.assertEqual(balance(conn, c["id"]), 2700)
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_first_deposits WHERE user_id=%s", (d["id"],))["n"], 1)

    def test_concurrent_idempotence_and_reference_collision(self):
        account = self.register()

        def approve(_):
            with transaction() as conn:
                return approve_deposit(conn, account["id"], 1000, "concurrent-ref", "manual", admin="test")
        with ThreadPoolExecutor(max_workers=5) as pool:
            result = list(pool.map(approve, range(5)))
        self.assertEqual(sum(not r["duplicate"] for r in result), 1)
        with transaction() as conn:
            self.assertEqual(balance(conn, account["id"]), 3300)
        other = self.register()
        from backend.errors import ApiError
        with self.assertRaises(ApiError), transaction() as conn:
            approve_deposit(conn, other["id"], 1000, "concurrent-ref", "manual", admin="test")
        with self.assertRaises(ApiError), transaction() as conn:
            approve_deposit(conn, account["id"], 1001, "concurrent-ref", "manual", admin="test")

    def test_admin_adjustment_not_deposit_idempotent_and_no_overdraft(self):
        account, admin = self.register(), self.admin()
        data = {"user_id": account["id"], "amount": 1000, "direction": "credit", "operation_id": uid()}
        first = self.req("POST", "/admin/adjustments", data, client=admin)
        self.assertEqual(first.status_code, 200, first.json)
        self.assertEqual(first.json["balance"], 3300)
        self.assertEqual(self.req("POST", "/admin/adjustments", data, client=admin).json, first.json)
        data["amount"] = 999
        self.assertEqual(self.req("POST", "/admin/adjustments", data, client=admin).status_code, 409)
        data.update(amount=4000, direction="debit", operation_id=uid())
        self.assertEqual(self.req("POST", "/admin/adjustments", data, client=admin).status_code, 409)
        with transaction() as conn:
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_deposits")["n"], 0)
            self.assertEqual(balance(conn, account["id"]), 3300)

    def test_manual_scope_and_confirmation(self):
        account, admin = self.register("+229"), self.admin()
        data = {"phone": account["phone"], "amount": 1000, "reference": "manual-ref", "funds_received": True}
        self.assertEqual(self.req("POST", "/admin/deposits", data, client=admin).status_code, 200)
        account = self.register("+225")
        data.update(phone=account["phone"], funds_received=False, reference="manual-ref-ci")
        self.assertEqual(self.req("POST", "/admin/deposits", data, client=admin).status_code, 400)
        data["funds_received"] = True
        self.assertEqual(self.req("POST", "/admin/deposits", data, client=admin).status_code, 200)

    def test_wallet_owner_isolation(self):
        self.register()
        self.channel_fixture()
        wallet = self.req("POST", "/wallets", {"phone": "12345678", "holder": "Compte de test"})
        self.assertEqual(wallet.status_code, 201, wallet.json)
        other = app.test_client()
        self.register(client=other)
        self.assertEqual(self.req("DELETE", f"/wallets/{wallet.json['id']}", client=other).status_code, 404)
        self.assertEqual(len(self.req("GET", "/wallets", client=other).json), 0)
        self.assertEqual(self.req("DELETE", f"/wallets/{wallet.json['id']}").status_code, 200)

    def channel_fixture(self, country="+228"):
        with transaction() as conn:
            channel_id = uid()
            conn.execute("""INSERT INTO op_resources(id,kind,data) VALUES(%s,'channels',%s)""",
                         (channel_id, json.dumps({"country": country, "operator": "TOGOCEL" if country == "+228" else "MTN",
                          "beneficiary": "ISOLATED TEST ONLY", "merchant_account": "NOT-A-REAL-ACCOUNT",
                          "ussd_template": "*TEST*{account}*{amount}#", "order": 1})))
        return channel_id

    def product_fixture(self, price=1500, name="VIP3 Shokz OpenRun 3", daily=315):
        with transaction() as conn:
            product_id = uid()
            conn.execute("INSERT INTO op_resources(id,kind,data) VALUES(%s,'products',%s)",
                         (product_id, json.dumps({"name": name, "price": price, "duration_days": 150, "daily_income": daily})))
        return product_id

    def parallel_requests(self, path, bodies, client=None):
        name = ADMIN_COOKIE if path.startswith(("/admin", "/archive-admin")) else CLIENT_COOKIE
        cookie = (client or self.client).get_cookie(name).value

        def call(data):
            c = app.test_client()
            c.set_cookie(name, cookie)
            return self.req("POST", path, data, client=c)
        with ThreadPoolExecutor(max_workers=5) as pool:
            return list(pool.map(call, bodies))

    def test_purchase_atomic_idempotent_concurrent_and_snapshot(self):
        account = self.register()
        product = self.product_fixture()
        body = {"product_id": product, "client_request_id": uid(), "expected_price": 1500}
        responses = self.parallel_requests("/purchases", [body] * 5)
        self.assertTrue(all(r.status_code == 200 for r in responses), [r.json for r in responses])
        self.assertEqual(len({r.json["id"] for r in responses}), 1)
        self.assertEqual(self.req("GET", "/me").json["balance"], 800)
        other_product = self.product_fixture()
        self.assertEqual(self.req("POST", "/purchases", {**body, "product_id": other_product}).status_code, 409)
        with transaction() as conn:
            conn.execute("UPDATE op_resources SET data=data||'{\"price\":1999,\"name\":\"Edited\",\"daily_income\":9999}' WHERE id=%s", (product,))
        owned = self.req("GET", "/owned-products").json
        self.assertEqual(owned["quantity"], 1)
        self.assertEqual(owned["items"][0]["snapshot"]["daily_income"], 315)
        self.assertEqual(owned["items"][0]["snapshot"]["total_income"], 47250)
        self.assertEqual(self.req("POST", "/purchases", body).json["id"], owned["items"][0]["id"])
        other = app.test_client()
        self.register(client=other)
        self.assertEqual(self.req("GET", "/owned-products", client=other).json["quantity"], 0)
        admin = self.admin()
        finance = self.req("GET", "/admin/finance", client=admin).json
        self.assertEqual(finance["purchases"][0]["user_id"], account["id"])
        self.assertEqual(finance["purchases"][0]["snapshot"]["daily_income"], 315)
        self.assertEqual(self.req("DELETE", f"/admin/resources/products/{product}", client=admin).status_code, 409)
        self.assertEqual(self.req("GET", "/admin/finance").status_code, 401)

    def test_purchase_competing_requests_cannot_overdraw(self):
        self.register()
        product = self.product_fixture()
        results = self.parallel_requests("/purchases", [{"product_id": product, "client_request_id": uid()} for _ in range(5)])
        self.assertEqual(sum(r.status_code == 200 for r in results), 1)
        self.assertEqual(sum(r.status_code == 409 for r in results), 4)
        self.assertEqual(self.req("GET", "/me").json["balance"], 800)

    def test_purchase_multiple_auth_price_and_inactive(self):
        self.register()
        product = self.product_fixture(price=500)
        body = {"product_id": product, "client_request_id": uid(), "expected_price": 501}
        self.assertEqual(self.req("POST", "/purchases", body).status_code, 409)
        self.assertEqual(self.req("POST", "/purchases", body, client=app.test_client()).status_code, 401)
        for _ in range(2):
            result = self.req("POST", "/purchases", {**body, "expected_price": 500, "client_request_id": uid()})
            self.assertEqual(result.status_code, 200, result.json)
        self.assertEqual(self.req("GET", "/owned-products").json["quantity"], 2)
        with transaction() as conn:
            conn.execute("UPDATE op_resources SET active=false WHERE id=%s", (product,))
        self.assertEqual(self.req("POST", "/purchases", {**body, "expected_price": 500, "client_request_id": uid()}).status_code, 404)

    def test_purchase_ledger_failure_rolls_back(self):
        self.register()
        product = self.product_fixture()
        with patch("backend.finance.ledger", side_effect=RuntimeError("isolated-test-only")):
            self.assertEqual(self.req("POST", "/purchases", {"product_id": product, "client_request_id": uid()}).status_code, 500)
        self.assertEqual(self.req("GET", "/owned-products").json["quantity"], 0)
        self.assertEqual(self.req("GET", "/me").json["balance"], 2300)

    def test_income_full_days_snapshot_expiration_and_concurrency(self):
        from datetime import timedelta
        from backend.rewards import settle_rewards
        account = self.register()
        product = self.product_fixture()
        result = self.req("POST", "/purchases", {"product_id": product, "client_request_id": uid()})
        self.assertEqual(result.status_code, 200, result.json)
        purchase_id = result.json["id"]
        with transaction() as conn:
            p = row(conn, "SELECT * FROM op_purchases WHERE id=%s", (purchase_id,))
            created = p["created_at"]
            settle_rewards(conn, account["id"], created + timedelta(hours=23, minutes=59))
            self.assertEqual(balance(conn, account["id"]), 800)
            conn.execute("UPDATE op_resources SET data=data||'{\"daily_income\":9999}' WHERE id=%s", (product,))

        def reconcile(_):
            with transaction() as conn:
                settle_rewards(conn, account["id"], created + timedelta(days=2, hours=2))
        with ThreadPoolExecutor(max_workers=5) as pool:
            list(pool.map(reconcile, range(5)))
        with transaction() as conn:
            self.assertEqual(balance(conn, account["id"]), 1430)
            settle_rewards(conn, account["id"], created + timedelta(days=200))
            self.assertEqual(balance(conn, account["id"]), 48050)
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_ledger WHERE kind='product_income'")["n"], 2)
        self.assertEqual(self.req("GET", "/owned-products").json["income"], 47250)
        self.assertEqual(self.req("GET", "/me").json["income"], 49550)

    def test_attendance_one_credit_per_utc_day_and_owned_stats(self):
        self.register()
        self.assertFalse(self.req("GET", "/attendance").json["checked_in"])
        results = self.parallel_requests("/attendance", [{}] * 5)
        self.assertTrue(all(r.status_code == 200 for r in results))
        stats = self.req("GET", "/attendance").json
        self.assertEqual((stats["days"], stats["total"], stats["timezone"]), (1, 50, "UTC"))
        self.assertEqual(self.req("GET", "/me").json["balance"], 2350)
        other = app.test_client()
        self.register(client=other)
        self.assertEqual(self.req("GET", "/attendance", client=other).json["total"], 0)

    def test_task_referral_claim_unique_not_signup_or_deposit(self):
        sponsor = self.register()
        product = self.product_fixture(price=100000, name="VIP1 Openi Ear", daily=0)
        children = []
        for _ in range(3):
            c = app.test_client()
            child = self.register(sponsor=sponsor, client=c)
            children.append((c, child))
        self.assertEqual(self.req("GET", "/tasks").json["total"], 0)
        for c, child in children:
            with transaction() as conn:
                # Isolated administrative credit, not a fictitious deposit in real data.
                admin_adjust(conn, "isolated-test", child["id"], 100000, "credit", uid())
            self.assertEqual(self.req("POST", "/purchases", {"product_id": product, "client_request_id": uid()}, client=c).status_code, 200)
        tasks = self.req("GET", "/tasks").json
        self.assertEqual(tasks["total"], 0)  # Eligible, but no automatic credit.
        self.assertEqual(tasks["items"][0]["current"], 3)
        self.assertFalse(any(t["id"].startswith("team-") for t in tasks["items"]))
        self.assertEqual(self.req("POST", "/tasks/investors-3/claim").json["total"], 1000)
        self.assertEqual(self.req("POST", "/tasks/investors-3/claim").json["total"], 1000)
        self.assertEqual(self.req("POST", "/tasks/investors-10/claim").status_code, 409)
        self.assertEqual(self.req("GET", "/me").json["balance"], 3300)
        self.assertEqual(self.req("GET", "/team").json["commissions"], 0)

    def test_product_task_once_despite_multiple_purchases(self):
        self.register()
        product = self.product_fixture(price=500, name="VIP4 Shokz OpenRun 4", daily=0)
        for _ in range(3):
            self.assertEqual(self.req("POST", "/purchases", {"product_id": product, "client_request_id": uid()}).status_code, 200)
        self.assertEqual(self.req("GET", "/tasks").json["total"], 0)
        self.assertEqual(self.req("POST", "/tasks/vip-4/claim").json["total"], 500)
        self.assertEqual(self.req("POST", "/tasks/vip-4/claim").json["total"], 500)
        self.assertEqual(self.req("GET", "/me").json["balance"], 1300)

    def test_mission_contract_all_vip_rewards_and_concurrent_claim(self):
        from backend.rewards import claim_task
        account = self.register()
        self.assertEqual(self.req("POST", "/tasks/vip-4/claim").status_code, 409)
        self.assertEqual(self.req("POST", "/tasks/not-a-mission/claim").status_code, 404)
        initial = self.req("GET", "/tasks").json["items"]
        self.assertEqual([(t["target"], t["reward"]) for t in initial[:3]],
                         [(3, 1000), (10, 3000), (30, 10000)])
        self.assertEqual([t["reward"] for t in initial[3:]], [500, 1000, 2500, 5000, 10000, 20000])
        with transaction() as conn:
            admin_adjust(conn, "isolated-test", account["id"], 10000, "credit", uid())
        for tier in range(4, 10):
            product = self.product_fixture(price=500, name=f"VIP{tier} Openi Ear", daily=0)
            self.assertEqual(self.req("POST", "/purchases", {"product_id": product, "client_request_id": uid()}).status_code, 200)
        self.assertEqual(self.req("GET", "/tasks").json["total"], 0)
        def claim():
            with transaction() as conn:
                return claim_task(conn, account["id"], "vip-9")["total"]
        with ThreadPoolExecutor(max_workers=4) as pool:
            self.assertEqual(list(pool.map(lambda _: claim(), range(4))), [20000] * 4)
        for tier in range(4, 9):
            self.assertEqual(self.req("POST", f"/tasks/vip-{tier}/claim").status_code, 200)
        self.assertEqual(self.req("GET", "/tasks").json["total"], 39000)
        other = app.test_client()
        self.register(client=other)
        self.assertEqual(self.req("POST", "/tasks/vip-9/claim", client=other).status_code, 409)
        self.assertEqual(self.req("GET", "/tasks", client=other).json["total"], 0)

    def test_mission_historical_credit_preserved_and_purchase_snapshot(self):
        from backend.db import ledger
        account = self.register()
        product = self.product_fixture(price=500, name="VIP4 Openi Ear", daily=0)
        self.req("POST", "/purchases", {"product_id": product, "client_request_id": uid()})
        with transaction() as conn:
            # Already paid under the former automatic policy; do not top up or repay.
            ledger(conn, account["id"], "task", 300, f"task:{account['id']}:vip-4", "Ancien palier", {"task_id": "vip-4"})
            conn.execute("UPDATE op_resources SET data=jsonb_set(data,'{name}','\"Renamed\"') WHERE id=%s", (product,))
        result = self.req("POST", "/tasks/vip-4/claim")
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.json["total"], 300)
        vip = next(t for t in result.json["items"] if t["id"] == "vip-4")
        self.assertTrue(vip["completed"])
        self.assertEqual(vip["current"], 1)

    def test_mission_only_direct_real_vip_purchases_count(self):
        sponsor = self.register()
        child_client, grandchild_client = app.test_client(), app.test_client()
        child = self.register(sponsor=sponsor, client=child_client)
        self.register(sponsor=child, client=grandchild_client)
        ordinary = self.product_fixture(price=500, name="Clip-On standard", daily=0)
        vip = self.product_fixture(price=500, name="VIP1 Openi Ear", daily=0)
        self.req("POST", "/purchases", {"product_id": ordinary, "client_request_id": uid()}, client=child_client)
        self.req("POST", "/purchases", {"product_id": vip, "client_request_id": uid()}, client=grandchild_client)
        self.assertEqual(self.req("GET", "/tasks").json["items"][0]["current"], 0)
        for _ in range(2):
            self.req("POST", "/purchases", {"product_id": vip, "client_request_id": uid()}, client=child_client)
        self.assertEqual(self.req("GET", "/tasks").json["items"][0]["current"], 1)

    def test_manual_deposit_pending_owner_channel_idempotency_and_approval(self):
        sponsor = self.register()
        account = self.register("+229", sponsor=sponsor)
        channel = self.channel_fixture("+229")
        body = {"client_request_id": uid(), "channel_id": channel, "amount": 1000,
                "payer_phone": account["phone"], "receipt_reference": "REAL-REF-ISOLATED-TEST"}
        created = self.req("POST", "/manual-deposits", body)
        self.assertEqual(created.status_code, 200, created.json)
        self.assertEqual(self.req("GET", "/me").json["balance"], 2300)
        self.assertEqual(self.req("POST", "/manual-deposits", body).json["id"], created.json["id"])
        self.assertEqual(self.req("POST", "/manual-deposits", {**body, "amount": 1001}).status_code, 409)
        other = app.test_client()
        other_user = self.register(client=other)
        self.assertEqual(self.req("GET", "/manual-deposits", client=other).json, [])
        self.assertEqual(self.req("POST", "/manual-deposits", {**body, "client_request_id": uid(), "payer_phone": other_user["phone"]}, client=other).status_code, 409)
        path = f"/admin/manual-deposits/{created.json['id']}"
        self.assertEqual(self.req("POST", path, {"decision": "approve"}).status_code, 401)
        admin = self.admin()
        self.assertEqual(self.req("POST", path, {"decision": "approve"}, client=admin).status_code, 400)
        results = self.parallel_requests(path, [{"decision": "approve", "funds_received": True}] * 5, client=admin)
        self.assertTrue(all(r.status_code == 200 for r in results), [r.json for r in results])
        self.assertEqual(self.req("GET", "/me").json["balance"], 3300)
        self.assertEqual(self.req("GET", "/transaction-history?kind=deposit").json["total"], 1)
        self.assertEqual(self.req("POST", path, {"decision": "reject", "note": "no"}, client=admin).status_code, 409)
        with transaction() as conn:
            self.assertEqual(balance(conn, sponsor["id"]), 2700)
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_deposits")["n"], 1)

    def test_wallet_dynamic_channels_and_country(self):
        self.register("+229")
        ci_channel = self.channel_fixture("+225")
        bj_channel = self.channel_fixture("+229")
        body = {"phone": "0100000011", "holder": "Test owner", "channel_id": ci_channel}
        self.assertEqual(self.req("POST", "/wallets", body).status_code, 409)
        response = self.req("POST", "/wallets", {**body, "channel_id": bj_channel})
        self.assertEqual(response.status_code, 201, response.json)
        self.assertEqual(response.json["operator"], "MTN")
        self.assertEqual(len(self.req("GET", "/payment-channels/me").json), 1)
        with transaction() as conn:
            conn.execute("UPDATE op_resources SET active=false WHERE id=%s", (bj_channel,))
        self.assertEqual(self.req("GET", "/payment-channels/me").json, [])

    def withdrawal_fixture(self):
        account = self.register()
        channel = self.channel_fixture()
        wallet = self.req("POST", "/wallets", {"phone": "12345678", "holder": "ISOLATED TEST", "channel_id": channel})
        self.assertEqual(wallet.status_code, 201, wallet.json)
        with transaction() as conn:
            admin_adjust(conn, "isolated-test", account["id"], 10000, "credit", uid())
        body = {"amount": 2301, "wallet_id": wallet.json["id"], "client_request_id": uid()}
        return account, body

    def test_withdrawal_purchase_prerequisite_hold_rejection_and_idempotency(self):
        account, body = self.withdrawal_fixture()
        self.assertEqual(self.req("POST", "/withdrawals", body).status_code, 409)
        product = self.product_fixture(price=500)
        self.req("POST", "/purchases", {"product_id": product, "client_request_id": uid()})
        response = self.req("POST", "/withdrawals", body)
        self.assertEqual(response.status_code, 200, response.json)
        self.assertEqual((response.json["received_amount"], response.json["fee"]), (1841, 460))
        self.assertEqual(self.req("POST", "/withdrawals", body).json["id"], response.json["id"])
        self.assertEqual(self.req("GET", "/me").json["balance"], 9499)
        self.assertEqual(self.req("GET", "/me").json["withdrawn"], 0)
        history = self.req("GET", "/transaction-history?kind=withdrawal").json["items"][0]
        self.assertEqual(history["status"], "pending")
        self.assertIsNone(history["received_amount"])
        admin = self.admin()
        path = f"/admin/withdrawals/{response.json['id']}"
        self.assertEqual(self.req("POST", path, {"decision": "reject"}, client=admin).status_code, 400)
        results = self.parallel_requests(path, [{"decision": "reject", "note": "Isolated test rejection"}] * 5, client=admin)
        self.assertTrue(all(r.status_code == 200 for r in results), [r.json for r in results])
        self.assertEqual(self.req("GET", "/me").json["balance"], 11800)
        self.assertEqual(self.req("GET", "/me").json["withdrawn"], 0)
        self.assertEqual(self.req("GET", "/transaction-history?kind=withdrawal").json["items"][0]["status"], "failed")
        with transaction() as conn:
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_ledger WHERE kind='withdrawal_refund'")["n"], 1)

    def test_withdrawal_concurrent_holds_overdraft_and_payout_proof(self):
        account, body = self.withdrawal_fixture()
        product = self.product_fixture(price=500)
        self.req("POST", "/purchases", {"product_id": product, "client_request_id": uid()})
        requests = [{**body, "amount": 7000, "client_request_id": uid()} for _ in range(5)]
        results = self.parallel_requests("/withdrawals", requests)
        self.assertEqual(sum(r.status_code == 200 for r in results), 1)
        self.assertEqual(sum(r.status_code == 409 for r in results), 4)
        created = next(r.json for r in results if r.status_code == 200)
        admin = self.admin()
        path = f"/admin/withdrawals/{created['id']}"
        self.assertEqual(self.req("POST", path, {"decision": "approve"}, client=admin).status_code, 400)
        approved = {"decision": "approve", "payout_sent": True, "payout_reference": "ISOLATED-PAYOUT-REF"}
        self.assertEqual(self.req("POST", path, approved, client=admin).status_code, 200)
        self.assertEqual(self.req("POST", path, approved, client=admin).status_code, 200)
        self.assertEqual(self.req("GET", "/me").json["balance"], 4800)
        self.assertEqual(self.req("GET", "/me").json["withdrawn"], 7000)
        history = self.req("GET", "/transaction-history?kind=withdrawal").json["items"][0]
        self.assertEqual((history["status"], history["received_amount"]), ("successful", 5600))
        self.assertEqual(self.req("POST", path, {"decision": "reject", "note": "no"}, client=admin).status_code, 409)

    def test_archive_admin_auth_overview_and_real_account_search(self):
        self.assertEqual(self.req("GET", "/archive-admin/overview").status_code, 401)
        self.assertEqual(self.req("POST", "/archive-admin/login", {"password": ADMIN_PASSWORD}, headers={}).status_code, 403)
        account = self.register()
        operator = app.test_client()
        self.assertEqual(self.req("POST", "/archive-admin/login", {"password": ADMIN_PASSWORD}, client=operator).status_code, 200)
        overview = self.req("GET", "/archive-admin/overview?summary=true", client=operator)
        self.assertEqual(overview.status_code, 200, overview.json)
        self.assertEqual(overview.json["stats"]["users"], 1)
        found = self.req("GET", "/archive-admin/users/search?search=" + account["referral_code"], client=operator).json
        self.assertEqual(found["users"][0]["id"], account["id"])
        self.assertEqual(found["users"][0]["balance"], 2300)
        self.assertEqual(self.req("POST", "/archive-admin/logout", client=operator).status_code, 200)
        self.assertEqual(self.req("GET", "/archive-admin/overview", client=operator).status_code, 401)

    def test_archive_resources_map_to_existing_customer_resources(self):
        self.register()
        operator = self.admin()
        product = {"name": "Imported VIP", "price": 500, "dailyIncome": 20, "durationDays": 30, "totalIncome": 600}
        response = self.req("POST", "/archive-admin/products", product, client=operator)
        self.assertEqual(response.status_code, 200, response.json)
        product_id = response.json["resource"]["id"]
        self.assertTrue(any(p["id"] == product_id for p in self.req("GET", "/products").json))
        self.assertEqual(self.req("POST", "/archive-admin/products", {**product, "totalIncome": 999}, client=operator).status_code, 400)
        channel = {"country": "Togo", "countryCode": "+228", "operatorName": "TEST ONLY",
            "receiverNumber": "12345678", "receiverName": "TEST MERCHANT", "ussdTemplate": "*123*{account}*{amount}#",
            "logoUrl": "", "logoColor": "#123456", "logoText": "TEST"}
        response = self.req("POST", "/archive-admin/payment-channels", channel, client=operator)
        self.assertEqual(response.status_code, 200, response.json)
        self.assertEqual(self.req("GET", "/payment-channels/me").json[0]["data"]["merchant_account"], "12345678")
        gift = self.req("POST", "/archive-admin/gift-codes", {"code": "TESTGIFT123456789", "amount": 100, "maxRedemptions": 2, "expiresInDays": 2}, client=operator)
        self.assertEqual(gift.status_code, 200, gift.json)
        self.assertEqual(self.req("GET", "/archive-admin/gift-codes", client=operator).json["codes"][0]["maxRedemptions"], 2)
        announcement = self.req("POST", "/archive-admin/announcements", {"title": "TEST", "content": "Test announcement"}, client=operator)
        self.assertEqual(announcement.status_code, 200, announcement.json)
        aid = announcement.json["resource"]["id"]
        self.assertEqual(self.req("GET", "/announcements").json, [])
        self.assertEqual(self.req("POST", f"/archive-admin/announcements/{aid}/publish", client=operator).status_code, 200)
        self.assertEqual(self.req("GET", "/announcements").json[0]["data"]["state"], "published")

    def test_archive_credit_vip_and_withdrawal_proof_are_real_and_idempotent(self):
        account, body = self.withdrawal_fixture()
        operator = self.admin()
        product = self.product_fixture(price=500)
        base = f"/archive-admin/users/{account['id']}"
        credit = {"amount": 1000, "requestId": uid()}
        for _ in range(2):
            self.assertEqual(self.req("POST", base + "/credit", credit, client=operator).status_code, 200)
        grant = {"productId": product, "requestId": uid()}
        for _ in range(2):
            result = self.req("POST", base + "/grant-vip", grant, client=operator)
            self.assertEqual(result.status_code, 200, result.json)
        result = self.req("POST", "/withdrawals", body)
        self.assertEqual(result.status_code, 200, result.json)
        wid = result.json["id"]
        review = f"/archive-admin/withdrawals/{wid}"
        self.assertEqual(self.req("PATCH", review, {"status": "completed", "proofReference": "TEST-PROOF"}, client=operator).status_code, 400)
        proof = {"status": "completed", "proofReference": "TEST-PROOF", "payoutSent": True}
        self.assertEqual(self.req("PATCH", review, proof, client=operator).status_code, 200)
        self.assertEqual(self.req("PATCH", review, proof, client=operator).status_code, 200)
        history = self.req("GET", "/archive-admin/transaction-history?type=withdrawal", client=operator)
        self.assertEqual(history.status_code, 200, history.json)
        self.assertEqual(history.json["transactions"][0]["netAmount"], 1841)
        self.assertEqual(self.req("GET", base, client=operator).json["wallet"]["totalAdminCredits"], 11000)

    def test_archive_manual_deposit_approval_requires_explicit_receipt(self):
        self.register()
        channel = self.channel_fixture()
        item = self.req("POST", "/manual-deposits", {"amount": 1000, "channel_id": channel,
            "client_request_id": uid(), "payer_phone": "12345678", "receipt_reference": "IMPORT-TEST-RECEIPT"}).json
        operator = self.admin()
        path = f"/archive-admin/deposits/{item['id']}"
        self.assertEqual(self.req("PATCH", path, {"status": "approved"}, client=operator).status_code, 400)
        approved = {"status": "approved", "fundsReceived": True}
        for _ in range(2):
            self.assertEqual(self.req("PATCH", path, approved, client=operator).status_code, 200)
        history = self.req("GET", "/archive-admin/transaction-history?type=deposit", client=operator).json
        self.assertEqual(history["total"], 1)
        self.assertEqual(self.req("GET", "/me").json["balance"], 3300)

    def test_archive_schedule_and_old_pending_fees_preserved(self):
        from datetime import datetime
        from zoneinfo import ZoneInfo
        from backend.policy import withdrawal_window_open
        operator = self.admin()
        with transaction() as conn:
            zone = ZoneInfo("Africa/Lagos")
            for hour, expected in ((9, False), (10, True), (17, True), (18, True), (23, True), (0, False)):
                self.assertEqual(withdrawal_window_open(conn, datetime(2026, 10, 20, hour, tzinfo=zone)), expected)
        self.assertEqual(self.req("PATCH", "/archive-admin/withdraw-override", {"mode": "closed"}, client=operator).status_code, 200)
        with transaction() as conn:
            self.assertFalse(withdrawal_window_open(conn))
        self.assertEqual(self.req("PATCH", "/archive-admin/withdraw-override", {"mode": "scheduled"}, client=operator).status_code, 200)
        account, body = self.withdrawal_fixture()
        product = self.product_fixture(price=500)
        self.req("POST", "/purchases", {"product_id": product, "client_request_id": uid()})
        item = self.req("POST", "/withdrawals", body).json
        with transaction() as conn:
            conn.execute("UPDATE op_withdrawals SET amount=2201,received_amount=1716,fee=485 WHERE id=%s", (item["id"],))
        body["amount"] = 2201
        with patch("backend.finance.withdrawal_window_open", return_value=False):
            repeated = self.req("POST", "/withdrawals", body)
        self.assertEqual(repeated.status_code, 200, repeated.json)
        self.assertEqual((repeated.json["received_amount"], repeated.json["fee"]), (1716, 485))

    def test_sonar_explicitly_disabled_even_if_credentials_configured(self):
        account = self.register("+229")
        with patch.object(sonarapay, "SONARAPAY_ENABLED", False), patch.object(sonarapay.transport, "request") as external:
            self.assertFalse(self.req("GET", "/config").json["sonar_configured"])
            result = self.req("POST", "/sonarapay/payments", {"amount": 1000, "operator": "mtn_bj",
                              "payer_phone": account["phone"], "client_request_id": uid()})
            self.assertEqual(result.status_code, 503)
            external.assert_not_called()

    def test_manual_receipt_case_collision_direct_and_queue_and_rejection(self):
        account = self.register()
        channel = self.channel_fixture()
        body = {"client_request_id": uid(), "channel_id": channel, "amount": 1000,
                "payer_phone": account["phone"], "receipt_reference": "case-sensitive-test"}
        result = self.req("POST", "/manual-deposits", body)
        self.assertEqual(result.status_code, 200, result.json)
        admin = self.admin()
        direct = {"phone": account["phone"], "amount": 1000, "reference": "case-sensitive-test", "funds_received": True}
        self.assertEqual(self.req("POST", "/admin/deposits", direct, client=admin).status_code, 200)
        path = f"/admin/manual-deposits/{result.json['id']}"
        self.assertEqual(self.req("POST", path, {"decision": "approve", "funds_received": True}, client=admin).status_code, 200)
        self.assertEqual(self.req("GET", "/me").json["balance"], 3300)
        self.assertEqual(self.req("GET", "/transaction-history?kind=deposit").json["total"], 1)
        other = app.test_client()
        account2 = self.register(client=other)
        self.assertEqual(self.req("POST", "/manual-deposits",
            {**body, "client_request_id": uid(), "payer_phone": account2["phone"]}, client=other).status_code, 409)
        body.update(client_request_id=uid(), receipt_reference="reject-receipt")
        rejected = self.req("POST", "/manual-deposits", body).json
        path = f"/admin/manual-deposits/{rejected['id']}"
        self.assertEqual(self.req("POST", path, {"decision": "reject", "note": "Réception non vérifiée"}, client=admin).status_code, 200)
        self.assertEqual(self.req("GET", "/me").json["balance"], 3300)
        self.assertEqual(self.req("POST", path, {"decision": "approve", "funds_received": True}, client=admin).status_code, 409)

    def test_withdrawal_foreign_wallet_blocked_and_disabled_channel(self):
        owner, body = self.withdrawal_fixture()
        product = self.product_fixture(price=500)
        self.req("POST", "/purchases", {"product_id": product, "client_request_id": uid()})
        other = app.test_client()
        user = self.register(client=other)
        self.req("POST", "/purchases", {"product_id": product, "client_request_id": uid()}, client=other)
        self.assertEqual(self.req("POST", "/withdrawals", body, client=other).status_code, 404)
        self.assertEqual(self.req("POST", "/withdrawals", {**body, "amount": 2199}).status_code, 400)
        with transaction() as conn:
            conn.execute("UPDATE op_users SET withdrawals_blocked=true WHERE id=%s", (owner["id"],))
        self.assertEqual(self.req("POST", "/withdrawals", body).status_code, 403)
        with transaction() as conn:
            conn.execute("UPDATE op_users SET withdrawals_blocked=false WHERE id=%s", (owner["id"],))
            conn.execute("UPDATE op_resources SET active=false WHERE kind='channels'")
        self.assertEqual(self.req("POST", "/withdrawals", body).status_code, 409)
        self.assertEqual(self.req("GET", "/me").json["balance"], 11800)

    def test_payout_sent_then_account_blocked_still_settles_once(self):
        admin = self.admin()
        for flag in ("blocked", "banned", "withdrawals_blocked"):
            with self.subTest(flag=flag):
                account, body = self.withdrawal_fixture()
                product = self.product_fixture(price=500)
                self.req("POST", "/purchases", {"product_id": product, "client_request_id": uid()})
                created = self.req("POST", "/withdrawals", body)
                self.assertEqual(created.status_code, 200, created.json)
                # The transfer is considered already sent in this isolated fixture.
                # Admin then blocks the account before recording its actual outcome.
                self.assertEqual(self.req("PATCH", f"/admin/users/{account['id']}", {flag: True}, client=admin).status_code, 200)
                listing = self.req("GET", "/admin/finance", client=admin).json
                listed = next(w for w in listing["withdrawals"] if w["id"] == created.json["id"])
                self.assertTrue(listed["account_flags"][flag])
                path = f"/admin/withdrawals/{created.json['id']}"
                proof = {"decision": "approve", "payout_sent": True, "payout_reference": "QA-PAID-BEFORE-" + flag}
                self.assertEqual(self.req("POST", path, {**proof, "payout_sent": False}, client=admin).status_code, 400)
                self.assertEqual(self.req("POST", path, proof, client=admin).status_code, 200)
                self.assertEqual(self.req("POST", path, proof, client=admin).status_code, 200)
                self.assertEqual(self.req("POST", path, {"decision": "reject", "note": "Must not refund paid funds"}, client=admin).status_code, 409)
                with transaction() as conn:
                    self.assertEqual(balance(conn, account["id"]), 9499)
                    self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_ledger WHERE user_id=%s AND kind='withdrawal_refund'", (account["id"],))["n"], 0)
                    entry = row(conn, "SELECT * FROM op_audit WHERE target=%s AND action='withdrawal_successful'", (created.json["id"],))
                    self.assertTrue(entry["detail"]["account_flags"][flag])
                    self.assertTrue(entry["detail"]["external_payment_confirmed"])
                detail = self.req("GET", f"/admin/users/{account['id']}", client=admin).json
                self.assertEqual(detail["user"]["withdrawn"], 2301)

    def test_products_vip_snapshot_no_money_and_delete_protection(self):
        account, admin = self.register(), self.admin()
        payload = {"data": {"name": "Produit test", "price": 1500, "duration_days": 30}, "active": True}
        product = self.req("POST", "/admin/resources/products", payload, client=admin)
        self.assertEqual(product.status_code, 201, product.json)
        product_id = product.json["id"]
        data = {"user_id": account["id"], "product_id": product_id, "operation_id": uid()}
        vip = self.req("POST", "/admin/vip", data, client=admin)
        self.assertEqual(vip.status_code, 200, vip.json)
        self.assertEqual(self.req("POST", "/admin/vip", data, client=admin).json["id"], vip.json["id"])
        data["operation_id"] = uid()
        self.assertEqual(self.req("POST", "/admin/vip", data, client=admin).status_code, 409)
        payload["data"]["name"] = "Renommé"
        self.req("PATCH", f"/admin/resources/products/{product_id}", payload, client=admin)
        self.assertEqual(self.req("GET", "/me").json["vip"][0]["snapshot"]["name"], "Produit test")
        self.assertEqual(self.req("GET", "/me").json["balance"], 2300)
        self.assertEqual(self.req("DELETE", f"/admin/resources/products/{product_id}", client=admin).status_code, 409)
        self.assertEqual(self.req("DELETE", f"/admin/vip/{vip.json['id']}", client=admin).status_code, 200)
        self.assertEqual(self.req("DELETE", f"/admin/resources/products/{product_id}", client=admin).status_code, 409)

    def test_channels_country_filter_and_configuration(self):
        account, admin = self.register(), self.admin()
        body = {"active": True, "data": {"country": "+225", "operator": "Test", "beneficiary": "Test",
                "merchant_account": "1234", "ussd_template": "*123*{account}*{amount}#", "order": 2}}
        self.assertEqual(self.req("POST", "/admin/resources/channels", body, client=admin).status_code, 201)
        self.assertEqual(self.req("GET", "/payment-channels/me").json, [])
        body["data"]["country"] = "+228"
        self.req("POST", "/admin/resources/channels", body, client=admin)
        self.assertEqual(len(self.req("GET", "/payment-channels/me").json), 1)
        self.register("+229")
        self.assertEqual(self.req("GET", "/payment-channels/me").json, [])

    def payment_fixture(self):
        account = self.register("+229")
        payment_id = uid()
        with transaction() as conn:
            conn.execute("""INSERT INTO op_payment_requests(id,user_id,client_request_id,amount,operator,payer_phone,key_fingerprint,reference)
                VALUES(%s,%s,%s,1000,'mtn_bj',%s,%s,%s)""",
                (payment_id, account["id"], uid(), account["phone"], digest("test-key-never-real"), f"ref-{payment_id}"))
        tx = {"transaction": {"reference": f"ref-{payment_id}", "status": "successful", "amount": 1000, "currency": "XOF"}}
        return account, payment_id, tx

    def test_payment_pending_success_exactly_once(self):
        account, payment_id, payload = self.payment_fixture()
        payload["transaction"]["status"] = "pending"
        sonarapay.settle(payment_id, payload)
        with transaction() as conn:
            self.assertEqual(balance(conn, account["id"]), 2300)
        payload["transaction"]["status"] = "successful"
        with ThreadPoolExecutor(max_workers=4) as pool:
            list(pool.map(lambda _: sonarapay.settle(payment_id, payload), range(4)))
        with transaction() as conn:
            self.assertEqual(balance(conn, account["id"]), 3300)
            self.assertEqual(row(conn, "SELECT count(*) AS n FROM op_deposits")["n"], 1)

    def test_payment_mismatch_no_credit(self):
        for mismatch in ({"amount": 1001}, {"currency": "USD"}, {"reference": "wrong-ref"}, {"phone": "+2290199999999"}):
            account, payment_id, payload = self.payment_fixture()
            payload["transaction"].update(mismatch)
            result = sonarapay.settle(payment_id, payload)
            self.assertEqual(result["status"], "review")
            with transaction() as conn:
                self.assertEqual(balance(conn, account["id"]), 2300)

    def test_payment_failed_and_unknown_status_do_not_credit(self):
        for state in ("failed", "unexpected_provider_state"):
            account, payment_id, payload = self.payment_fixture()
            payload["transaction"]["status"] = state
            result = sonarapay.settle(payment_id, payload)
            self.assertEqual(result["status"], "failed" if state == "failed" else "unknown")
            self.assertIsNone(result["credited_at"])
            with transaction() as conn:
                self.assertEqual(balance(conn, account["id"]), 2300)

    def test_payment_camel_case_identity_is_verified_before_credit(self):
        account, payment_id, payload = self.payment_fixture()
        payload["transaction"].update({"operatorId": "mtn_bj", "countryCode": "BJ",
                                       "customerPhone": account["phone"]})
        result = sonarapay.settle(payment_id, payload)
        self.assertEqual(result["status"], "successful")
        self.assertIsNotNone(result["credited_at"])
        with transaction() as conn:
            self.assertEqual(balance(conn, account["id"]), 3300)

    def test_payment_camel_case_mismatches_never_credit(self):
        for mismatch in ({"operatorId": "moov_bj"}, {"countryCode": "CI"},
                         {"customerPhone": "+2290199999999"},
                         {"operator_id": "mtn_bj", "operatorId": "moov_bj"}):
            with self.subTest(mismatch=mismatch):
                account, payment_id, payload = self.payment_fixture()
                payload["transaction"].update(mismatch)
                result = sonarapay.settle(payment_id, payload)
                self.assertEqual(result["status"], "review")
                self.assertIsNone(result["credited_at"])
                with transaction() as conn:
                    self.assertEqual(balance(conn, account["id"]), 2300)

    def test_team_masks_members_and_counts_real_levels(self):
        ancestor_client = app.test_client()
        ancestor = self.register(client=ancestor_client)
        child = self.register(sponsor=ancestor)
        grandchild = self.register(sponsor=child)
        self.register(sponsor=grandchild)
        result = self.req("GET", "/team", client=ancestor_client)
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.json["total"], 3)
        self.assertEqual([level["count"] for level in result.json["levels"]], [1, 1, 1])
        self.assertNotIn(child["phone"], json.dumps(result.json))
        self.assertIn("****", result.json["levels"][0]["members"][0]["phone"])

    def test_payment_creation_is_not_success_and_stable_id(self):
        account = self.register("+229")
        data = {"amount": 1000, "operator": "mtn_bj", "payer_phone": account["phone"], "client_request_id": uid()}
        calls = []

        def transport(method, url, **kwargs):
            calls.append((method, kwargs))
            if method == "POST":
                return FakeResponse({"transaction": {"reference": "provider-test-ref", "status": "successful"}})
            return FakeResponse({"transaction": {"reference": "provider-test-ref", "status": "pending"}})

        with patch.object(sonarapay.transport, "request", side_effect=transport):
            response = self.req("POST", "/sonarapay/payments", data)
            self.assertEqual(response.status_code, 201, response.json)
            self.assertEqual(response.json["status"], "pending")
            body = calls[0][1]["json"]
            self.assertEqual(body["countryCode"], "BJ")
            self.assertEqual(body["currency"], "XOF")
            self.assertEqual(body["operatorId"], "mtn_bj")
            self.assertEqual(body["customerPhone"], account["phone"])
            self.assertNotIn("phone", body)
            self.assertIsNone(response.json["credited_at"])
            again = self.req("POST", "/sonarapay/payments", data)
            self.assertEqual(response.json["id"], again.json["id"])
        self.assertEqual(sum(c[0] == "POST" for c in calls), 1)
        self.assertEqual(self.req("GET", "/me").json["balance"], 2300)

    def test_network_uncertainty_retry_same_key_and_rotation(self):
        account = self.register("+229")
        data = {"amount": 1000, "operator": "mtn_bj", "payer_phone": account["phone"], "client_request_id": uid()}
        import requests
        with patch.object(sonarapay.transport, "request", side_effect=requests.Timeout):
            created = self.req("POST", "/sonarapay/payments", data)
        payment_id = created.json["id"]
        self.assertEqual(created.json["status"], "unknown")
        with transaction() as conn:
            conn.execute("UPDATE op_payment_requests SET checked_at=now()-interval '10 seconds' WHERE id=%s", (payment_id,))
        calls = []

        def transport(method, url, **kwargs):
            calls.append(kwargs)
            return FakeResponse({"transaction": {"reference": "retry-same-ref", "status": "pending"}})
        with patch.object(sonarapay.transport, "request", side_effect=transport):
            self.req("POST", f"/sonarapay/payments/{payment_id}/retry")
        self.assertEqual(calls[0]["headers"]["Idempotency-Key"], payment_id)
        with transaction() as conn:
            conn.execute("UPDATE op_payment_requests SET checked_at=now()-interval '10 seconds' WHERE id=%s", (payment_id,))
        # A known reference must remain verifiable after key rotation. It must
        # never create another provider order merely because the key changed.
        with patch.dict(os.environ, {"SONARAPAY_SDK_KEY": "rotated-test-key"}), patch.object(sonarapay.transport, "request", side_effect=transport) as http:
            result = self.req("POST", f"/sonarapay/payments/{payment_id}/retry")
            self.assertEqual(result.json["status"], "pending")
            http.assert_called_once()
            self.assertEqual(http.call_args.args[0], "GET")

    def test_provider_html_vs_auth_error_and_otp_not_stored(self):
        account, payment_id, payload = self.payment_fixture()
        with patch.object(sonarapay.transport, "request", return_value=FakeResponse(None, 403, "text/html")):
            result = sonarapay.process_payment(payment_id)
            self.assertEqual(result["error_code"], "gateway_non_json")
        with transaction() as conn:
            conn.execute("UPDATE op_payment_requests SET checked_at=now()-interval '10 seconds' WHERE id=%s", (payment_id,))
        with patch.object(sonarapay.transport, "request", return_value=FakeResponse({"error": "denied"}, 401)):
            result = sonarapay.process_payment(payment_id)
            self.assertEqual(result["error_code"], "provider_authentication")
        with transaction() as conn:
            conn.execute("UPDATE op_payment_requests SET checked_at=now()-interval '10 seconds' WHERE id=%s", (payment_id,))
        payload["transaction"]["status"] = "otp_required"
        with patch.object(sonarapay.transport, "request", return_value=FakeResponse(payload)):
            # OTP is never submitted once a provider reference already exists.
            from backend.errors import ApiError
            with self.assertRaises(ApiError):
                sonarapay.process_payment(payment_id, retry=True, otp="123456")
        with patch.object(sonarapay.transport, "request", return_value=FakeResponse(payload)):
            result = sonarapay.process_payment(payment_id)
            self.assertEqual(result["status"], "otp_required")
        with transaction() as conn:
            record = row(conn, "SELECT * FROM op_payment_requests WHERE id=%s", (payment_id,))
            self.assertNotIn("123456", str(record))

    def test_payment_foreign_owner_and_configuration_gate(self):
        account, payment_id, payload = self.payment_fixture()
        other = app.test_client()
        self.register("+229", client=other)
        self.assertEqual(self.req("GET", f"/sonarapay/payments/{payment_id}", client=other).status_code, 404)
        with patch.dict(os.environ, {"SONARAPAY_SDK_KEY": ""}):
            self.assertFalse(self.req("GET", "/config").json["sonar_configured"])
            response = self.req("POST", "/sonarapay/payments", {"amount": 1000, "operator": "mtn_bj", "payer_phone": account["phone"], "client_request_id": uid()})
            self.assertEqual(response.status_code, 503)

    def test_direct_otp_repeats_creation_body_without_persisting_otp(self):
        account = self.register("+225")
        data = {"amount": 5000, "operator": "orange_ci", "payer_phone": account["phone"], "client_request_id": uid()}
        calls = []
        def transport(method, url, **kwargs):
            calls.append((method, url, kwargs))
            if method == "POST" and "otp" not in kwargs["json"]:
                return FakeResponse({"requiresOtp": True, "status": "otp_required", "ussdCode": "#144*82#"})
            if method == "POST":
                return FakeResponse({"transaction": {"reference": "PAY-otp-test", "status": "processing"}})
            return FakeResponse({"success": True, "transaction": {"reference": "PAY-otp-test", "status": "successful",
                "amount": 5000, "currency": "XOF", "operator_id": "orange_ci",
                "customer_phone": account["phone"], "country_code": "CI"}})
        with patch.object(sonarapay.transport, "request", side_effect=transport):
            created = self.req("POST", "/sonarapay/payments", data)
            self.assertEqual(created.json["status"], "otp_required")
            payment_id = created.json["id"]
            with transaction() as conn:
                conn.execute("UPDATE op_payment_requests SET checked_at=now()-interval '10 seconds' WHERE id=%s", (payment_id,))
            self.req("GET", f"/sonarapay/payments/{payment_id}")
            self.assertEqual(len(calls), 1)  # A status GET never sends a new push.
            result = self.req("POST", f"/sonarapay/payments/{payment_id}/retry", {"otp": "123456"})
        self.assertEqual(result.json["status"], "successful")
        posts = [c for c in calls if c[0] == "POST"]
        self.assertEqual(len(posts), 2)
        self.assertEqual(posts[0][1], posts[1][1])
        self.assertEqual(posts[0][2]["headers"]["Idempotency-Key"], posts[1][2]["headers"]["Idempotency-Key"])
        self.assertEqual({**posts[0][2]["json"], "otp": "123456"}, posts[1][2]["json"])
        with transaction() as conn:
            self.assertEqual(balance(conn, account["id"]), 7300)
            self.assertNotIn("123456", str(row(conn, "SELECT * FROM op_payment_requests WHERE id=%s", (payment_id,))))

    def test_direct_country_currency_and_response_mismatches(self):
        account = self.register("+237")
        choices = self.req("GET", "/sonarapay/operators").json
        self.assertEqual({c["currency"] for c in choices}, {"XAF"})
        data = {"amount": 1000, "operator": "mtn_bj", "payer_phone": account["phone"], "client_request_id": uid()}
        self.assertEqual(self.req("POST", "/sonarapay/payments", data).status_code, 400)
        data["operator"] = "mtn_cm"
        def transport(method, url, **kwargs):
            if method == "POST":
                self.assertEqual(kwargs["json"]["currency"], "XAF")
                self.assertEqual(kwargs["json"]["countryCode"], "CM")
                return FakeResponse({"transaction": {"reference": "PAY-cm-test"}})
            return FakeResponse({"transaction": {"reference": "PAY-cm-test", "status": "successful",
                "amount": 1000, "currency": "XOF"}})
        with patch.object(sonarapay.transport, "request", side_effect=transport):
            result = self.req("POST", "/sonarapay/payments", data)
        self.assertEqual(result.json["status"], "review")
        self.assertEqual(self.req("GET", "/me").json["balance"], 2300)
        for mismatch in ({"operator_id": "moov_bj"}, {"customer_phone": "+2290199999999"}, {"country_code": "TG"}):
            _, payment_id, payload = self.payment_fixture()
            payload["transaction"].update(mismatch)
            self.assertEqual(sonarapay.settle(payment_id, payload)["status"], "review")

    def test_niger_and_wave_ci_are_manual_only(self):
        niger = self.register("+227")
        with patch.object(sonarapay.transport, "request") as external:
            self.assertEqual(self.req("GET", "/sonarapay/operators").json, [])
            for operator in ("airtel_ne", "moov_ne", "alizza_ne"):
                response = self.req("POST", "/sonarapay/payments", {"amount": 1000, "operator": operator,
                    "payer_phone": niger["phone"], "client_request_id": uid()})
                self.assertEqual(response.status_code, 403)
            ci = self.register("+225")
            choices = self.req("GET", "/sonarapay/operators").json
            self.assertEqual({c["id"] for c in choices}, {"orange_ci", "mtn_ci", "moov_ci"})
            response = self.req("POST", "/sonarapay/payments", {"amount": 1000, "operator": "wave_ci",
                "payer_phone": ci["phone"], "client_request_id": uid()})
            self.assertEqual(response.status_code, 400)
            external.assert_not_called()

    def test_admin_direct_history_is_visible_and_not_manually_approvable(self):
        account, payment_id, payload = self.payment_fixture()
        admin = self.admin()
        result = self.req("GET", "/archive-admin/transaction-history?type=deposit&status=pending", client=admin)
        self.assertEqual(result.status_code, 200, result.json)
        self.assertIn("sonarapay", json.dumps(result.json))
        denied = self.req("PATCH", f"/archive-admin/deposits/{payment_id}",
            {"status": "approved", "fundsReceived": True}, client=admin)
        self.assertEqual(denied.status_code, 404)
        with transaction() as conn:
            self.assertEqual(balance(conn, account["id"]), 2300)
        sonarapay.settle(payment_id, payload)
        with transaction() as conn:
            from backend.archive_admin import HISTORY_SQL
            count = row(conn, HISTORY_SQL + "SELECT count(*) AS n FROM enriched WHERE user_id=%s", (account["id"],))["n"]
            self.assertEqual(count, 1)

    def test_accounting_rollback_after_credit_before_tracking(self):
        account, payment_id, payload = self.payment_fixture()
        real = sonarapay.approve_deposit

        def fail_after_credit(*args, **kwargs):
            real(*args, **kwargs)
            raise RuntimeError("test-only-failure-after-ledger")
        with patch.object(sonarapay, "approve_deposit", side_effect=fail_after_credit):
            with self.assertRaises(RuntimeError):
                sonarapay.settle(payment_id, payload)
        with transaction() as conn:
            self.assertEqual(balance(conn, account["id"]), 2300)
        sonarapay.settle(payment_id, payload)
        with transaction() as conn:
            self.assertEqual(balance(conn, account["id"]), 3300)


if __name__ == "__main__":
    main()
