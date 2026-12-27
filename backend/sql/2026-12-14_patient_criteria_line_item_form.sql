-- Request > Collection Requirements: Patient Criteria above the line items.
--
-- The line-item form stores its Patient Criteria in the existing collection_requirements table (one row per request,
-- the same patient columns as the earlier six-section form), so no new table is added. Rows saved by the line-item
-- form leave the specimen, shipping, instruction and terms columns empty, and the Sex list gains "Unknown".
--
-- Additive only: nothing is dropped or deleted and existing rows are not changed. The backend runs the same
-- statements on startup (CollectionRequirementSchema.java), so running this by hand is optional. Safe to run more
-- than once. Run in pgAdmin (portal_db -> Query Tool).

ALTER TABLE collection_requirements
    ALTER COLUMN ex_us_acceptable DROP NOT NULL,
    ALTER COLUMN primary_tissue_site_required DROP NOT NULL,
    ALTER COLUMN tumor_type DROP NOT NULL,
    ALTER COLUMN normal_adjacent_required DROP NOT NULL,
    ALTER COLUMN metastatic_site_required DROP NOT NULL,
    ALTER COLUMN delivery_destination DROP NOT NULL;

-- Sex: replace the old check (ALL, MALE, FEMALE, OTHER) with one that also allows UNKNOWN
DO $$
DECLARE c record;
BEGIN
    FOR c IN SELECT conname FROM pg_constraint
              WHERE conrelid = 'collection_requirements'::regclass AND contype = 'c'
                AND pg_get_constraintdef(oid) ILIKE '%sex%'
                AND pg_get_constraintdef(oid) NOT ILIKE '%UNKNOWN%'
    LOOP
        EXECUTE format('ALTER TABLE collection_requirements DROP CONSTRAINT %I', c.conname);
    END LOOP;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_collection_requirements_sex') THEN
        ALTER TABLE collection_requirements ADD CONSTRAINT ck_collection_requirements_sex
            CHECK (sex IN ('ALL', 'MALE', 'FEMALE', 'OTHER', 'UNKNOWN'));
    END IF;
END $$;
