package com.example.demo.service;

import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Brings an existing collection_requirements table in line with the line-item form, which stores its Patient
 * Criteria there (see CollectionRequirement). spring.jpa.hibernate.ddl-auto=update only adds columns, so on startup:
 *  - the specimen/shipping columns stop being NOT NULL (rows of the earlier six-section form still have them filled);
 *  - the sex CHECK constraint also allows UNKNOWN;
 *  - the Data Criteria › Annotation Data columns exist, with the age limited to 0–150.
 * Additive and idempotent: no data is changed or removed. Same statements as
 * backend/sql/2026-12-14_patient_criteria_line_item_form.sql and backend/sql/2026-12-15_data_criteria.sql.
 */
@Component
public class CollectionRequirementSchema {

    static final String RELAX_NOT_NULL_SQL = """
            ALTER TABLE collection_requirements
                ALTER COLUMN ex_us_acceptable DROP NOT NULL,
                ALTER COLUMN primary_tissue_site_required DROP NOT NULL,
                ALTER COLUMN tumor_type DROP NOT NULL,
                ALTER COLUMN normal_adjacent_required DROP NOT NULL,
                ALTER COLUMN metastatic_site_required DROP NOT NULL,
                ALTER COLUMN delivery_destination DROP NOT NULL""";

    static final String SEX_CHECK_SQL = """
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
            END $$""";

    static final String DATA_CRITERIA_SQL = """
            ALTER TABLE collection_requirements
                ADD COLUMN IF NOT EXISTS annotation_diagnosis VARCHAR(200),
                ADD COLUMN IF NOT EXISTS annotation_patient_age INTEGER,
                ADD COLUMN IF NOT EXISTS annotation_patient_gender VARCHAR(100)""";

    static final String DATA_CRITERIA_AGE_CHECK_SQL = """
            DO $$
            BEGIN
                IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_collection_requirements_annotation_age') THEN
                    ALTER TABLE collection_requirements ADD CONSTRAINT ck_collection_requirements_annotation_age
                        CHECK (annotation_patient_age IS NULL OR annotation_patient_age BETWEEN 0 AND 150);
                END IF;
            END $$""";

    private final JdbcTemplate jdbc;

    public CollectionRequirementSchema(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @EventListener(ApplicationReadyEvent.class)
    @Order(0)
    @Transactional
    public void update() {
        jdbc.execute(RELAX_NOT_NULL_SQL);
        jdbc.execute(SEX_CHECK_SQL);
        jdbc.execute(DATA_CRITERIA_SQL);
        jdbc.execute(DATA_CRITERIA_AGE_CHECK_SQL);
    }
}
