-- Request > Collection Requirements: Data Criteria > Annotation Data on the line-item form.
--
-- Patient: the diagnosis, age and gender the patient annotations must cover (annotation requirements, not records of
-- an identifiable patient) get three new nullable columns on the request's existing collection_requirements row.
-- Specimen: its Additional Info reuses the existing data_additional_info column, so it needs no change here.
--
-- Additive only: nothing is dropped or deleted and existing rows are not changed (the new columns stay NULL for them).
-- The backend runs the same statements on startup (CollectionRequirementSchema.java), so running this by hand is
-- optional. Safe to run more than once. Run in pgAdmin (portal_db -> Query Tool).
-- Limits must match CollectionLineItemsDto.DataCriteria and src/utils/collectionLineItems.js.

ALTER TABLE collection_requirements
    ADD COLUMN IF NOT EXISTS annotation_diagnosis VARCHAR(200),
    ADD COLUMN IF NOT EXISTS annotation_patient_age INTEGER,
    ADD COLUMN IF NOT EXISTS annotation_patient_gender VARCHAR(100);

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_collection_requirements_annotation_age') THEN
        ALTER TABLE collection_requirements ADD CONSTRAINT ck_collection_requirements_annotation_age
            CHECK (annotation_patient_age IS NULL OR annotation_patient_age BETWEEN 0 AND 150);
    END IF;
END $$;
