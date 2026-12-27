-- Request > Collection Requirements: unique three-digit Request IDs (100-999).
-- The app runs with spring.jpa.hibernate.ddl-auto=update, and RequestIdService seeds the pool and creates the unique
-- index on startup, so running this is optional. Run it in pgAdmin (portal_db -> Query Tool) to apply the same
-- schema by hand. Safe to run more than once. Existing requests and their primary keys are not changed: older
-- requests keep request_code NULL and go on showing their REQ-#### number.

-- 1. The visible Request ID of a specimen request; UNIQUE so no two requests can ever share one
ALTER TABLE specimen_requests ADD COLUMN IF NOT EXISTS request_code INTEGER;
CREATE UNIQUE INDEX IF NOT EXISTS uk_specimen_requests_request_code ON specimen_requests (request_code);
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_specimen_requests_request_code') THEN
        ALTER TABLE specimen_requests ADD CONSTRAINT ck_specimen_requests_request_code
            CHECK (request_code IS NULL OR request_code BETWEEN 100 AND 999);
    END IF;
END $$;

-- 2. The pool: one row per code. Reservations are atomic UPDATEs on these rows (see RequestIdService).
CREATE TABLE IF NOT EXISTS request_ids (
    code                INTEGER      NOT NULL PRIMARY KEY,
    status              VARCHAR(10)  NOT NULL CHECK (status IN ('AVAILABLE', 'RESERVED', 'USED')),
    organization_id     BIGINT       REFERENCES organizations (id),
    reserved_by_email   VARCHAR(254),
    reserved_at         TIMESTAMP(6),
    expires_at          TIMESTAMP(6),
    specimen_request_id BIGINT       UNIQUE REFERENCES specimen_requests (id),
    CONSTRAINT ck_request_ids_code CHECK (code BETWEEN 100 AND 999)
);
CREATE INDEX IF NOT EXISTS idx_request_ids_status ON request_ids (status);

INSERT INTO request_ids (code, status)
SELECT g, 'AVAILABLE' FROM generate_series(100, 999) AS g
ON CONFLICT (code) DO NOTHING;
