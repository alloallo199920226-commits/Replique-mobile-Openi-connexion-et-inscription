"""Owned-product visibility, recorded income and user isolation."""
import unittest

from backend.db import transaction, uid
from backend.tests import test_platform as fixtures


class OwnedProductsTests(fixtures.PlatformTestCase):
    product_fixture = fixtures.PlatformTests.product_fixture

    def test_purchase_and_active_admin_grant_are_both_visible(self):
        account = self.register()
        product = self.product_fixture(price=500)
        purchase = self.req("POST", "/purchases", {
            "product_id": product, "client_request_id": uid(), "expected_price": 500,
        })
        self.assertEqual(purchase.status_code, 200, purchase.json)
        admin = self.admin()
        body = {"user_id": account["id"], "product_id": product, "operation_id": uid()}
        grant = self.req("POST", "/admin/vip", body, client=admin)
        self.assertEqual(grant.status_code, 200, grant.json)
        self.req("POST", "/admin/vip", body, client=admin)
        before = self.req("GET", "/me").json["balance"]
        with transaction() as conn:
            conn.execute("UPDATE op_resources SET data=data||'{\"name\":\"Changed\"}' WHERE id=%s", (product,))
        owned = self.req("GET", "/owned-products").json
        self.assertEqual(owned["quantity"], 2)
        self.assertEqual({p["source"] for p in owned["items"]}, {"purchase", "admin_grant"})
        self.assertEqual(owned["income"], 0)
        attributed = next(p for p in owned["items"] if p["source"] == "admin_grant")
        self.assertEqual(attributed["amount"], 0)
        self.assertEqual(attributed["income"], 0)
        self.assertIsNotNone(attributed["expires_at"])
        self.assertNotEqual(attributed["snapshot"]["name"], "Changed")
        self.assertEqual(self.req("GET", "/me").json["balance"], before)
        other = fixtures.app.test_client()
        self.register(client=other)
        self.assertEqual(self.req("GET", "/owned-products", client=other).json["quantity"], 0)
        self.req("DELETE", f"/admin/vip/{grant.json['id']}", client=admin)
        # Income-enabled products remain in the list after ending, like purchases.
        self.assertEqual(self.req("GET", "/owned-products").json["quantity"], 2)

    def test_legacy_expired_access_only_grant_is_not_shown_or_credited(self):
        account = self.register()
        product = self.product_fixture()
        grant = self.req("POST", "/admin/vip", {
            "user_id": account["id"], "product_id": product, "operation_id": uid(),
        }, client=self.admin())
        self.assertEqual(grant.status_code, 200, grant.json)
        before = self.req("GET", "/me").json["balance"]
        with transaction() as conn:
            conn.execute("""UPDATE op_vip SET income_enabled=false,created_at=now()-interval '151 days',
                expires_at=now()-interval '1 day' WHERE id=%s""", (grant.json["id"],))
        owned = self.req("GET", "/owned-products").json
        self.assertEqual(owned, {"items": [], "quantity": 0, "income": 0})
        self.assertEqual(self.req("GET", "/me").json["balance"], before)


if __name__ == "__main__":
    unittest.main()
