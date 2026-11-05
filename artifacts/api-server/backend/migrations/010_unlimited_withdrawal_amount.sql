-- Remove the business ceiling, preserving the minimum and all held funds.
ALTER TABLE op_withdrawals DROP CONSTRAINT IF EXISTS op_withdrawals_amount_check;
ALTER TABLE op_withdrawals
    ADD CONSTRAINT op_withdrawals_amount_check CHECK(amount >= 1500);
