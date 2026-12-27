package com.example.demo.service;

import com.example.demo.exception.InvalidFieldException;
import com.example.demo.exception.RequestIdUnavailableException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Three-digit Request IDs (100–999) for new specimen requests, handed out from the request_ids pool table.
 *
 * Duplicates are impossible by construction:
 *  - every code is one row whose primary key is the code, so it exists once;
 *  - reserving is one UPDATE whose sub-select locks the chosen row with FOR UPDATE SKIP LOCKED, so two concurrent
 *    callers can never pick the same row (the second skips it, or re-checks it and finds it taken);
 *  - claiming on save is one UPDATE that only matches a row still RESERVED for the same company and user;
 *  - specimen_requests.request_code carries a UNIQUE constraint as the final guard.
 *
 * Abandoned reservations (a form never saved) expire after app.requests.request-id-ttl-hours and are then handed out
 * again. A user holds at most MAX_ACTIVE_PER_USER unexpired reservations; older ones go back to the pool, so one
 * account can't drain the 900 codes. Uses PostgreSQL SQL (generate_series, SKIP LOCKED), like the rest of the app's
 * database setup.
 */
@Service
public class RequestIdService {

    public static final int MIN_CODE = 100;
    public static final int MAX_CODE = 999;
    static final int MAX_ACTIVE_PER_USER = 5;
    private static final int MAX_ATTEMPTS = 5;

    static final String EXHAUSTED_MESSAGE = "All three-digit Request IDs (100–999) are already in use or reserved, "
            + "so a new one can't be generated right now. Please contact support.";
    static final String RESERVATION_LOST_MESSAGE =
            "This Request ID is no longer reserved for you. Generate a new Request ID and save again.";

    // Seeds every code once; safe on every startup. Also re-marks codes already used by a request, in case the pool
    // table was recreated, and makes sure the UNIQUE constraint on request_code exists.
    private static final String SEED_SQL = """
            INSERT INTO request_ids (code, status)
            SELECT g, 'AVAILABLE' FROM generate_series(%d, %d) AS g
            ON CONFLICT (code) DO NOTHING""".formatted(MIN_CODE, MAX_CODE);
    private static final String SYNC_USED_SQL = """
            UPDATE request_ids r
               SET status = 'USED', specimen_request_id = s.id, organization_id = s.organization_id, expires_at = NULL
              FROM specimen_requests s
             WHERE s.request_code = r.code AND r.status <> 'USED'""";
    private static final String UNIQUE_INDEX_SQL = "CREATE UNIQUE INDEX IF NOT EXISTS uk_specimen_requests_request_code "
            + "ON specimen_requests (request_code)";

    private static final String RANGE_CHECK_SQL = """
            DO $$
            BEGIN
                IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_specimen_requests_request_code') THEN
                    ALTER TABLE specimen_requests ADD CONSTRAINT ck_specimen_requests_request_code
                        CHECK (request_code IS NULL OR request_code BETWEEN %d AND %d);
                END IF;
            END $$""".formatted(MIN_CODE, MAX_CODE);

    private static final String RELEASE_SURPLUS_SQL = """
            UPDATE request_ids
               SET status = 'AVAILABLE', organization_id = NULL, reserved_by_email = NULL,
                   reserved_at = NULL, expires_at = NULL
             WHERE code IN (SELECT code FROM request_ids
                             WHERE status = 'RESERVED' AND organization_id = ? AND reserved_by_email = ?
                               AND expires_at > ?
                             ORDER BY reserved_at DESC, code
                            OFFSET ?
                               FOR UPDATE SKIP LOCKED)""";

    // A random free code: never reserved, or reserved and expired. Locked rows (being reserved or claimed right now
    // by someone else) are skipped.
    private static final String RESERVE_SQL = """
            UPDATE request_ids
               SET status = 'RESERVED', organization_id = ?, reserved_by_email = ?,
                   reserved_at = ?, expires_at = ?, specimen_request_id = NULL
             WHERE code = (SELECT code FROM request_ids
                            WHERE status = 'AVAILABLE' OR (status = 'RESERVED' AND expires_at <= ?)
                            ORDER BY random()
                            LIMIT 1
                              FOR UPDATE SKIP LOCKED)
            RETURNING code""";

    private static final String ANY_FREE_SQL = """
            SELECT EXISTS (SELECT 1 FROM request_ids
                            WHERE status = 'AVAILABLE' OR (status = 'RESERVED' AND expires_at <= ?))""";

    private static final String CLAIM_SQL = """
            UPDATE request_ids
               SET status = 'USED', specimen_request_id = ?, expires_at = NULL
             WHERE code = ? AND status = 'RESERVED' AND organization_id = ? AND reserved_by_email = ?""";

    private final JdbcTemplate jdbc;
    private final Duration reservationTtl;

    public RequestIdService(JdbcTemplate jdbc,
                            @Value("${app.requests.request-id-ttl-hours:24}") long reservationTtlHours) {
        this.jdbc = jdbc;
        this.reservationTtl = Duration.ofHours(reservationTtlHours);
    }

    /** A code reserved for one user of one company until expiresAt. */
    public record Reservation(int requestCode, LocalDateTime expiresAt) {
    }

    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void seedPool() {
        jdbc.update(SEED_SQL);
        jdbc.update(SYNC_USED_SQL);
        jdbc.execute(UNIQUE_INDEX_SQL);
        jdbc.execute(RANGE_CHECK_SQL);
    }

    /**
     * Reserves a random free code for this user and company. Throws RequestIdUnavailableException when every code is
     * used or reserved. Runs in its own transaction so the reservation is committed before the response is sent.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public Reservation reserve(Long organizationId, String email) {
        LocalDateTime now = LocalDateTime.now();
        // Keep the newest (limit - 1) so that, with the one reserved below, the user holds at most the limit
        jdbc.update(RELEASE_SURPLUS_SQL, organizationId, email, ts(now), MAX_ACTIVE_PER_USER - 1);

        for (int attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
            now = LocalDateTime.now();
            LocalDateTime expiresAt = now.plus(reservationTtl);
            List<Integer> codes = jdbc.queryForList(RESERVE_SQL, Integer.class,
                    organizationId, email, ts(now), ts(expiresAt), ts(now));
            if (!codes.isEmpty()) {
                return new Reservation(codes.getFirst(), expiresAt);
            }
            // Nothing reserved: either the pool is exhausted, or the picked row was taken between pick and lock
            if (!Boolean.TRUE.equals(jdbc.queryForObject(ANY_FREE_SQL, Boolean.class, ts(now)))) {
                throw new RequestIdUnavailableException(EXHAUSTED_MESSAGE);
            }
        }
        throw new RequestIdUnavailableException(
                "We couldn't reserve a Request ID because many are being generated at once. Please try again.");
    }

    /**
     * Marks the code as used by the given (just inserted) request. Must run inside the caller's transaction, so a
     * failure here also rolls the request back. Throws InvalidFieldException("requestCode") when the code isn't
     * reserved for this user and company (never reserved, released, taken over after expiry, or already used).
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public void claim(int requestCode, Long organizationId, String email, Long specimenRequestId) {
        int updated = jdbc.update(CLAIM_SQL, specimenRequestId, requestCode, organizationId, email);
        if (updated != 1) {
            throw new InvalidFieldException("requestCode", RESERVATION_LOST_MESSAGE);
        }
    }

    /** Range check done before anything touches the database. */
    public static void checkFormat(Integer requestCode) {
        if (requestCode == null) {
            throw new InvalidFieldException("requestCode", "Generate a Request ID before saving");
        }
        if (requestCode < MIN_CODE || requestCode > MAX_CODE) {
            throw new InvalidFieldException("requestCode", "Request ID must be a three-digit number (100–999)");
        }
    }

    private static Timestamp ts(LocalDateTime value) {
        return Timestamp.valueOf(value);
    }
}
