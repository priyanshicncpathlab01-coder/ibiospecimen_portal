package com.example.demo.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;
import com.example.demo.entity.RequirementTimeUnit;
import com.example.demo.entity.YesNoChoice;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Body of POST /api/requests/collection-requirements (Request › Collection Requirements) and the shape it returns.
 *
 * Input: requestCode (a Request ID reserved via POST /api/requests/request-ids), patient (Patient Criteria, including
 * additionalInfo), specimen (Specimen Criteria), data (Data Criteria › Annotation Data, optional) and 1–100 line items
 * (product type and description). lineItem is optional on input: when sent it must match the row's position.
 * Quantity, unit price and totals are not part of a request: suppliers quote them in proposals (ProposalService).
 * Output: everything, with requestId and createdAt filled in.
 */
@Getter
@Setter
public class CollectionLineItemsDto {

    public static final int MAX_LINE_ITEMS = 100;
    public static final int PRODUCT_TYPE_MAX = 200;
    public static final int DESCRIPTION_MAX = 5000;
    public static final String MAX_QUANTITY = "1000000";
    public static final String MAX_UNIT_PRICE = "10000000.00";

    // Server-filled
    private Long requestId;
    private LocalDateTime createdAt;
    private String createdByEmail;

    // Three-digit Request ID (100–999)
    private Integer requestCode;

    // Patient Criteria: same fields and rules as the earlier form's patient section, stored in collection_requirements
    @Valid
    @NotNull(message = "Patient criteria are required")
    private CollectionRequirementsDto.Patient patient;

    // Specimen Criteria, stored in the same collection_requirements row as the patient criteria. Null in responses
    // for requests saved before this section existed.
    @Valid
    @NotNull(message = "Specimen criteria are required")
    private SpecimenCriteria specimen;

    // Data Criteria › Annotation Data, stored in the same collection_requirements row. Every field is optional; null in
    // responses for requests saved before this section existed.
    @Valid
    private DataCriteria data;

    @NotNull(message = "Add at least one line item")
    @Size(min = 1, max = MAX_LINE_ITEMS, message = "Add between 1 and 100 line items")
    private List<@Valid @NotNull LineItem> lineItems = new ArrayList<>();

    // Sum of the line totals of requests saved with prices; ignored on input, null when the request has no prices
    private BigDecimal grandTotal;

    /**
     * Specimen Criteria of the line-item form. Each field maps to an existing collection_requirements column;
     * collectedWithinLast is stored in collected_within_max ("within the last N units"). Cross-field rules (tissue
     * site required on Yes, exclusive certifications) are in CollectionLineItemService.
     */
    @Getter
    @Setter
    public static class SpecimenCriteria {
        @NotNull(message = "Please choose Yes or No")
        private YesNoChoice exUsAcceptable;

        @Size(max = 200, message = "Keep this under 200 characters")
        private String histology;

        @Min(value = 0, message = "Can't be negative")
        @Max(value = 54750, message = "Enter a realistic duration")
        private Integer collectedWithinLast;

        @NotNull(message = "Choose a unit")
        private RequirementTimeUnit collectedWithinUnit;

        @NotNull(message = "Please choose Yes or No")
        private YesNoChoice primaryTissueSiteRequired;

        @Size(max = 200, message = "Keep this under 200 characters")
        private String primaryTissueSite;

        @NotBlank(message = "Please choose a tumor type")
        @Size(max = 40)
        private String tumorType;

        @NotNull(message = "Please choose Yes or No")
        private YesNoChoice normalAdjacentRequired;

        @NotNull(message = "Please choose Yes or No")
        private YesNoChoice metastaticSiteRequired;

        @NotNull(message = "Choose at least one certification, or Any")
        @Size(min = 1, max = 20, message = "Choose at least one certification, or Any")
        private List<@NotBlank @Size(max = 40) String> supplierCertifications = new ArrayList<>();
    }

    /**
     * Data Criteria › Annotation Data of the line-item form: what the patient annotations must cover (diagnosis, age,
     * gender) and free-text specimen annotation requirements. Requirements, not identifiable patient records.
     * specimenAdditionalInfo is stored in the existing data_additional_info column.
     */
    @Getter
    @Setter
    public static class DataCriteria {
        public static final int DIAGNOSIS_MAX = 200;
        public static final int GENDER_MAX = 100;
        public static final int AGE_MAX = 150;
        public static final int ADDITIONAL_INFO_MAX = 10000;

        // Letters, digits, spaces and the punctuation of medical terms, e.g. "Non-small cell lung cancer (NSCLC), stage IIIA"
        @Size(max = DIAGNOSIS_MAX, message = "Keep this under 200 characters")
        @Pattern(regexp = "^[\\p{L}\\p{M}\\p{N} .,'()/&+:;%#\\-]*$",
                message = "Use letters, numbers, spaces and common punctuation only")
        private String diagnosis;

        @Min(value = 0, message = "Age can't be negative")
        @Max(value = AGE_MAX, message = "Can't be more than 150")
        private Integer patientAge;

        @Size(max = GENDER_MAX, message = "Keep this under 100 characters")
        @Pattern(regexp = "^[\\p{L}\\p{M} .,'()/\\-]*$", message = "Use letters, spaces and common punctuation only")
        private String patientGender;

        @Size(max = ADDITIONAL_INFO_MAX, message = "Keep this under 10,000 characters")
        private String specimenAdditionalInfo;
    }

    @Getter
    @Setter
    public static class LineItem {
        // 1, 2, 3… by position; optional on input, checked when sent
        private Integer lineItem;

        @NotBlank(message = "Please enter the product type")
        @Size(max = PRODUCT_TYPE_MAX, message = "Keep this under 200 characters")
        private String productType;

        @Size(max = DESCRIPTION_MAX, message = "Keep the description under 5,000 characters")
        private String description;

        // Quantity, unit price and line total are provided by suppliers in their proposals, not by the request creator:
        // they are ignored on input and stored empty. In responses they are null for requests saved this way and hold
        // the saved values for requests saved earlier with quantities and prices.
        private BigDecimal quantity;

        private BigDecimal unitPrice;

        private BigDecimal lineTotal;
    }
}
