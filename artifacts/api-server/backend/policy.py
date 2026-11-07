"""Withdrawal rules from the owner's imported administration, for NEW requests."""
from datetime import datetime
from zoneinfo import ZoneInfo
from .db import row
from .errors import require
from .accounting import audit
from .config import BONUS, ATTENDANCE_BONUS, MIN_DEPOSIT

MIN_WITHDRAWAL = 1500
WITHDRAWAL_FEE_PERCENT = 20
WITHDRAWAL_ZONE = ZoneInfo("Africa/Lagos")
# One-off owner instruction, not a replacement for the normal daily schedule.
# Keep historical exceptional decisions at their original absolute instants.
_HISTORICAL_ZONE = ZoneInfo("Africa/Casablanca")
PAUSE_REQUESTED_AT = datetime(2026, 10, 22, 18, 48, 32, tzinfo=_HISTORICAL_ZONE)
PAUSE_REOPENS_AT = datetime(2026, 10, 22, 20, 15, tzinfo=_HISTORICAL_ZONE)
EVENING_OPEN_REQUESTED_AT = datetime(2026, 10, 22, 20, 34, 41, tzinfo=_HISTORICAL_ZONE)
EVENING_OPEN_UNTIL = datetime(2026, 10, 23, 0, 0, tzinfo=_HISTORICAL_ZONE)
ZIP_CONFIG = {
    "depositMin": MIN_DEPOSIT, "withdrawalMin": MIN_WITHDRAWAL,
    "withdrawalFeePercent": WITHDRAWAL_FEE_PERCENT,
    "dashboxDeposit": MIN_DEPOSIT, "dashboxWithdraw": MIN_WITHDRAWAL,
    "signupBonus": BONUS, "checkinBonus": ATTENDANCE_BONUS, "maxWithdrawals": None,
}


def window_override(conn, now=None):
    state = row(conn, "SELECT value,updated_at FROM op_console_state WHERE key='withdrawal_window'")
    local = (now or datetime.now(WITHDRAWAL_ZONE)).astimezone(WITHDRAWAL_ZONE)
    # The latest owner instruction supersedes older manual overrides. After
    # midnight it returns to the normal schedule, not to a stale old override.
    if (local >= EVENING_OPEN_REQUESTED_AT
            and (not state or state["updated_at"] <= EVENING_OPEN_REQUESTED_AT)):
        return "open" if local < EVENING_OPEN_UNTIL else "auto"
    # A later explicit administrator decision takes precedence. Otherwise the
    # pause and evening reopening apply today, with normal hours tomorrow.
    if (PAUSE_REQUESTED_AT <= local and local.date() == PAUSE_REOPENS_AT.date()
            and (not state or state["updated_at"] <= PAUSE_REQUESTED_AT)):
        return "closed" if local < PAUSE_REOPENS_AT else "open"
    return state["value"] if state else "auto"


def withdrawal_window_open(conn, now=None):
    override = window_override(conn, now)
    if override in ("open", "closed"):
        return override == "open"
    local = (now or datetime.now(WITHDRAWAL_ZONE)).astimezone(WITHDRAWAL_ZONE)
    # Midnight is the exclusive end of the preceding day's window.
    return 10 <= local.hour < 24


def withdrawal_closed_message(now=None):
    local = (now or datetime.now(WITHDRAWAL_ZONE)).astimezone(WITHDRAWAL_ZONE)
    if PAUSE_REQUESTED_AT <= local < PAUSE_REOPENS_AT:
        return "Les retraits sont temporairement fermés. Réouverture prévue le 22/10/2026 à 20 h 15, heure du Maroc (Africa/Casablanca)."
    return "Les retraits sont actuellement fermés. Horaires normaux : de 10 h à 00 h (minuit), heure du Nigeria (Africa/Lagos, UTC+1), sauf décision administrative."


def set_override(conn, actor, body):
    # Uploaded UI wire names.
    mode = body.get("mode")
    if mode == "scheduled":
        mode = "auto"
    if mode is None and type(body.get("open")) is bool:
        mode = "open" if body["open"] else "closed"
    require(mode in ("open", "closed", "auto"), "Mode de retrait invalide.")
    conn.execute("""INSERT INTO op_console_state(key,value) VALUES('withdrawal_window',%s)
        ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=now()""", (mode,))
    audit(conn, actor, "withdrawal_window_override", None, {"mode": mode})
    return {"ok": True, "mode": mode}
