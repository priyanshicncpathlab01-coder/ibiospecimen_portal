package com.example.demo.service;

import com.example.demo.entity.AnnotationCategory;
import com.example.demo.entity.SexCriterion;

import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Closed option lists of the Collection Requirements form. Values must match src/utils/collectionRequirements.js.
 * Searchable fields (primary disease, histology, tissue site, specimen type, destination) accept free text instead.
 */
final class CollectionRequirementOptions {

    private CollectionRequirementOptions() {
    }

    static final Set<String> ETHNICITIES = Set.of("ANY", "HISPANIC_OR_LATINO", "NOT_HISPANIC_OR_LATINO", "UNKNOWN");

    static final Set<String> RACES = Set.of("ANY", "AMERICAN_INDIAN_OR_ALASKA_NATIVE", "ASIAN",
            "BLACK_OR_AFRICAN_AMERICAN", "NATIVE_HAWAIIAN_OR_PACIFIC_ISLANDER", "WHITE", "MULTIRACIAL", "UNKNOWN");

    static final Set<String> DISEASE_STAGES =
            Set.of("ANY", "STAGE_0", "STAGE_I", "STAGE_II", "STAGE_III", "STAGE_IV", "UNKNOWN", "NOT_APPLICABLE");

    /** Sex choices of the line-item form's Patient Criteria (OTHER only exists on earlier records). */
    static final Set<SexCriterion> LINE_ITEM_FORM_SEXES =
            Set.of(SexCriterion.ALL, SexCriterion.MALE, SexCriterion.FEMALE, SexCriterion.UNKNOWN);

    static final Set<String> TUMOR_TYPES = Set.of("ANY", "PRIMARY", "METASTATIC", "RECURRENT", "NORMAL", "NOT_APPLICABLE");

    static final String CERTIFICATION_NOT_APPLICABLE = "NOT_APPLICABLE";

    // "Any" is offered by the line-item form; like "Not applicable" it can't be combined with other certifications
    static final String CERTIFICATION_ANY = "ANY";

    static final Set<String> CERTIFICATIONS = Set.of("CAP", "CLIA", "ISO_15189", "ISO_20387", "ISO_9001", "GCP",
            "HIPAA", CERTIFICATION_NOT_APPLICABLE, CERTIFICATION_ANY);

    /** Fields every request lists in Data Criteria; anything else the company adds is custom. */
    static final Map<AnnotationCategory, List<String>> STANDARD_ANNOTATIONS = Map.of(
            AnnotationCategory.PATIENT, List.of("Diagnosis", "Patient Age", "Patient Gender"),
            AnnotationCategory.SPECIMEN, List.of("Pathology Confirmed Diagnosis", "Stage (TNM)",
                    "BioBank Received Date", "Surgery Date", "Country of Collection", "Tumor Percentage",
                    "Necrosis Percentage"));

    static final int MAX_CUSTOM_ANNOTATIONS_PER_CATEGORY = 30;
}
