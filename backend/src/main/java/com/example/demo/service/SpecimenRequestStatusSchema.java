package com.example.demo.service;

import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Lets specimen_requests.status hold PROPOSAL_SUBMITTED (RequestStatus). Hibernate created the column with a CHECK
 * constraint listing the enum values it knew then, and spring.jpa.hibernate.ddl-auto=update never widens it, so on
 * startup any status CHECK without PROPOSAL_SUBMITTED is replaced by one with every current value.
 * Additive and idempotent: no row is changed or removed. Same statement as
 * backend/sql/2026-12-17_request_status_proposal_submitted.sql.
 */
@Component
public class SpecimenRequestStatusSchema {

    static final String STATUS_CHECK_SQL = """
            DO $$
            DECLARE c record;
            BEGIN
                IF to_regclass('specimen_requests') IS NULL THEN
                    RETURN;
                END IF;
                FOR c IN SELECT conname FROM pg_constraint
                          WHERE conrelid = 'specimen_requests'::regclass AND contype = 'c'
                            AND pg_get_constraintdef(oid) ILIKE '%status%'
                            AND pg_get_constraintdef(oid) NOT ILIKE '%PROPOSAL_SUBMITTED%'
                LOOP
                    EXECUTE format('ALTER TABLE specimen_requests DROP CONSTRAINT %I', c.conname);
                END LOOP;
                IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_specimen_requests_status') THEN
                    ALTER TABLE specimen_requests ADD CONSTRAINT ck_specimen_requests_status
                        CHECK (status IN ('PENDING', 'PROPOSAL_SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'CANCELLED'));
                END IF;
            END $$""";

    private final JdbcTemplate jdbc;

    public SpecimenRequestStatusSchema(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @EventListener(ApplicationReadyEvent.class)
    @Order(0)
    @Transactional
    public void update() {
        jdbc.execute(STATUS_CHECK_SQL);
    }
}
