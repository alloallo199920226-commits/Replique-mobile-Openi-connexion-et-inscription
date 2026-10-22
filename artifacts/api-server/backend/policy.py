"""Withdrawal rules from the owner's imported administration, for NEW requests."""
from datetime import datetime
from zoneinfo import ZoneInfo
from .db import row
from .errors import require
from .accounting import audit
from .config import BONUS, ATTENDANCE_BONUS, MIN_DEPOSIT

MIN_WITHDRAWAL = 1500
WITHDRAWAL_FEE_PERCENT = 20
WITHDRAWAL_ZONE = ZoneInfo("Africa/Casablanca")
ZIP_CONFIG = {
    "depositMin": MIN_DEPOSIT, "withdrawalMin": MIN_WITHDRAWAL,
    "withdrawalFeePercent": WITHDRAWAL_FEE_PERCENT,
    "dashboxDeposit": MIN_DEPOSIT, "dashboxWithdraw": MIN_WITHDRAWAL,
    "signupBonus": BONUS, "checkinBonus": ATTENDANCE_BONUS, "maxWithdrawals": None,
}


def window_override(conn):
    state = row(conn, "SELECT value FROM op_console_state WHERE key='withdrawal_window'")
    return state["value"] if state else "auto"


def withdrawal_window_open(conn, now=None):
    override = window_override(conn)
    if override in ("open", "closed"):
        return override == "open"
    local = (now or datetime.now(WITHDRAWAL_ZONE)).astimezone(WITHDRAWAL_ZONE)
    return 10 <= local.hour < 18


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
