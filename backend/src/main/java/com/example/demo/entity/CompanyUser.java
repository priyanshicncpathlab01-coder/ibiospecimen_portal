package com.example.demo.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * A team member who joined a company by accepting an invitation (Billing › Manage Users). Signs in with their own
 * email and password and works on behalf of their organization. The person who registered the organization is not a
 * row here: they are the organization account itself and always act as its Company Admin (the owner).
 *
 * Emails are unique across company_users and organizations (checked in the services), because the email is what
 * identifies the account at sign-in.
 */
@Entity
@Table(
        name = "company_users",
        indexes = @Index(name = "idx_company_users_org", columnList = "organization_id"),
        uniqueConstraints = @UniqueConstraint(name = "uk_company_users_email", columnNames = "email"))
@Getter
@Setter
@NoArgsConstructor
public class CompanyUser {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "organization_id", nullable = false)
    private Organization organization;

    @Column(nullable = false, length = 120)
    private String fullName;

    // Lower-cased
    @Column(nullable = false, length = 254)
    private String email;

    // BCrypt hash, never the plain password
    @Column(nullable = false)
    private String password;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private CompanyRole role;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private CompanyUserStatus status;

    // ---- Site Profile (personal details; null until first saved) ----
    // E.164, e.g. +919876543210
    @Column(length = 20)
    private String phoneNumber;

    @Column(length = 120)
    private String jobTitle;

    // ISO 3166-1 alpha-2 code
    @Column(length = 2)
    private String profileCountry;

    // Business role only (e.g. Sales); permissions come from `role` above, which the profile cannot change
    @Enumerated(EnumType.STRING)
    @Column(length = 40)
    private BusinessRole businessRole;

    // IANA time zone id, e.g. "Asia/Kolkata"
    @Column(length = 64)
    private String timeZone;

    // When the invitation was accepted
    @Column(nullable = false)
    private LocalDateTime joinedAt;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    public void onCreate() {
        this.createdAt = LocalDateTime.now();
        this.updatedAt = this.createdAt;
        if (this.joinedAt == null) {
            this.joinedAt = this.createdAt;
        }
    }

    @PreUpdate
    public void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }
}
