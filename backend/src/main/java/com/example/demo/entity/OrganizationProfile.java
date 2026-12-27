package com.example.demo.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Set;

/**
 * Company details from the signup "Company details & contacts" step. One row per organization.
 * Contacts live in organization_contacts (see OrganizationContact).
 */
@Entity
@Table(name = "organization_profiles")
@Getter
@Setter
@NoArgsConstructor
public class OrganizationProfile {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "organization_id", nullable = false, unique = true)
    private Organization organization;

    // Street and postal code
    @Column(nullable = false, length = 500)
    private String address;

    @Column(length = 32)
    private String vatId;

    @Column(nullable = false)
    private Integer yearOfFoundation;

    @Column(length = 120)
    private String placeOfRegistration;

    @Column(length = 1000)
    private String otherLocations;

    @Column(nullable = false)
    private Integer employeeCount;

    // Join table rather than text[]: plain JPA maps it with no Hibernate-specific array types,
    // and each value stays a checked enum string that can be indexed and queried with a simple join.
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(
            name = "organization_profile_company_types",
            joinColumns = @JoinColumn(name = "profile_id"))
    @Enumerated(EnumType.STRING)
    @Column(name = "company_type", nullable = false, length = 32)
    private Set<CompanyType> companyTypes = new HashSet<>();

    // Filled only when companyTypes contains OTHER
    @Column(length = 120)
    private String companyTypeOther;

    @Column(nullable = false, length = 1000)
    private String productsServices;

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
