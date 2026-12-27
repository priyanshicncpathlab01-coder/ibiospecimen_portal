package com.example.demo.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** A specimen request submitted by an organization. Shown on the "All Company Requests" page. */
@Entity
@Table(
        name = "specimen_requests",
        indexes = @Index(name = "idx_specimen_requests_org", columnList = "organization_id"),
        uniqueConstraints = @UniqueConstraint(name = "uk_specimen_requests_request_code", columnNames = "request_code"))
@Getter
@Setter
@NoArgsConstructor
public class SpecimenRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Three-digit Request ID (100–999) shown to users, reserved through RequestIdService. Null for requests created
    // before Request IDs existed, which keep showing their REQ-#### number. Never changes once set.
    @Column(name = "request_code", updatable = false)
    private Integer requestCode;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "organization_id", nullable = false)
    private Organization organization;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private SpecimenType specimenType;

    // Filled only when specimenType is OTHER
    @Column(length = 120)
    private String specimenTypeOther;

    // Null for requests saved through Collection Requirements line items, whose quantities come from supplier proposals
    private Integer quantity;

    // Price per sample in USD the company expects to pay; optional
    @Column(precision = 12, scale = 2)
    private BigDecimal unitPrice;

    @Column(length = 1000)
    private String notes;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private RequestStatus status;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    public void onCreate() {
        this.createdAt = LocalDateTime.now();
        this.updatedAt = this.createdAt;
    }

    @PreUpdate
    public void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }
}
