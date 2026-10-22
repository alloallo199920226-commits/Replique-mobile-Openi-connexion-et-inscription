-- Additive migration: legacy requests were Benin/XOF only.
ALTER TABLE op_payment_requests ADD COLUMN IF NOT EXISTS country_code text NOT NULL DEFAULT 'BJ';
ALTER TABLE op_payment_requests ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'XOF';
ALTER TABLE op_payment_requests DROP CONSTRAINT IF EXISTS op_payment_requests_operator_check;
