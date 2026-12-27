package com.example.demo.dto;

import com.example.demo.entity.AnnotationCategory;
import com.example.demo.entity.AnnotationRequirement;
import com.example.demo.entity.RequirementTimeUnit;
import com.example.demo.entity.SexCriterion;
import com.example.demo.entity.YesNoChoice;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Body of POST/PUT /api/requests/{id}/collection-requirements and the shape GET returns. One nested object per
 * section of the form, so validation errors come back keyed like the form fields (e.g. "patient.maxAge",
 * "specimen.specimens[1].quantityPerCase"). Rules that span fields live in CollectionRequirementService.
 * requestId, updatedByEmail, createdAt and updatedAt are filled by the server and ignored on input.
 * requestCode is the three-digit Request ID: required on POST /api/requests/collection-requirements (a code the user
 * reserved via POST /api/requests/request-ids), ignored on every other write, and always returned.
 */
@Getter
@Setter
public class CollectionRequirementsDto {

    private static final int LONG_TEXT = 10000;
    private static final String LONG_TEXT_MESSAGE = "Keep this under 10,000 characters";

    // Server-filled
    private Long requestId;

    // Three-digit Request ID (100–999); input only when creating a new request, never changes afterwards
    private Integer requestCode;
    private String updatedByEmail;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    // The version the client loaded; required on update so a stale copy can't overwrite newer changes
    private Long version;

    @Valid
    @NotNull(message = "Patient criteria are required")
    private Patient patient;

    @Valid
    @NotNull(message = "Specimen criteria are required")
    private Specimen specimen;

    @Valid
    @NotNull(message = "Data criteria are required")
    private Data data;

    @Valid
    @NotNull(message = "Collection and shipping information is required")
    private Shipping shipping;

    @Valid
    @NotNull(message = "Project instructions are required")
    private Instructions instructions;

    @Valid
    @NotNull(message = "Terms and conditions are required")
    private Terms terms;

    @Getter
    @Setter
    public static class Patient {
        @Min(value = 0, message = "Age can't be negative")
        @Max(value = 54750, message = "Enter a realistic age")
        private Integer minAge;

        @Min(value = 0, message = "Age can't be negative")
        @Max(value = 54750, message = "Enter a realistic age")
        private Integer maxAge;

        private RequirementTimeUnit ageUnit;

        @NotBlank(message = "Please choose an ethnicity")
        @Size(max = 40)
        private String ethnicity;

        @NotNull(message = "Please choose a sex")
        private SexCriterion sex;

        @NotBlank(message = "Please choose a race")
        @Size(max = 40)
        private String race;

        @NotNull(message = "Please choose Yes or No")
        private YesNoChoice uniquePatientsRequired;

        @NotBlank(message = "Please choose a disease stage")
        @Size(max = 40)
        private String diseaseStage;

        @NotBlank(message = "Please enter the primary disease")
        @Size(max = 200, message = "Keep this under 200 characters")
        private String primaryDisease;

        @Size(max = LONG_TEXT, message = LONG_TEXT_MESSAGE)
        private String additionalInfo;
    }

    @Getter
    @Setter
    public static class Specimen {
        @NotNull(message = "Please choose Yes or No")
        private YesNoChoice exUsAcceptable;

        @Size(max = 200, message = "Keep this under 200 characters")
        private String histology;

        @Min(value = 0, message = "Can't be negative")
        @Max(value = 36500, message = "Enter a realistic duration")
        private Integer collectedWithinMin;

        @Min(value = 0, message = "Can't be negative")
        @Max(value = 36500, message = "Enter a realistic duration")
        private Integer collectedWithinMax;

        private RequirementTimeUnit collectedWithinUnit;

        @NotNull(message = "Please choose Yes or No")
        private YesNoChoice primaryTissueSiteRequired;

        @Size(max = 200, message = "Keep this under 200 characters")
        private String primaryTissueSite;

        @NotBlank(message = "Please choose a tumor type")
        @Size(max = 40)
        private String tumorType;

        @NotNull(message = "Please choose an option")
        private YesNoChoice normalAdjacentRequired;

        @NotNull(message = "Please choose an option")
        private YesNoChoice metastaticSiteRequired;

        @Size(max = 20, message = "Too many certifications")
        private List<@NotBlank @Size(max = 40) String> supplierCertifications = new ArrayList<>();

        @NotNull(message = "Add at least one specimen")
        @Size(min = 1, max = 50, message = "Add between 1 and 50 specimens")
        private List<@Valid @NotNull SpecimenItem> specimens = new ArrayList<>();

        @Size(max = LONG_TEXT, message = LONG_TEXT_MESSAGE)
        private String additionalInfo;
    }

    @Getter
    @Setter
    public static class SpecimenItem {
        @NotBlank(message = "Please choose a specimen type")
        @Size(max = 120, message = "Keep this under 120 characters")
        private String specimenType;

        @NotNull(message = "Enter how many per case")
        @Min(value = 1, message = "Must be at least 1")
        @Max(value = 1000, message = "Can't be more than 1,000")
        private Integer quantityPerCase;

        @Size(max = 1000, message = "Keep notes under 1000 characters")
        private String notes;
    }

    @Getter
    @Setter
    public static class Data {
        @NotNull(message = "Annotation fields are required")
        @Size(max = 70, message = "Too many annotation fields")
        private List<@Valid @NotNull AnnotationItem> annotations = new ArrayList<>();

        @Size(max = LONG_TEXT, message = LONG_TEXT_MESSAGE)
        private String additionalInfo;
    }

    @Getter
    @Setter
    public static class AnnotationItem {
        @NotNull(message = "Category is required")
        private AnnotationCategory category;

        @NotBlank(message = "Enter a field name")
        @Size(max = 120, message = "Keep this under 120 characters")
        private String fieldName;

        @NotNull(message = "Please choose a requirement")
        private AnnotationRequirement requirement;

        // Output only: the server decides from the name whether a field is standard or custom
        private boolean custom;
    }

    @Getter
    @Setter
    public static class Shipping {
        @Size(max = LONG_TEXT, message = LONG_TEXT_MESSAGE)
        private String requiredEquipment;

        @Size(max = LONG_TEXT, message = LONG_TEXT_MESSAGE)
        private String labelRequirements;

        @Size(max = LONG_TEXT, message = LONG_TEXT_MESSAGE)
        private String collectionKitContents;

        @Size(max = LONG_TEXT, message = LONG_TEXT_MESSAGE)
        private String shippingKitContents;

        @NotBlank(message = "Please choose a delivery destination")
        @Size(max = 100, message = "Keep this under 100 characters")
        private String deliveryDestination;
    }

    @Getter
    @Setter
    public static class Instructions {
        @Size(max = LONG_TEXT, message = LONG_TEXT_MESSAGE)
        private String collectionInstructions;

        @Size(max = LONG_TEXT, message = LONG_TEXT_MESSAGE)
        private String processingInstructions;

        @Size(max = LONG_TEXT, message = LONG_TEXT_MESSAGE)
        private String packingShippingInstructions;
    }

    @Getter
    @Setter
    public static class Terms {
        @Size(max = LONG_TEXT, message = LONG_TEXT_MESSAGE)
        private String changeCancellationPolicy;

        @Size(max = LONG_TEXT, message = LONG_TEXT_MESSAGE)
        private String partialCollectionPolicy;

        @Size(max = LONG_TEXT, message = LONG_TEXT_MESSAGE)
        private String shippingNotifications;

        @Size(max = LONG_TEXT, message = LONG_TEXT_MESSAGE)
        private String otherDetails;
    }
}
