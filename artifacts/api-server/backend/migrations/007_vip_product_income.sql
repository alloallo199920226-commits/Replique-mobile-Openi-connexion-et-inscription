-- Enable product income for current active grants and future grants only.
-- Historical expired/revoked access-only grants remain unchanged.
ALTER TABLE op_vip ADD COLUMN income_enabled boolean NOT NULL DEFAULT false;
ALTER TABLE op_vip ADD COLUMN income_days integer NOT NULL DEFAULT 0 CHECK(income_days >= 0);
