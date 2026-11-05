-- Lower the storage floor without rewriting any existing financial records.
ALTER TABLE op_payment_requests
    DROP CONSTRAINT IF EXISTS op_payment_requests_amount_check;
ALTER TABLE op_payment_requests
    ADD CONSTRAINT op_payment_requests_amount_check
    CHECK(amount BETWEEN 300 AND 500000000);

ALTER TABLE op_deposits
    DROP CONSTRAINT IF EXISTS op_deposits_amount_check;
ALTER TABLE op_deposits
    ADD CONSTRAINT op_deposits_amount_check
    CHECK(amount BETWEEN 300 AND 500000000);

ALTER TABLE op_manual_deposits
    DROP CONSTRAINT IF EXISTS op_manual_deposits_amount_check;
ALTER TABLE op_manual_deposits
    ADD CONSTRAINT op_manual_deposits_amount_check
    CHECK(amount BETWEEN 300 AND 500000000);
