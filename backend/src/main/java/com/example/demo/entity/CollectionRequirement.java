package com.example.demo.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.BatchSize;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Collection requirements of one specimen request (at most one row per request). Reached only through a request the
 * caller's organization owns (CollectionRequirementService), never by its own id.
 * Requests saved through the line-item form of Request › Collection Requirements store their Patient Criteria in this
 * same row and leave the specimen, shipping, instruction and terms columns empty, which is why those columns are
 * nullable here (the earlier six-section form still requires them through CollectionRequirementsDto).
 * Optional extras for the schema (CHECK constraints, cascades): backend/sql/2026-12-03_collection_requirements.sql.
 */
@Entity
@Table(name = "collection_requirements")
@Getter
@Setter
@NoArgsConstructor
public class CollectionRequirement {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "specimen_request_id", nullable = false, unique = true)
    private SpecimenRequest request;

    // ---- 1. Patient criteria ----
    private Integer minAge;

    private Integer maxAge;

    @Enumerated(EnumType.STRING)
    @Column(length = 10)
    private RequirementTimeUnit ageUnit;

    @Column(nullable = false, length = 40)
    private String ethnicity;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private SexCriterion sex;

    @Column(nullable = false, length = 40)
    private String race;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private YesNoChoice uniquePatientsRequired;

    @Column(nullable = false, length = 40)
    private String diseaseStage;

    @Column(nullable = false, length = 200)
    private String primaryDisease;

    @Column(columnDefinition = "TEXT")
    private String patientAdditionalInfo;

    // ---- 2. Specimen criteria ----
    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private YesNoChoice exUsAcceptable;

    @Column(length = 200)
    private String histology;

    private Integer collectedWithinMin;

    private Integer collectedWithinMax;

    @Enumerated(EnumType.STRING)
    @Column(length = 10)
    private RequirementTimeUnit collectedWithinUnit;

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private YesNoChoice primaryTissueSiteRequired;

    // Filled only when primaryTissueSiteRequired is YES
    @Column(length = 200)
    private String primaryTissueSite;

    @Column(length = 40)
    private String tumorType;

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private YesNoChoice normalAdjacentRequired;

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private YesNoChoice metastaticSiteRequired;

    @ElementCollection
    @BatchSize(size = 100)
    @CollectionTable(name = "collection_requirement_certifications",
            joinColumns = @JoinColumn(name = "collection_requirement_id"))
    @OrderColumn(name = "position")
    @Column(name = "certification", nullable = false, length = 40)
    private List<String> supplierCertifications = new ArrayList<>();

    @ElementCollection
    @BatchSize(size = 100)
    @CollectionTable(name = "collection_requirement_specimens",
            joinColumns = @JoinColumn(name = "collection_requirement_id"))
    @OrderColumn(name = "position")
    private List<SpecimenRequirementItem> specimens = new ArrayList<>();

    @Column(columnDefinition = "TEXT")
    private String specimenAdditionalInfo;

    // ---- 3. Data criteria ----
    @ElementCollection
    @BatchSize(size = 100)
    @CollectionTable(name = "collection_requirement_annotations",
            joinColumns = @JoinColumn(name = "collection_requirement_id"))
    @OrderColumn(name = "position")
    private List<AnnotationRequirementItem> annotations = new ArrayList<>();

    @Column(columnDefinition = "TEXT")
    private String dataAdditionalInfo;

    // Line-item form, Data Criteria › Annotation Data › Patient: the diagnosis, age and gender the patient annotations
    // must cover. These are annotation requirements, not records of an identifiable patient. The Specimen Additional
    // Info of that section is stored in dataAdditionalInfo above.
    @Column(name = "annotation_diagnosis", length = 200)
    private String annotationDiagnosis;

    @Column(name = "annotation_patient_age")
    private Integer annotationPatientAge;

    @Column(name = "annotation_patient_gender", length = 100)
    private String annotationPatientGender;

    // ---- 4. Collection & shipping ----
    @Column(columnDefinition = "TEXT")
    private String requiredEquipment;

    @Column(columnDefinition = "TEXT")
    private String labelRequirements;

    @Column(columnDefinition = "TEXT")
    private String collectionKitContents;

    @Column(columnDefinition = "TEXT")
    private String shippingKitContents;

    @Column(length = 100)
    private String deliveryDestination;

    // ---- 5. Project instructions ----
    @Column(columnDefinition = "TEXT")
    private String collectionInstructions;

    @Column(columnDefinition = "TEXT")
    private String processingInstructions;

    @Column(columnDefinition = "TEXT")
    private String packingShippingInstructions;

    // ---- 6. Terms & conditions ----
    @Column(columnDefinition = "TEXT")
    private String changeCancellationPolicy;

    @Column(columnDefinition = "TEXT")
    private String partialCollectionPolicy;

    @Column(columnDefinition = "TEXT")
    private String shippingNotifications;

    @Column(columnDefinition = "TEXT")
    private String otherDetails;

    // ---- Audit ----
    @Column(nullable = false, length = 254)
    private String updatedByEmail;

    // Optimistic locking: a save based on an older copy is refused instead of silently overwriting a colleague's edit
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
