-- Billing › Banking, part 3: MICR code and CIF / Customer ID on the existing bank_accounts table (no new table).
-- Run AFTER 2026-11-17_bank_accounts_beneficiary.sql. The app runs with spring.jpa.hibernate.ddl-auto=update, so
-- Hibernate adds these columns on startup anyway; running this first also adds the CHECK constraint.
-- Safe to run more than once.
-- The CIF / Customer ID is stored only AES-GCM encrypted (customer_id_encrypted); never add a plain-text column.

ALTER TABLE bank_accounts ADD COLUMN IF NOT EXISTS micr_code             VARCHAR(9);
ALTER TABLE bank_accounts ADD COLUMN IF NOT EXISTS customer_id_encrypted VARCHAR(255);
-- At most the last four characters, for the masked display
ALTER TABLE bank_accounts ADD COLUMN IF NOT EXISTS customer_id_last4     VARCHAR(4);

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_bank_accounts_micr_code') THEN
        ALTER TABLE bank_accounts ADD CONSTRAINT ck_bank_accounts_micr_code
            CHECK (micr_code IS NULL OR micr_code ~ '^[0-9]{9}$');
    END IF;
END $$;
