package com.example.demo.service;

import com.example.demo.dto.CollectionLineItemsDto;
import com.example.demo.dto.CollectionRequirementsDto;
import com.example.demo.entity.CollectionLineItem;
import com.example.demo.entity.CollectionRequirement;
import com.example.demo.entity.RequirementTimeUnit;
import com.example.demo.entity.SexCriterion;
import com.example.demo.entity.YesNoChoice;
import com.example.demo.entity.Organization;
import com.example.demo.entity.RequestStatus;
import com.example.demo.entity.SpecimenRequest;
import com.example.demo.entity.SpecimenType;
import com.example.demo.exception.InvalidFieldException;
import com.example.demo.repository.CollectionLineItemRepository;
import com.example.demo.repository.CollectionRequirementRepository;
import com.example.demo.repository.SpecimenRequestRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.dao.DataIntegrityViolationException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Plain unit tests (no database) for the line-item form of Request › Collection Requirements. */
class CollectionLineItemServiceTests {

    private SpecimenRequestRepository requests;
    private CollectionLineItemRepository lineItems;
    private CollectionRequirementRepository requirements;
    private RequestIdService requestIds;
    private CollectionLineItemService service;
    private Organization org;

    @BeforeEach
    void setUp() {
        requests = mock(SpecimenRequestRepository.class);
        lineItems = mock(CollectionLineItemRepository.class);
        requirements = mock(CollectionRequirementRepository.class);
        requestIds = mock(RequestIdService.class);
        service = new CollectionLineItemService(requests, lineItems, requirements, requestIds);
        org = new Organization();
        org.setId(7L);
        when(requests.saveAndFlush(any(SpecimenRequest.class))).thenAnswer(inv -> {
            SpecimenRequest r = inv.getArgument(0);
            r.setId(41L);
            r.setCreatedAt(LocalDateTime.of(2026, 12, 14, 10, 0));
            return r;
        });
        when(lineItems.saveAllAndFlush(anyList())).thenAnswer(inv -> inv.getArgument(0));
        when(requirements.saveAndFlush(any(CollectionRequirement.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void saveNumbersLinesWithoutQuantityOrPricingAndClaimsTheRequestId() {
        CollectionLineItemsDto body = body(583,
                line("Serum", "Fasting\nEDTA"),
                line("FFPE Block", null),
                line("Plasma", "  "));

        CollectionLineItemsDto saved = service.createWithNewRequest(org, body, "user@a.test");

        // One request row under the reserved Request ID; no quantity or price: suppliers quote them in proposals
        ArgumentCaptor<SpecimenRequest> request = ArgumentCaptor.forClass(SpecimenRequest.class);
        verify(requests).saveAndFlush(request.capture());
        assertEquals(583, request.getValue().getRequestCode());
        assertEquals(RequestStatus.PENDING, request.getValue().getStatus());
        assertEquals(SpecimenType.OTHER, request.getValue().getSpecimenType());
        assertEquals("Serum, FFPE Block, Plasma", request.getValue().getSpecimenTypeOther());
        assertNull(request.getValue().getQuantity(), "no default quantity");
        assertNull(request.getValue().getUnitPrice(), "no default price");
        verify(requestIds).claim(583, 7L, "user@a.test", 41L);

        // Every line stored with its number and the same request, and without quantity, price or total
        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<CollectionLineItem>> stored = ArgumentCaptor.forClass(List.class);
        verify(lineItems).saveAllAndFlush(stored.capture());
        List<CollectionLineItem> rows = stored.getValue();
        assertEquals(List.of(1, 2, 3), rows.stream().map(CollectionLineItem::getLineNumber).toList());
        rows.forEach(r -> {
            assertNull(r.getQuantity());
            assertNull(r.getUnitPrice());
            assertNull(r.getLineTotal());
            assertEquals(41L, r.getRequest().getId());
        });
        assertEquals("Fasting\nEDTA", rows.get(0).getDescription(), "multi-line description kept");
        assertNull(rows.get(1).getDescription());
        assertNull(rows.get(2).getDescription(), "blank description stored as NULL");

        assertNull(saved.getGrandTotal(), "no amount until a supplier quotes one");
        saved.getLineItems().forEach(l -> {
            assertNull(l.getQuantity());
            assertNull(l.getUnitPrice());
            assertNull(l.getLineTotal());
        });
        assertEquals(583, saved.getRequestCode());
        assertEquals(41L, saved.getRequestId());
    }

    @Test
    void patientCriteriaAreSavedInTheSameRequestsCriteriaRow() {
        CollectionLineItemsDto saved = service.createWithNewRequest(org, body(583, line("Serum", null, "1", "1")),
                "user@a.test");

        ArgumentCaptor<CollectionRequirement> criteria = ArgumentCaptor.forClass(CollectionRequirement.class);
        verify(requirements).saveAndFlush(criteria.capture());
        CollectionRequirement row = criteria.getValue();
        assertEquals(41L, row.getRequest().getId(), "same request as the line items");
        assertEquals(18, row.getMinAge());
        assertEquals(65, row.getMaxAge());
        assertEquals(RequirementTimeUnit.YEARS, row.getAgeUnit());
        assertEquals("HISPANIC_OR_LATINO", row.getEthnicity());
        assertEquals(SexCriterion.UNKNOWN, row.getSex());
        assertEquals("ASIAN", row.getRace());
        assertEquals(YesNoChoice.NO, row.getUniquePatientsRequired());
        assertEquals("UNKNOWN", row.getDiseaseStage());
        assertEquals("Rare Disease Typed By Hand", row.getPrimaryDisease(), "manual entry kept, trimmed");
        assertEquals("ANY", row.getTumorType(), "Specimen Criteria saved in the same row");
        assertNull(row.getDeliveryDestination(), "shipping section of the earlier form stays empty");
        assertEquals("user@a.test", row.getUpdatedByEmail());
        assertEquals("Rare Disease Typed By Hand", saved.getPatient().getPrimaryDisease());
    }

    @Test
    void additionalInfoAndSpecimenCriteriaAreSavedInTheSameRow() {
        CollectionLineItemsDto body = body(583, line("Serum", null, "1", "1"));
        body.getPatient().setAdditionalInfo("  Inclusion:\n- adults\nExclusion:\n- prior chemo  ");
        CollectionLineItemsDto.SpecimenCriteria s = body.getSpecimen();
        s.setExUsAcceptable(YesNoChoice.NO);
        s.setHistology("Adenocarcinoma");
        s.setCollectedWithinLast(5);
        s.setCollectedWithinUnit(RequirementTimeUnit.MONTHS);
        s.setPrimaryTissueSiteRequired(YesNoChoice.YES);
        s.setPrimaryTissueSite(" Lung ");
        s.setTumorType("METASTATIC");
        s.setNormalAdjacentRequired(YesNoChoice.YES);
        s.setMetastaticSiteRequired(YesNoChoice.YES);
        s.setSupplierCertifications(new ArrayList<>(List.of("CAP", "CLIA", "CAP")));

        CollectionLineItemsDto saved = service.createWithNewRequest(org, body, "u@a.test");

        ArgumentCaptor<CollectionRequirement> criteria = ArgumentCaptor.forClass(CollectionRequirement.class);
        verify(requirements).saveAndFlush(criteria.capture());
        CollectionRequirement row = criteria.getValue();
        assertEquals("Inclusion:\n- adults\nExclusion:\n- prior chemo", row.getPatientAdditionalInfo());
        assertEquals(YesNoChoice.NO, row.getExUsAcceptable());
        assertEquals("Adenocarcinoma", row.getHistology());
        assertNull(row.getCollectedWithinMin());
        assertEquals(5, row.getCollectedWithinMax(), "\"within the last\" is the existing maximum column");
        assertEquals(RequirementTimeUnit.MONTHS, row.getCollectedWithinUnit());
        assertEquals(YesNoChoice.YES, row.getPrimaryTissueSiteRequired());
        assertEquals("Lung", row.getPrimaryTissueSite());
        assertEquals("METASTATIC", row.getTumorType());
        assertEquals(YesNoChoice.YES, row.getNormalAdjacentRequired());
        assertEquals(YesNoChoice.YES, row.getMetastaticSiteRequired());
        assertEquals(List.of("CAP", "CLIA"), row.getSupplierCertifications(), "duplicates dropped, order kept");
        assertNull(row.getDeliveryDestination(), "no shipping section on this form");
        assertEquals(5, saved.getSpecimen().getCollectedWithinLast());
        assertEquals("Lung", saved.getSpecimen().getPrimaryTissueSite());
    }

    @Test
    void defaultSpecimenCriteriaAreStoredAsChosen() {
        service.createWithNewRequest(org, body(583, line("Serum", null, "1", "1")), "u@a.test");
        ArgumentCaptor<CollectionRequirement> criteria = ArgumentCaptor.forClass(CollectionRequirement.class);
        verify(requirements).saveAndFlush(criteria.capture());
        CollectionRequirement row = criteria.getValue();
        assertEquals(YesNoChoice.YES, row.getExUsAcceptable());
        assertEquals("Any", row.getHistology());
        assertNull(row.getCollectedWithinMax(), "empty duration");
        assertEquals(YesNoChoice.NO, row.getPrimaryTissueSiteRequired());
        assertNull(row.getPrimaryTissueSite());
        assertEquals("ANY", row.getTumorType());
        assertEquals(List.of("ANY"), row.getSupplierCertifications());
        assertNull(row.getPatientAdditionalInfo(), "Additional Info is optional");
    }

    @Test
    void tissueSiteIsRequiredOnYesAndDroppedOnNo() {
        CollectionLineItemsDto yes = body(583, line("Serum", null, "1", "1"));
        yes.getSpecimen().setPrimaryTissueSiteRequired(YesNoChoice.YES);
        yes.getSpecimen().setPrimaryTissueSite("  ");
        assertEquals("specimen.primaryTissueSite", assertThrows(InvalidFieldException.class,
                () -> service.createWithNewRequest(org, yes, "u@a.test")).getField());

        CollectionLineItemsDto no = body(584, line("Serum", null, "1", "1"));
        no.getSpecimen().setPrimaryTissueSite("Lung"); // left over from an earlier Yes
        service.createWithNewRequest(org, no, "u@a.test");
        ArgumentCaptor<CollectionRequirement> criteria = ArgumentCaptor.forClass(CollectionRequirement.class);
        verify(requirements).saveAndFlush(criteria.capture());
        assertNull(criteria.getValue().getPrimaryTissueSite());
    }

    @Test
    void invalidSpecimenCriteriaAreRefused() {
        record Case(String field, java.util.function.Consumer<CollectionLineItemsDto.SpecimenCriteria> change) { }
        List<Case> cases = List.of(
                new Case("specimen.supplierCertifications",
                        s -> s.setSupplierCertifications(new ArrayList<>(List.of("ANY", "CAP")))),
                new Case("specimen.supplierCertifications",
                        s -> s.setSupplierCertifications(new ArrayList<>(List.of("NOT_APPLICABLE", "CAP")))),
                new Case("specimen.supplierCertifications",
                        s -> s.setSupplierCertifications(new ArrayList<>(List.of("MADE_UP")))),
                new Case("specimen.tumorType", s -> s.setTumorType("BENIGN")),
                new Case("specimen.exUsAcceptable", s -> s.setExUsAcceptable(YesNoChoice.NOT_APPLICABLE)),
                new Case("specimen.normalAdjacentRequired", s -> s.setNormalAdjacentRequired(YesNoChoice.NOT_APPLICABLE)),
                new Case("specimen.metastaticSiteRequired", s -> s.setMetastaticSiteRequired(YesNoChoice.NOT_APPLICABLE)),
                new Case("specimen.collectedWithinLast", s -> s.setCollectedWithinLast(151)),
                new Case("specimen.collectedWithinUnit", s -> {
                    s.setCollectedWithinLast(3);
                    s.setCollectedWithinUnit(null);
                }));
        for (Case c : cases) {
            CollectionLineItemsDto body = body(583, line("Serum", null, "1", "1"));
            c.change().accept(body.getSpecimen());
            assertEquals(c.field(), assertThrows(InvalidFieldException.class,
                    () -> service.createWithNewRequest(org, body, "u@a.test")).getField());
        }
        verify(requests, never()).saveAndFlush(any());
    }

    @Test
    void emptyAgesMeanAnyAgeAndStoreNoUnit() {
        CollectionLineItemsDto body = body(583, line("Serum", null, "1", "1"));
        body.getPatient().setMinAge(null);
        body.getPatient().setMaxAge(null);
        service.createWithNewRequest(org, body, "u@a.test");
        ArgumentCaptor<CollectionRequirement> criteria = ArgumentCaptor.forClass(CollectionRequirement.class);
        verify(requirements).saveAndFlush(criteria.capture());
        assertNull(criteria.getValue().getMinAge());
        assertNull(criteria.getValue().getAgeUnit());
    }

    @Test
    void invalidPatientCriteriaAreRefusedBeforeAnythingIsSaved() {
        CollectionLineItemsDto maxBelowMin = body(583, line("Serum", null, "1", "1"));
        maxBelowMin.getPatient().setMinAge(70);
        maxBelowMin.getPatient().setMaxAge(20);
        assertEquals("patient.maxAge", assertThrows(InvalidFieldException.class,
                () -> service.createWithNewRequest(org, maxBelowMin, "u@a.test")).getField());

        CollectionLineItemsDto otherSex = body(583, line("Serum", null, "1", "1"));
        otherSex.getPatient().setSex(SexCriterion.OTHER);
        assertEquals("patient.sex", assertThrows(InvalidFieldException.class,
                () -> service.createWithNewRequest(org, otherSex, "u@a.test")).getField());

        CollectionLineItemsDto badStage = body(583, line("Serum", null, "1", "1"));
        badStage.getPatient().setDiseaseStage("STAGE_V");
        assertEquals("patient.diseaseStage", assertThrows(InvalidFieldException.class,
                () -> service.createWithNewRequest(org, badStage, "u@a.test")).getField());

        CollectionLineItemsDto notApplicable = body(583, line("Serum", null, "1", "1"));
        notApplicable.getPatient().setUniquePatientsRequired(YesNoChoice.NOT_APPLICABLE);
        assertEquals("patient.uniquePatientsRequired", assertThrows(InvalidFieldException.class,
                () -> service.createWithNewRequest(org, notApplicable, "u@a.test")).getField());

        verify(requests, never()).saveAndFlush(any());
        verify(requirements, never()).saveAndFlush(any());
    }

    @Test
    void singleKnownTypeUsesThatTypeWithoutQuantityOrPrice() {
        service.createWithNewRequest(org, body(100, line("Serum", null)), "user@a.test");
        ArgumentCaptor<SpecimenRequest> request = ArgumentCaptor.forClass(SpecimenRequest.class);
        verify(requests).saveAndFlush(request.capture());
        assertEquals(SpecimenType.SERUM, request.getValue().getSpecimenType());
        assertNull(request.getValue().getQuantity());
        assertNull(request.getValue().getUnitPrice());
    }

    @Test
    void quantityAndPricingSentByTheRequesterAreNotRequiredAndNotStored() {
        // Old clients may still send them, even inconsistent ones: they are ignored, never stored
        CollectionLineItemsDto body = body(200, line("Serum", null, "3", "19.99"), line("Plasma", null));
        body.getLineItems().getFirst().setLineTotal(dec("1.00"));
        body.setGrandTotal(dec("2.00"));

        CollectionLineItemsDto saved = service.createWithNewRequest(org, body, "u@a.test");

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<CollectionLineItem>> stored = ArgumentCaptor.forClass(List.class);
        verify(lineItems).saveAllAndFlush(stored.capture());
        stored.getValue().forEach(r -> {
            assertNull(r.getQuantity());
            assertNull(r.getUnitPrice());
            assertNull(r.getLineTotal());
        });
        assertNull(saved.getGrandTotal());
    }

    @Test
    void lineNumbersMustBeSequential() {
        CollectionLineItemsDto body = body(200, line("Serum", null, "1", "1"), line("Plasma", null, "1", "1"));
        body.getLineItems().get(0).setLineItem(1);
        body.getLineItems().get(1).setLineItem(3);
        assertEquals("lineItems[1].lineItem", assertThrows(InvalidFieldException.class,
                () -> service.createWithNewRequest(org, body, "u@a.test")).getField());
    }

    @Test
    void missingOrOutOfRangeRequestIdIsRefused() {
        assertEquals("requestCode", assertThrows(InvalidFieldException.class,
                () -> service.createWithNewRequest(org, body(null, line("Serum", null, "1", "1")), "u@a.test"))
                .getField());
        assertThrows(InvalidFieldException.class,
                () -> service.createWithNewRequest(org, body(1000, line("Serum", null, "1", "1")), "u@a.test"));
        verify(requests, never()).saveAndFlush(any());
    }

    @Test
    void duplicateRequestIdIsReportedOnTheRequestIdField() {
        when(requests.saveAndFlush(any(SpecimenRequest.class))).thenThrow(new DataIntegrityViolationException("dup"));
        assertEquals("requestCode", assertThrows(InvalidFieldException.class,
                () -> service.createWithNewRequest(org, body(583, line("Serum", null, "1", "1")), "u@a.test"))
                .getField());
        verify(lineItems, never()).saveAllAndFlush(anyList());
    }

    @Test
    void lostReservationStopsTheSaveBeforeLineItemsAreWritten() {
        doThrow(new InvalidFieldException("requestCode", RequestIdService.RESERVATION_LOST_MESSAGE))
                .when(requestIds).claim(anyInt(), anyLong(), anyString(), anyLong());
        assertThrows(InvalidFieldException.class,
                () -> service.createWithNewRequest(org, body(583, line("Serum", null, "1", "1")), "u@a.test"));
        verify(lineItems, never()).saveAllAndFlush(anyList());
    }

    @Test
    void listGroupsLineItemsUnderTheirRequestInOrder() {
        SpecimenRequest a = request(1L, 101);
        SpecimenRequest b = request(2L, 102);
        when(lineItems.findAllByOrganizationId(7L)).thenReturn(List.of(
                stored(a, 1, "Serum", 2, "5.00"), stored(a, 2, "Plasma", 1, "2.50"), stored(b, 1, "Urine", 3, "1.10")));

        Map<Long, CollectionLineItemsDto> byRequest = service.listForOrganization(7L);

        assertEquals(List.of(1L, 2L), new ArrayList<>(byRequest.keySet()));
        CollectionLineItemsDto first = byRequest.get(1L);
        assertEquals(101, first.getRequestCode());
        assertEquals(List.of(1, 2), first.getLineItems().stream().map(CollectionLineItemsDto.LineItem::getLineItem).toList());
        assertEquals(dec("12.50"), first.getGrandTotal());
        assertEquals(dec("3.30"), byRequest.get(2L).getGrandTotal());
    }

    @Test
    void listShowsLinesSavedWithoutPricingWithoutAGrandTotal() {
        SpecimenRequest a = request(1L, 101);
        CollectionLineItem unpriced = new CollectionLineItem();
        unpriced.setRequest(a);
        unpriced.setLineNumber(1);
        unpriced.setProductType("Serum");
        unpriced.setCreatedByEmail("u@a.test");
        when(lineItems.findAllByOrganizationId(7L)).thenReturn(List.of(unpriced));

        CollectionLineItemsDto dto = service.listForOrganization(7L).get(1L);

        assertNull(dto.getGrandTotal());
        assertNull(dto.getLineItems().getFirst().getQuantity());
        assertNull(dto.getLineItems().getFirst().getUnitPrice());
        assertNull(dto.getLineItems().getFirst().getLineTotal());
    }

    @Test
    void dataCriteriaAreSavedInTheSameRowAndReturned() {
        CollectionLineItemsDto body = body(583, line("Serum", null, "1", "1"));
        CollectionLineItemsDto.DataCriteria d = new CollectionLineItemsDto.DataCriteria();
        d.setDiagnosis("  Non-small cell lung cancer (NSCLC), stage IIIA ");
        d.setPatientAge(0);
        d.setPatientGender(" Female ");
        d.setSpecimenAdditionalInfo("Tumor %\nNecrosis %  ");
        body.setData(d);

        CollectionLineItemsDto saved = service.createWithNewRequest(org, body, "u@a.test");

        ArgumentCaptor<CollectionRequirement> criteria = ArgumentCaptor.forClass(CollectionRequirement.class);
        verify(requirements).saveAndFlush(criteria.capture());
        CollectionRequirement row = criteria.getValue();
        assertEquals(41L, row.getRequest().getId(), "same request (Request ID) as the line items");
        assertEquals("Non-small cell lung cancer (NSCLC), stage IIIA", row.getAnnotationDiagnosis());
        assertEquals(0, row.getAnnotationPatientAge(), "zero is a valid age");
        assertEquals("Female", row.getAnnotationPatientGender());
        assertEquals("Tumor %\nNecrosis %", row.getDataAdditionalInfo(), "existing data_additional_info column reused");
        assertNull(row.getSpecimenAdditionalInfo(), "Specimen Criteria's own column is untouched");
        assertEquals("Female", saved.getData().getPatientGender());
        assertEquals(0, saved.getData().getPatientAge());

        // Read back as the Request page lists it
        CollectionLineItemsDto.DataCriteria listed = CollectionLineItemService.toDataCriteria(row);
        assertEquals("Non-small cell lung cancer (NSCLC), stage IIIA", listed.getDiagnosis());
        assertEquals("Tumor %\nNecrosis %", listed.getSpecimenAdditionalInfo());
    }

    @Test
    void dataCriteriaAreOptional() {
        CollectionLineItemsDto body = body(583, line("Serum", null, "1", "1"));
        CollectionLineItemsDto.DataCriteria d = new CollectionLineItemsDto.DataCriteria();
        d.setDiagnosis("   ");
        body.setData(d);
        service.createWithNewRequest(org, body, "u@a.test");
        ArgumentCaptor<CollectionRequirement> criteria = ArgumentCaptor.forClass(CollectionRequirement.class);
        verify(requirements).saveAndFlush(criteria.capture());
        CollectionRequirement row = criteria.getValue();
        assertNull(row.getAnnotationDiagnosis(), "blank stored as NULL");
        assertNull(row.getAnnotationPatientAge());
        assertNull(row.getAnnotationPatientGender());
        assertNull(row.getDataAdditionalInfo());
    }

    @Test
    void dataCriteriaFieldRules() {
        try (jakarta.validation.ValidatorFactory factory = jakarta.validation.Validation.buildDefaultValidatorFactory()) {
            jakarta.validation.Validator validator = factory.getValidator();
            java.util.function.Function<java.util.function.Consumer<CollectionLineItemsDto.DataCriteria>, java.util.Set<String>> errors = change -> {
                CollectionLineItemsDto.DataCriteria d = new CollectionLineItemsDto.DataCriteria();
                change.accept(d);
                return validator.validate(d).stream().map(v -> v.getPropertyPath().toString())
                        .collect(java.util.stream.Collectors.toSet());
            };
            assertEquals(java.util.Set.of(), errors.apply(d -> {
                d.setDiagnosis("Invasive ductal carcinoma, ER+/PR+ (HER2-negative)");
                d.setPatientAge(150);
                d.setPatientGender("Non-binary");
            }));
            assertEquals(java.util.Set.of("patientAge"), errors.apply(d -> d.setPatientAge(-1)));
            assertEquals(java.util.Set.of("patientAge"), errors.apply(d -> d.setPatientAge(151)));
            assertEquals(java.util.Set.of("diagnosis"), errors.apply(d -> d.setDiagnosis("<script>")));
            assertEquals(java.util.Set.of("diagnosis"), errors.apply(d -> d.setDiagnosis("x".repeat(201))));
            assertEquals(java.util.Set.of("patientGender"), errors.apply(d -> d.setPatientGender("F3male")));
        }
    }

    // ---------------------------------------------------------------- helpers

    static CollectionLineItemsDto body(Integer requestCode, CollectionLineItemsDto.LineItem... lines) {
        CollectionLineItemsDto body = new CollectionLineItemsDto();
        body.setRequestCode(requestCode);
        body.setPatient(patient());
        body.setSpecimen(specimen());
        body.setLineItems(new ArrayList<>(List.of(lines)));
        return body;
    }

    /** Patient Criteria as the form sends them by default plus an age range and a disease. */
    static CollectionRequirementsDto.Patient patient() {
        CollectionRequirementsDto.Patient p = new CollectionRequirementsDto.Patient();
        p.setMinAge(18);
        p.setMaxAge(65);
        p.setAgeUnit(RequirementTimeUnit.YEARS);
        p.setEthnicity("HISPANIC_OR_LATINO");
        p.setSex(SexCriterion.UNKNOWN);
        p.setRace("ASIAN");
        p.setUniquePatientsRequired(YesNoChoice.NO);
        p.setDiseaseStage("UNKNOWN");
        p.setPrimaryDisease("  Rare Disease Typed By Hand ");
        return p;
    }

    /** Specimen Criteria with the form's defaults (Yes, Any, Years, No, Any, No, No, Any). */
    static CollectionLineItemsDto.SpecimenCriteria specimen() {
        CollectionLineItemsDto.SpecimenCriteria s = new CollectionLineItemsDto.SpecimenCriteria();
        s.setExUsAcceptable(YesNoChoice.YES);
        s.setHistology("Any");
        s.setCollectedWithinUnit(RequirementTimeUnit.YEARS);
        s.setPrimaryTissueSiteRequired(YesNoChoice.NO);
        s.setTumorType("ANY");
        s.setNormalAdjacentRequired(YesNoChoice.NO);
        s.setMetastaticSiteRequired(YesNoChoice.NO);
        s.setSupplierCertifications(new ArrayList<>(List.of("ANY")));
        return s;
    }

    static CollectionLineItemsDto.LineItem line(String productType, String description) {
        CollectionLineItemsDto.LineItem line = new CollectionLineItemsDto.LineItem();
        line.setProductType(productType);
        line.setDescription(description);
        return line;
    }

    static CollectionLineItemsDto.LineItem line(String productType, String description, String quantity, String price) {
        CollectionLineItemsDto.LineItem line = new CollectionLineItemsDto.LineItem();
        line.setProductType(productType);
        line.setDescription(description);
        line.setQuantity(dec(quantity));
        line.setUnitPrice(dec(price));
        return line;
    }

    private static SpecimenRequest request(Long id, int code) {
        SpecimenRequest r = new SpecimenRequest();
        r.setId(id);
        r.setRequestCode(code);
        return r;
    }

    private static CollectionLineItem stored(SpecimenRequest r, int number, String type, int qty, String price) {
        CollectionLineItem item = new CollectionLineItem();
        item.setRequest(r);
        item.setLineNumber(number);
        item.setProductType(type);
        item.setQuantity(qty);
        item.setUnitPrice(dec(price));
        // A line saved before pricing moved to proposals
        item.setLineTotal(BigDecimal.valueOf(qty).multiply(dec(price)).setScale(2));
        item.setCreatedByEmail("u@a.test");
        return item;
    }

    private static BigDecimal dec(String value) {
        return new BigDecimal(value);
    }
}
