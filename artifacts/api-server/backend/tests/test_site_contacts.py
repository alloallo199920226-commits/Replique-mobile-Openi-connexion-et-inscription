from . import test_platform as fixtures
from backend.config import SITE_CONTACTS, LEGACY_SITE_CONTACTS, PREVIOUS_WHATSAPP_URL
from backend.db import transaction, uid
from psycopg.types.json import Jsonb


class SiteContactsTests(fixtures.PlatformTestCase):
    def test_public_contacts_without_login(self):
        config = self.req("GET", "/config").json
        self.assertEqual(config["site"], SITE_CONTACTS)
        self.assertEqual(config["site"]["support_url"], "https://t.me/Atlhonworld")
        self.assertEqual(config["site"]["whatsapp_url"],
                         "https://chat.whatsapp.com/LkpOgjNReS5DIhLPV48Sgz?s=cl&p=i&mlu=4&ilr=4&iam=2")
        self.assertEqual(config["site"]["telegram_group_url"], "https://t.me/+7UaoPOhEzNRhYTVk")

    def test_saved_legacy_contacts_are_updated_without_losing_other_settings(self):
        with transaction() as conn:
            conn.execute("INSERT INTO op_resources(id,kind,data,active) VALUES(%s,'settings',%s,true)",
                         (uid(), Jsonb({**LEGACY_SITE_CONTACTS, "about_text": "Texte conservé"})))
        site = self.req("GET", "/config").json["site"]
        for field, expected in SITE_CONTACTS.items():
            self.assertEqual(site[field], expected)
        self.assertEqual(site["about_text"], "Texte conservé")

    def test_saved_previous_whatsapp_channel_is_replaced_with_group(self):
        with transaction() as conn:
            conn.execute("INSERT INTO op_resources(id,kind,data,active) VALUES(%s,'settings',%s,true)",
                         (uid(), Jsonb({"whatsapp_url": PREVIOUS_WHATSAPP_URL})))
        self.assertEqual(self.req("GET", "/config").json["site"]["whatsapp_url"],
                         SITE_CONTACTS["whatsapp_url"])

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
