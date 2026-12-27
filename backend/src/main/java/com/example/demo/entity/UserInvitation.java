package com.example.demo.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * An email invitation to join a company. Only the SHA-256 hash of the invitation token is stored; the token itself
 * exists only in the email that was sent. Accepting sets status ACCEPTED, which makes the token single-use.
 * Resending replaces the hash (older links stop working) and starts a new 72-hour window.
 */
@Entity
@Table(
        name = "user_invitations",
        indexes = @Index(name = "idx_user_invitations_org_email", columnList = "organization_id, email"),
        uniqueConstraints = @UniqueConstraint(name = "uk_user_invitations_token_hash", columnNames = "token_hash"))
@Getter
@Setter
@NoArgsConstructor
public class UserInvitation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "organization_id", nullable = false)
    private Organization organization;

    // Lower-cased
    @Column(nullable = false, length = 254)
    private String email;

    // Optional when inviting; the invitee confirms or enters it when accepting
    @Column(length = 120)
    private String fullName;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private CompanyRole role;

    @Column(length = 1000)
    private String personalMessage;

    // Hex SHA-256 of the token in the emailed link; never the token itself
    @Column(name = "token_hash", nullable = false, length = 64)
    private String tokenHash;

    // PENDING or ACCEPTED (EXPIRED is derived, see effectiveStatus)
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private InvitationStatus status;

    @Column(nullable = false)
    private LocalDateTime expiresAt;

    // Email of the account that sent (or last re-sent) the invitation
    @Column(nullable = false, length = 254)
    private String invitedByEmail;

    @Column(nullable = false)
    private LocalDateTime lastSentAt;

    @Column(nullable = false)
    private int sendCount;

    private LocalDateTime acceptedAt;

    // The account created when the invitation was accepted
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "company_user_id")
    private CompanyUser companyUser;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void onCreate() {
        this.createdAt = LocalDateTime.now();
    }

    /** PENDING past its expiry reads as EXPIRED. */
    public InvitationStatus effectiveStatus(LocalDateTime now) {
        return status == InvitationStatus.PENDING && !expiresAt.isAfter(now) ? InvitationStatus.EXPIRED : status;
    }
}
