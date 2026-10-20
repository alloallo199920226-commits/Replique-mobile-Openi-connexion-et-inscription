-- Additive migration ONLY. No account, referral code, balance, ledger, purchase,
-- historical fee or pending withdrawal is modified.
-- Missing row means the ZIP's normal 10:00–18:00 Africa/Casablanca schedule.
CREATE TABLE op_console_state (
 key text PRIMARY KEY CHECK(key='withdrawal_window'),
 value text NOT NULL CHECK(value IN ('auto','open','closed')),
 updated_at timestamptz NOT NULL DEFAULT now()
);
