-- Request page › Create Proposal: a request moves from PENDING to PROPOSAL_SUBMITTED when a proposal against it is
-- submitted. Hibernate created specimen_requests.status with a CHECK constraint that lists only the older values, so
-- that constraint is replaced by one that also allows PROPOSAL_SUBMITTED.
--
-- Proposals themselves need no new table: proposals.request_id already links each proposal to its request (one
-- request, many proposals), and proposals already store pricing, status and submitted_at.
--
-- Additive only: nothing is deleted and no existing row is changed. The backend runs the same statement on startup
-- (SpecimenRequestStatusSchema.java), so running this by hand is optional. Safe to run more than once.
-- Run in pgAdmin (portal_db -> Query Tool). Values must match RequestStatus.java and src/utils/constants.js.

DO $$
DECLARE c record;
BEGIN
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
END $$;
