package com.example.demo.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "organizations")
@Getter
@Setter
@NoArgsConstructor
public class Organization {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // ---- Step 1: Account ----
    @Column(nullable = false, length = 80)
    private String firstName;

    @Column(nullable = false, length = 80)
    private String lastName;

    @Column(nullable = false, unique = true, length = 254)
    private String email;

    // BCrypt hash, never the plain password
    @Column(nullable = false)
    private String password;

    @Column(nullable = false, length = 20)
    private String phoneNumber;

    @Column(nullable = false)
    private boolean acceptedTerms;

    // ---- Step 2: Organization ----
    @Column(nullable = false, length = 80)
    private String organizationName;

    @Column(nullable = false, length = 40)
    private String organizationType;

    @Column(length = 120)
    private String organizationTypeOther;

    private String website;

    @Column(nullable = false, length = 2)
    private String country;

    @Column(nullable = false, length = 80)
    private String stateProvince;

    @Column(nullable = false, length = 80)
    private String city;

    @Column(length = 64)
    private String registrationNumber;

    // ---- Step 3: Purpose (comma-separated, e.g. "PURCHASE_SPECIMENS,FIND_RESEARCH_PARTNERS") ----
    @Column(nullable = false, length = 500)
    private String purposes;

    // ---- Site Profile (personal details of the account holder; null until first saved) ----
    @Column(length = 120)
    private String jobTitle;

    // ISO 3166-1 alpha-2 code of the person's own country (the "country" column above is the organization's)
    @Column(length = 2)
    private String profileCountry;

    // Business role only (e.g. Sales); it grants no permissions
    @Enumerated(EnumType.STRING)
    @Column(length = 40)
    private BusinessRole businessRole;

    // IANA time zone id, e.g. "Asia/Kolkata"
    @Column(length = 64)
    private String timeZone;

    @Column(nullable = false, length = 20)
    private String status;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void onCreate() {
        this.createdAt = LocalDateTime.now();
        if (this.status == null) {
            this.status = "PENDING";
        }
    }
}
