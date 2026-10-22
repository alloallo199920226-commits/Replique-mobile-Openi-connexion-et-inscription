-- Allow the new minimum without rewriting existing requests, fees or balances.
ALTER TABLE op_withdrawals DROP CONSTRAINT IF EXISTS op_withdrawals_amount_check;
ALTER TABLE op_withdrawals
    ADD CONSTRAINT op_withdrawals_amount_check CHECK(amount BETWEEN 1500 AND 500000000);
