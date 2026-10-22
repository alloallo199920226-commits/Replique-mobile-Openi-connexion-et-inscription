from . import test_platform as fixtures
from backend.config import SITE_CONTACTS


class SiteContactsTests(fixtures.PlatformTestCase):
    def test_public_contacts_without_login(self):
        config = self.req("GET", "/config").json
        self.assertEqual(config["site"], SITE_CONTACTS)
        self.assertEqual(config["site"]["support_url"], "https://t.me/Oepniworld")
        self.assertEqual(config["site"]["whatsapp_url"],
                         "https://whatsapp.com/channel/0029Vb9NP8L3gvWjCvsAkK1o")
        self.assertEqual(config["site"]["telegram_group_url"], "https://t.me/+XOacpQ_6H0c1OGQ0")

    def test_admin_can_override_contacts_without_losing_unrelated_settings(self):
        admin = self.admin()
        body = {"active": True, "data": {
            "about_text": "Notre entreprise",
            "support_url": "https://t.me/another_support",
            "whatsapp_url": SITE_CONTACTS["whatsapp_url"],
            "telegram_group_url": SITE_CONTACTS["telegram_group_url"],
        }}
        result = self.req("POST", "/admin/resources/settings", body, client=admin)
        self.assertEqual(result.status_code, 201, result.json)
        site = self.req("GET", "/config").json["site"]
        self.assertEqual(site["support_url"], body["data"]["support_url"])
        self.assertEqual(site["about_text"], body["data"]["about_text"])
