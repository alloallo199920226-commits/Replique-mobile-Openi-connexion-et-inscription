import os

COUNTRIES = [
    {"code": "+228", "name": "Togo", "length": 8},
    {"code": "+225", "name": "Côte d’Ivoire", "length": 10},
    {"code": "+229", "name": "Bénin", "length": 10},
    {"code": "+226", "name": "Burkina Faso", "length": 8},
    {"code": "+227", "name": "Niger", "length": 8},
    {"code": "+237", "name": "Cameroun", "length": 9},
]
RATES = [40, 2, 1]
BONUS = 1500
ATTENDANCE_BONUS = 200
MIN_DEPOSIT = 3000
MAX_DEPOSIT = 500_000_000
SITE_CONTACTS = {
    "whatsapp_url": "https://whatsapp.com/channel/0029VbE5JWx2P59bOUNizy14",
    "telegram_group_url": "https://t.me/+7UaoPOhEzNRhYTVk",
    "support_url": "https://t.me/Atlhonworld",
}
LEGACY_SITE_CONTACTS = {
    "whatsapp_url": "https://whatsapp.com/channel/0029Vb9NP8L3gvWjCvsAkK1o",
    "telegram_group_url": "https://t.me/+XOacpQ_6H0c1OGQ0",
    "support_url": "https://t.me/Oepniworld",
}
PREVIOUS_WHATSAPP_URL = "https://chat.whatsapp.com/LkpOgjNReS5DIhLPV48Sgz?s=cl&p=i&mlu=4&ilr=4&iam=2"
OPERATORS = ["mtn_bj", "moov_bj", "celtiis_bj"]
SONARAPAY_ENABLED = True  # Owner selected SDK Payin; a server-side key is still required.
MANUAL_DEPOSITS_ONLY = True  # New deposits in every country require administrative verification.
DISABLED = [
    "blog", "support_requests", "individual_notifications", "password_recovery",
]


def admin_path():
    value = os.getenv("admin", os.getenv("ADMIN_PATH", "/console")).strip()
    if value and not value.startswith("/"):
        value = "/" + value
    # A configurable UI address, never an authentication factor.
    import re
    return value if re.fullmatch(r"/[a-zA-Z0-9_-]{3,80}", value) and value not in ("/login", "/register", "/home", "/api") else "/console"


def admin_secret():
    value = os.getenv("ADMIN_ACCESS_PASSWORD", "")
    return value if 16 <= len(value) <= 256 else None
