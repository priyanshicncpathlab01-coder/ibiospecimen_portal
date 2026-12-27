package com.example.demo.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import java.time.LocalDateTime;

/**
 * One row per three-digit Request ID (100–999), seeded by RequestIdService on startup. The code itself is the primary
 * key, so a code can exist only once; reserving and claiming are single atomic UPDATE statements in RequestIdService
 * (row locks + SKIP LOCKED), never read-then-write in Java. Mapped here so ddl-auto creates the table; see also
 * backend/sql/2026-12-08_request_ids.sql.
 */
@Entity
@Table(name = "request_ids",
        indexes = @Index(name = "idx_request_ids_status", columnList = "status"),
        check = @CheckConstraint(name = "ck_request_ids_code", constraint = "code BETWEEN 100 AND 999"))
@Getter
@Setter
@NoArgsConstructor
public class RequestIdReservation {

    @Id
    @Column(nullable = false)
    private Integer code;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private RequestIdStatus status;

    // Company and user the code is reserved for (null while AVAILABLE)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "organization_id")
    private Organization organization;

    @Column(length = 254)
    private String reservedByEmail;

    private LocalDateTime reservedAt;

    private LocalDateTime expiresAt;

    // The saved request that uses the code (USED only)
    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "specimen_request_id", unique = true)
    private SpecimenRequest specimenRequest;
}
