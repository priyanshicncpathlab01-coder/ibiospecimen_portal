package com.example.demo.dto;

import com.example.demo.entity.ProposalType;
import com.example.demo.entity.TurnaroundUnit;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * Body of POST /api/proposals, PUT /api/proposals/{id} and POST /api/proposals/{id}/submit.
 * Everything may be empty in a draft; ProposalService checks the mandatory fields on submit and checks formats and
 * limits on every save. Organization, status, transaction fee and every calculated amount are never taken from here.
 */
@Getter
@Setter
public class ProposalRequest {

    private Long requestId;

    private ProposalType proposalType;

    private Long taxCategoryId;

    // ISO 4217; defaults to USD when empty
    private String currency;

    @Valid
    @Size(max = 100, message = "A proposal can have up to 100 line items")
    private List<LineItem> lineItems = new ArrayList<>();

    private BigDecimal shippingCost;

    private boolean freeShipping;

    private BigDecimal taxAmount;

    private BigDecimal discountPercent;

    // Optional: the Total Proposal Amount the form calculated. When sent, it must equal the server's calculation.
    private BigDecimal totalAmount;

    @Size(max = 20000, message = "Keep the message under 20,000 characters")
    private String message;

    private String shippingAddressKey;

    private Long legalEntityId;

    private Boolean shipsToClient;

    private Integer turnaroundMin;

    private Integer turnaroundMax;

    private TurnaroundUnit turnaroundUnit;

    private boolean noExpiration;

    private LocalDate expirationDate;

    @Valid
    private Questionnaire questionnaire = new Questionnaire();

    @Getter
    @Setter
    public static class LineItem {

        @Size(max = 200, message = "Keep the title under 200 characters")
        private String title;

        @Size(max = 5000, message = "Keep the description under 5,000 characters")
        private String description;

        private BigDecimal quantity;

        private BigDecimal basePrice;

        // Line number (1, 2, 3…) of the request line this line quotes (Request page › Create Proposal); null otherwise.
        // When set, product type and description come from that request line and quantity must be a whole number.
        private Integer requestLineItem;

        // Optional: the line total the form calculated. When sent, it must equal the server's calculation.
        private BigDecimal lineTotal;
    }

    /** Human Biological Samples Questionnaire. Codes are listed in ProposalOptions. */
    @Getter
    @Setter
    public static class Questionnaire {

        private List<String> consentStatuses = new ArrayList<>();

        private String icfProvision;

        private String usageRestricted;

        @Size(max = 5000, message = "Keep this under 5,000 characters")
        private String restrictionsOfUse;

        private List<String> ethicalApprovals = new ArrayList<>();

        @Size(max = 500, message = "Keep this under 500 characters")
        private String ethicalApprovalOther;

        private List<String> collectionCountries = new ArrayList<>();

        @Size(max = 500, message = "Keep this under 500 characters")
        private String collectionCountriesOther;

        private List<String> donorAgeCategories = new ArrayList<>();

        private String postMortem;

        private String healthState;

        private String vulnerablePopulation;

        private String pathogenTesting;

        private String anonymization;

        @Size(max = 5000, message = "Keep this under 5,000 characters")
        private String anonymizationOther;
    }
}
