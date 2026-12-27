-- Site Profile: personal details of the signed-in person, stored on their existing account row
-- (organizations for the company owner, company_users for invited members). No new tables.
-- The app runs with spring.jpa.hibernate.ddl-auto=update, so Hibernate adds these columns on startup anyway.
-- Run this in pgAdmin (portal_db -> Query Tool) if you also want the CHECK constraints. Safe to run more than once.

ALTER TABLE organizations ADD COLUMN IF NOT EXISTS job_title       VARCHAR(120);
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS profile_country VARCHAR(2);
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS business_role   VARCHAR(40);
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS time_zone       VARCHAR(64);

ALTER TABLE company_users ADD COLUMN IF NOT EXISTS phone_number    VARCHAR(20);
ALTER TABLE company_users ADD COLUMN IF NOT EXISTS job_title       VARCHAR(120);
ALTER TABLE company_users ADD COLUMN IF NOT EXISTS profile_country VARCHAR(2);
ALTER TABLE company_users ADD COLUMN IF NOT EXISTS business_role   VARCHAR(40);
ALTER TABLE company_users ADD COLUMN IF NOT EXISTS time_zone       VARCHAR(64);

ALTER TABLE organizations DROP CONSTRAINT IF EXISTS ck_organizations_business_role;
ALTER TABLE organizations ADD CONSTRAINT ck_organizations_business_role CHECK (business_role IS NULL OR business_role IN
    ('MANAGING_DIRECTOR', 'BIOBANK_REPRESENTATIVE', 'QA_REPRESENTATIVE', 'ACCOUNT_MANAGER', 'SALES', 'FINANCE'));

ALTER TABLE company_users DROP CONSTRAINT IF EXISTS ck_company_users_business_role;
ALTER TABLE company_users ADD CONSTRAINT ck_company_users_business_role CHECK (business_role IS NULL OR business_role IN
    ('MANAGING_DIRECTOR', 'BIOBANK_REPRESENTATIVE', 'QA_REPRESENTATIVE', 'ACCOUNT_MANAGER', 'SALES', 'FINANCE'));
