-- A customer may declare a manual transfer without typing a provider receipt.
-- Preserve every existing reference and the UNIQUE constraint (multiple NULLs allowed).
-- No ledger, balance, or historical payment is modified.
ALTER TABLE op_manual_deposits ALTER COLUMN receipt_reference DROP NOT NULL;
