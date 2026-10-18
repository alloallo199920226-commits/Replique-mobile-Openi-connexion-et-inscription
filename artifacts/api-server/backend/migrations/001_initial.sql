BEGIN;
CREATE TABLE IF NOT EXISTS op_users (
 id uuid PRIMARY KEY, phone text NOT NULL UNIQUE, country text NOT NULL,
 salt text NOT NULL, password_hash text NOT NULL, referral_code text NOT NULL UNIQUE,
 sponsor_id uuid REFERENCES op_users(id), blocked boolean NOT NULL DEFAULT false,
 banned boolean NOT NULL DEFAULT false, withdrawals_blocked boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(), CHECK (sponsor_id IS NULL OR sponsor_id <> id)
);
CREATE INDEX IF NOT EXISTS op_users_sponsor ON op_users(sponsor_id);
CREATE TABLE IF NOT EXISTS op_sessions (
 token_hash text PRIMARY KEY, user_id uuid REFERENCES op_users(id) ON DELETE CASCADE,
 admin_fingerprint text, created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL,
 CHECK ((user_id IS NOT NULL) <> (admin_fingerprint IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS op_sessions_user ON op_sessions(user_id);
CREATE TABLE IF NOT EXISTS op_ledger (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES op_users(id), kind text NOT NULL,
 label text NOT NULL, amount bigint NOT NULL CHECK(amount <> 0),
 reference text NOT NULL UNIQUE, metadata jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS op_ledger_user ON op_ledger(user_id, created_at);
CREATE TABLE IF NOT EXISTS op_deposits (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES op_users(id),
 amount bigint NOT NULL CHECK(amount BETWEEN 500 AND 500000000), reference text NOT NULL UNIQUE,
 mode text NOT NULL CHECK(mode IN ('manual','automatic')), admin_fingerprint text,
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(mode <> 'manual' OR admin_fingerprint IS NOT NULL)
);
CREATE TABLE IF NOT EXISTS op_first_deposits (
 user_id uuid PRIMARY KEY REFERENCES op_users(id), deposit_id uuid NOT NULL UNIQUE REFERENCES op_deposits(id)
);
CREATE TABLE IF NOT EXISTS op_payment_requests (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES op_users(id), client_request_id uuid NOT NULL,
 amount bigint NOT NULL CHECK(amount BETWEEN 500 AND 500000000),
 operator text NOT NULL CHECK(operator IN ('mtn_bj','moov_bj','celtiis_bj')),
 payer_phone text NOT NULL, key_fingerprint text NOT NULL,
 reference text UNIQUE, status text NOT NULL DEFAULT 'pending'
 CHECK(status IN ('pending','processing','settling','otp_required','successful','failed','unknown','review')),
 ussd text, error_code text, attempts integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now(),
 initiated_at timestamptz, checked_at timestamptz, locked_until timestamptz, credited_at timestamptz,
 UNIQUE(user_id,client_request_id),
 CHECK(credited_at IS NULL OR (reference IS NOT NULL AND status='successful'))
);
CREATE INDEX IF NOT EXISTS op_payments_owner ON op_payment_requests(user_id,created_at);
CREATE TABLE IF NOT EXISTS op_wallets (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES op_users(id),
 operator text NOT NULL CHECK(operator='TOGOCEL'), phone text NOT NULL,
 holder text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id,phone)
);
CREATE TABLE IF NOT EXISTS op_attempts (
 id bigserial PRIMARY KEY, scope text NOT NULL, subject text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS op_attempts_window ON op_attempts(scope,subject,created_at);
CREATE TABLE IF NOT EXISTS op_resources (
 id uuid PRIMARY KEY, kind text NOT NULL CHECK(kind IN ('products','channels','announcements','gifts')),
 data jsonb NOT NULL, active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS op_vip (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES op_users(id),
 product_id uuid NOT NULL REFERENCES op_resources(id), snapshot jsonb NOT NULL,
 operation_id uuid NOT NULL UNIQUE, created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL, revoked_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS op_vip_active ON op_vip(user_id,product_id) WHERE revoked_at IS NULL;
CREATE TABLE IF NOT EXISTS op_purchases (
 id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES op_users(id),
 product_id uuid NOT NULL REFERENCES op_resources(id), snapshot jsonb NOT NULL,
 amount bigint NOT NULL CHECK(amount>0), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS op_admin_operations (
 operation_id uuid PRIMARY KEY, payload_hash text NOT NULL, result jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS op_audit (
 id uuid PRIMARY KEY, admin_fingerprint text NOT NULL, action text NOT NULL,
 target text NOT NULL, detail jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
