package com.example.demo.service;

import com.example.demo.config.CompanyRoleInterceptorAccess;
import com.example.demo.dto.CollectionRequirementsDto;
import com.example.demo.entity.AnnotationCategory;
import com.example.demo.entity.AnnotationRequirement;
import com.example.demo.entity.CompanyRole;
import com.example.demo.entity.RequirementTimeUnit;
import com.example.demo.entity.SexCriterion;
import com.example.demo.entity.YesNoChoice;
import com.example.demo.exception.InvalidFieldException;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Plain unit tests (no Spring context or database) for the cross-field rules of Collection Requirements. */
class CollectionRequirementValidationTests {

    @Test
    void completeRequirementsPass() {
        assertDoesNotThrow(() -> CollectionRequirementService.validate(valid()));
    }

    @Test
    void minAgeAboveMaxAgeIsRejected() {
        CollectionRequirementsDto body = valid();
        body.getPatient().setMinAge(90);
        body.getPatient().setMaxAge(18);
        assertField("patient.maxAge", body);
    }

    @Test
    void ageRangeNeedsAUnitAndRespectsItsLimit() {
        CollectionRequirementsDto body = valid();
        body.getPatient().setAgeUnit(null);
        assertField("patient.ageUnit", body);

        body = valid();
        body.getPatient().setMaxAge(200);
        assertField("patient.maxAge", body);
    }

    @Test
    void collectionPeriodRangeIsChecked() {
        CollectionRequirementsDto body = valid();
        body.getSpecimen().setCollectedWithinMin(5);
        body.getSpecimen().setCollectedWithinMax(2);
        body.getSpecimen().setCollectedWithinUnit(RequirementTimeUnit.YEARS);
        assertField("specimen.collectedWithinMax", body);
    }

    @Test
    void tissueSiteIsRequiredOnlyWhenAskedFor() {
        CollectionRequirementsDto body = valid();
        body.getSpecimen().setPrimaryTissueSiteRequired(YesNoChoice.YES);
        body.getSpecimen().setPrimaryTissueSite(" ");
        assertField("specimen.primaryTissueSite", body);

        body.getSpecimen().setPrimaryTissueSiteRequired(YesNoChoice.NO);
        assertDoesNotThrow(() -> CollectionRequirementService.validate(body));
    }

    @Test
    void yesNoQuestionsRefuseNotApplicable() {
        CollectionRequirementsDto body = valid();
        body.getPatient().setUniquePatientsRequired(YesNoChoice.NOT_APPLICABLE);
        assertField("patient.uniquePatientsRequired", body);
    }

    @Test
    void unknownOptionsAndMixedNotApplicableCertificationsAreRejected() {
        CollectionRequirementsDto body = valid();
        body.getPatient().setRace("MARTIAN");
        assertField("patient.race", body);

        body = valid();
        body.getSpecimen().setSupplierCertifications(List.of("CAP", "NOT_APPLICABLE"));
        assertField("specimen.supplierCertifications", body);
    }

    @Test
    void annotationNamesMustBeUniqueAndStandardFieldsPresent() {
        CollectionRequirementsDto body = valid();
        body.getData().getAnnotations().add(annotation(AnnotationCategory.PATIENT, "diagnosis "));
        assertField("data.annotations[" + (body.getData().getAnnotations().size() - 1) + "].fieldName", body);

        body = valid();
        body.getData().getAnnotations().removeFirst();
        assertField("data.annotations", body);

        body = valid();
        body.getData().getAnnotations().add(annotation(AnnotationCategory.SPECIMEN, "Ki-67 Index"));
        CollectionRequirementsDto withCustom = body;
        assertDoesNotThrow(() -> CollectionRequirementService.validate(withCustom));
    }

    @Test
    void changesNeedARequestRoleButEveryoneMayRead() {
        String path = "/api/requests/7/collection-requirements";
        assertNull(CompanyRoleInterceptorAccess.allowed("GET", path));
        for (String method : List.of("POST", "PUT")) {
            Set<CompanyRole> allowed = CompanyRoleInterceptorAccess.allowed(method, path);
            assertTrue(allowed.contains(CompanyRole.REQUEST_MANAGER));
            assertTrue(allowed.contains(CompanyRole.MANAGER));
            assertFalse(allowed.contains(CompanyRole.VIEWER));
            assertFalse(allowed.contains(CompanyRole.BILLING_MANAGER));
        }
    }

    private static void assertField(String field, CollectionRequirementsDto body) {
        InvalidFieldException ex =
                assertThrows(InvalidFieldException.class, () -> CollectionRequirementService.validate(body));
        assertEquals(field, ex.getField());
    }

    static CollectionRequirementsDto valid() {
        CollectionRequirementsDto body = new CollectionRequirementsDto();

        CollectionRequirementsDto.Patient patient = new CollectionRequirementsDto.Patient();
        patient.setMinAge(18);
        patient.setMaxAge(90);
        patient.setAgeUnit(RequirementTimeUnit.YEARS);
        patient.setEthnicity("ANY");
        patient.setSex(SexCriterion.ALL);
        patient.setRace("ANY");
        patient.setUniquePatientsRequired(YesNoChoice.YES);
        patient.setDiseaseStage("ANY");
        patient.setPrimaryDisease("Lung and Trachea Cancer");
        body.setPatient(patient);

        CollectionRequirementsDto.Specimen specimen = new CollectionRequirementsDto.Specimen();
        specimen.setExUsAcceptable(YesNoChoice.YES);
        specimen.setPrimaryTissueSiteRequired(YesNoChoice.NO);
        specimen.setTumorType("PRIMARY");
        specimen.setNormalAdjacentRequired(YesNoChoice.YES);
        specimen.setMetastaticSiteRequired(YesNoChoice.NOT_APPLICABLE);
        specimen.setSupplierCertifications(List.of("CAP", "CLIA"));
        CollectionRequirementsDto.SpecimenItem item = new CollectionRequirementsDto.SpecimenItem();
        item.setSpecimenType("FFPE Block");
        item.setQuantityPerCase(1);
        specimen.setSpecimens(List.of(item));
        body.setSpecimen(specimen);

        CollectionRequirementsDto.Data data = new CollectionRequirementsDto.Data();
        List<CollectionRequirementsDto.AnnotationItem> annotations = new ArrayList<>();
        CollectionRequirementOptions.STANDARD_ANNOTATIONS.forEach((category, names) ->
                names.forEach(name -> annotations.add(annotation(category, name))));
        data.setAnnotations(annotations);
        body.setData(data);

        CollectionRequirementsDto.Shipping shipping = new CollectionRequirementsDto.Shipping();
        shipping.setDeliveryDestination("United States");
        body.setShipping(shipping);
        body.setInstructions(new CollectionRequirementsDto.Instructions());
        body.setTerms(new CollectionRequirementsDto.Terms());
        return body;
    }

    private static CollectionRequirementsDto.AnnotationItem annotation(AnnotationCategory category, String name) {
        CollectionRequirementsDto.AnnotationItem item = new CollectionRequirementsDto.AnnotationItem();
        item.setCategory(category);
        item.setFieldName(name);
        item.setRequirement(AnnotationRequirement.OPTIONAL);
        return item;
    }
}
