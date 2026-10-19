-- No ledger writes or balance changes in migrations.
ALTER TABLE op_purchases ADD COLUMN client_request_id uuid;
ALTER TABLE op_purchases ADD COLUMN income_days integer NOT NULL DEFAULT 0 CHECK(income_days>=0);
CREATE UNIQUE INDEX op_purchases_request ON op_purchases(user_id,client_request_id);
CREATE INDEX op_purchases_owner ON op_purchases(user_id,created_at);
ALTER TABLE op_wallets DROP CONSTRAINT op_wallets_operator_check;
ALTER TABLE op_wallets ADD COLUMN channel_id uuid REFERENCES op_resources(id);

CREATE TABLE op_manual_deposits (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES op_users(id),
 client_request_id uuid NOT NULL, channel_id uuid NOT NULL REFERENCES op_resources(id),
 amount bigint NOT NULL CHECK(amount BETWEEN 500 AND 500000000),
 snapshot jsonb NOT NULL, payer_phone text NOT NULL,
 receipt_reference text NOT NULL UNIQUE, status text NOT NULL DEFAULT 'pending'
 CHECK(status IN ('pending','successful','rejected')),
 note text, created_at timestamptz NOT NULL DEFAULT now(), reviewed_at timestamptz,
 UNIQUE(user_id,client_request_id)
);
CREATE INDEX op_manual_owner ON op_manual_deposits(user_id,created_at);
CREATE TABLE op_withdrawals (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES op_users(id),
 client_request_id uuid NOT NULL, wallet_id uuid NOT NULL,
 amount bigint NOT NULL CHECK(amount BETWEEN 2200 AND 500000000),
 received_amount bigint NOT NULL CHECK(received_amount>0),
 fee bigint NOT NULL CHECK(fee>0), snapshot jsonb NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','successful','rejected')),
 payout_reference text UNIQUE, note text, created_at timestamptz NOT NULL DEFAULT now(),
 reviewed_at timestamptz, UNIQUE(user_id,client_request_id),
 CHECK(amount=received_amount+fee)
);
CREATE INDEX op_withdrawals_owner ON op_withdrawals(user_id,created_at);

-- Only the explicitly supplied reference tiers, at their reference price/duration.
-- Unknown or edited products require an explicit administrator-set daily income.
UPDATE op_resources SET data=data || jsonb_build_object(
 'daily_income', CASE (data->>'price')::bigint
   WHEN 15000 THEN 3150 WHEN 30000 THEN 6450 WHEN 65000 THEN 14300
   WHEN 150000 THEN 33750 WHEN 350000 THEN 80500
   WHEN 750000 THEN 180000 WHEN 1500000 THEN 375000 END)
WHERE kind='products' AND data->>'duration_days'='150'
 AND NOT data ? 'daily_income'
 AND ((data->>'name' ILIKE '%VIP3%' AND data->>'price'='15000')
   OR (data->>'name' ILIKE '%VIP4%' AND data->>'price'='30000')
   OR (data->>'name' ILIKE '%VIP5%' AND data->>'price'='65000')
   OR (data->>'name' ILIKE '%VIP6%' AND data->>'price'='150000')
   OR (data->>'name' ILIKE '%VIP7%' AND data->>'price'='350000')
   OR (data->>'name' ILIKE '%VIP8%' AND data->>'price'='750000')
   OR (data->>'name' ILIKE '%VIP9%' AND data->>'price'='1500000'));
