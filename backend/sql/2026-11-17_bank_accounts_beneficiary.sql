-- Billing › Banking, part 2: beneficiary details, structured branch address, Account Number / IBAN, duplicate guard.
-- Run AFTER 2026-11-17_bank_accounts.sql. The app runs with spring.jpa.hibernate.ddl-auto=update, so Hibernate adds
-- these columns on startup anyway; running this first also adds the CHECK constraints. Safe to run more than once.
--
-- Column reuse (no data is moved or lost):
--   account_holder_name → beneficiary full name
--   bank_address        → bank branch street address
--   country             → bank branch country
-- New columns are nullable so they can be added to a table that already has rows; the API requires them on every save.

ALTER TABLE bank_accounts ADD COLUMN IF NOT EXISTS beneficiary_street      VARCHAR(200);
ALTER TABLE bank_accounts ADD COLUMN IF NOT EXISTS beneficiary_city        VARCHAR(100);
ALTER TABLE bank_accounts ADD COLUMN IF NOT EXISTS beneficiary_state       VARCHAR(100);
ALTER TABLE bank_accounts ADD COLUMN IF NOT EXISTS beneficiary_postal_code VARCHAR(20);
ALTER TABLE bank_accounts ADD COLUMN IF NOT EXISTS beneficiary_country     VARCHAR(2);

ALTER TABLE bank_accounts ADD COLUMN IF NOT EXISTS branch_city        VARCHAR(100);
ALTER TABLE bank_accounts ADD COLUMN IF NOT EXISTS branch_state       VARCHAR(100);
ALTER TABLE bank_accounts ADD COLUMN IF NOT EXISTS branch_postal_code VARCHAR(20);

ALTER TABLE bank_accounts ADD COLUMN IF NOT EXISTS account_number_type VARCHAR(20);
-- HMAC-SHA256 hex of the normalized number; filled by the app (it needs the encryption key)
ALTER TABLE bank_accounts ADD COLUMN IF NOT EXISTS account_number_hash VARCHAR(64);

-- Rows saved before IBAN support held plain account numbers
UPDATE bank_accounts SET account_number_type = 'ACCOUNT_NUMBER' WHERE account_number_type IS NULL;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_bank_accounts_number_type') THEN
        ALTER TABLE bank_accounts ADD CONSTRAINT ck_bank_accounts_number_type
            CHECK (account_number_type IS NULL OR account_number_type IN ('ACCOUNT_NUMBER', 'IBAN'));
    END IF;
    -- One company can't save the same account twice (also stops double-submitted forms).
    -- NULL hashes (rows from before hashing) don't collide in PostgreSQL.
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uk_bank_accounts_org_number_hash') THEN
        ALTER TABLE bank_accounts ADD CONSTRAINT uk_bank_accounts_org_number_hash
            UNIQUE (organization_id, account_number_hash);
    END IF;
END $$;
