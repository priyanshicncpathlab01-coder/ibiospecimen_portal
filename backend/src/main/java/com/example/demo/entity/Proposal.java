package com.example.demo.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * A supplier proposal (Proposal tab). Belongs to one organization, which always comes from the session.
 * Every amount column is recalculated by ProposalPricing on each save; none is taken from the browser.
 * Most columns are nullable because drafts may be saved partially complete; ProposalService enforces the mandatory
 * fields when the proposal is submitted.
 */
@Entity
@Table(name = "proposals", indexes = @Index(name = "idx_proposals_org", columnList = "organization_id"))
@Getter
@Setter
@NoArgsConstructor
public class Proposal {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "organization_id", nullable = false)
    private Organization organization;

    // Optional link to one of the organization's company requests
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "request_id")
    private SpecimenRequest request;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ProposalStatus status;

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private ProposalType proposalType;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "tax_category_id")
    private TaxCategory taxCategory;

    // ---- Pricing ----
    // ISO 4217
    @Column(nullable = false, length = 3)
    private String currency;

    // Supplier transaction fee rate from server configuration at the time of the last save (never from the browser)
    @Column(nullable = false, precision = 5, scale = 2)
    private BigDecimal transactionFeePercent;

    @Column(nullable = false, precision = 5, scale = 2)
    private BigDecimal discountPercent;

    @Column(nullable = false, precision = 15, scale = 2)
    private BigDecimal shippingCost;

    @Column(nullable = false)
    private boolean freeShipping;

    @Column(nullable = false, precision = 15, scale = 2)
    private BigDecimal taxAmount;

    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal netSubtotal;

    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal totalAmount;

    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal transactionFeeAmount;

    @OneToMany(mappedBy = "proposal", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position ASC")
    private List<ProposalLineItem> lineItems = new ArrayList<>();

    // ---- Description ----
    @Column(columnDefinition = "TEXT")
    private String message;

    // ---- Addresses ----
    // Which of the organization's shipping addresses was chosen (see ProposalService.shippingAddresses)
    @Column(length = 40)
    private String shippingAddressKey;

    @Embedded
    @AttributeOverrides({
            @AttributeOverride(name = "name", column = @Column(name = "shipping_company_name", length = 200)),
            @AttributeOverride(name = "street", column = @Column(name = "shipping_street", length = 500)),
            @AttributeOverride(name = "city", column = @Column(name = "shipping_city", length = 100)),
            @AttributeOverride(name = "state", column = @Column(name = "shipping_state", length = 100)),
            @AttributeOverride(name = "postalCode", column = @Column(name = "shipping_postal_code", length = 20)),
            @AttributeOverride(name = "country", column = @Column(name = "shipping_country", length = 2)),
    })
    private AddressSnapshot shippingAddress;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "legal_entity_id")
    private LegalEntity legalEntity;

    @Embedded
    @AttributeOverrides({
            @AttributeOverride(name = "name", column = @Column(name = "billing_entity_name", length = 200)),
            @AttributeOverride(name = "street", column = @Column(name = "billing_street", length = 500)),
            @AttributeOverride(name = "city", column = @Column(name = "billing_city", length = 100)),
            @AttributeOverride(name = "state", column = @Column(name = "billing_state", length = 100)),
            @AttributeOverride(name = "postalCode", column = @Column(name = "billing_postal_code", length = 20)),
            @AttributeOverride(name = "country", column = @Column(name = "billing_country", length = 2)),
    })
    private AddressSnapshot billingAddress;

    // "This SOW involves a shipment to the client"
    private Boolean shipsToClient;

    // ---- Turnaround & expiry ----
    private Integer turnaroundMin;

    private Integer turnaroundMax;

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private TurnaroundUnit turnaroundUnit;

    @Column(nullable = false)
    private boolean noExpiration;

    // Null when noExpiration
    private LocalDate expirationDate;

    // ---- Human Biological Samples Questionnaire (codes in ProposalOptions) ----
    @ElementCollection
    @CollectionTable(name = "proposal_questionnaire_choices", joinColumns = @JoinColumn(name = "proposal_id"))
    private Set<QuestionnaireChoice> questionnaireChoices = new HashSet<>();

    @Column(name = "q_icf_provision", length = 40)
    private String icfProvision;

    @Column(name = "q_usage_restricted", length = 10)
    private String usageRestricted;

    @Column(name = "q_restrictions_of_use", columnDefinition = "TEXT")
    private String restrictionsOfUse;

    @Column(name = "q_ethical_approval_other", length = 500)
    private String ethicalApprovalOther;

    @Column(name = "q_collection_countries_other", length = 500)
    private String collectionCountriesOther;

    @Column(name = "q_post_mortem", length = 20)
    private String postMortem;

    @Column(name = "q_health_state", length = 20)
    private String healthState;

    @Column(name = "q_vulnerable_population", length = 20)
    private String vulnerablePopulation;

    @Column(name = "q_pathogen_testing", length = 20)
    private String pathogenTesting;

    @Column(name = "q_anonymization", length = 20)
    private String anonymization;

    @Column(name = "q_anonymization_other", columnDefinition = "TEXT")
    private String anonymizationOther;

    // ---- Audit ----
    @Column(nullable = false, length = 254)
    private String createdByEmail;

    @Column(nullable = false, length = 254)
    private String updatedByEmail;

    @Column(length = 254)
    private String submittedByEmail;

    private LocalDateTime submittedAt;

    @Version
    @Column(nullable = false)
    private Long version;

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
