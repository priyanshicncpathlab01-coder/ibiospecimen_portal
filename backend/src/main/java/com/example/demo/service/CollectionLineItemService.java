package com.example.demo.service;

import com.example.demo.dto.CollectionLineItemsDto;
import com.example.demo.dto.CollectionRequirementsDto;
import com.example.demo.entity.CollectionLineItem;
import com.example.demo.entity.CollectionRequirement;
import com.example.demo.entity.Organization;
import com.example.demo.entity.RequestStatus;
import com.example.demo.entity.SpecimenRequest;
import com.example.demo.entity.YesNoChoice;
import com.example.demo.exception.InvalidFieldException;
import com.example.demo.repository.CollectionLineItemRepository;
import com.example.demo.repository.CollectionRequirementRepository;
import com.example.demo.repository.SpecimenRequestRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;

/**
 * Request › Collection Requirements (line-item form). One save creates a new company request under the Request ID the
 * user reserved, its Patient Criteria and all of its line items, in a single transaction: if anything fails
 * (validation, a lost Request ID, a constraint), nothing is stored.
 *
 * Patient Criteria and Specimen Criteria reuse the earlier form's fields and rules and are stored in the request's
 * collection_requirements row (its existing patient and specimen columns and certifications table); the shipping,
 * instruction and terms columns of that row stay empty.
 *
 * A request carries product types and descriptions only: quantity, unit price and line totals are quoted by suppliers
 * in their proposals (ProposalService) and stored there, so they are not required here, values sent for them are
 * ignored and the line's columns stay empty. The server numbers the lines itself.
 * Role checks (who may create requests) are done by CompanyRoleInterceptor before this runs.
 */
@Service
public class CollectionLineItemService {

    static final int MONEY_SCALE = 2;

    private final SpecimenRequestRepository requestRepository;
    private final CollectionLineItemRepository lineItemRepository;
    private final CollectionRequirementRepository requirementRepository;
    private final RequestIdService requestIdService;

    public CollectionLineItemService(SpecimenRequestRepository requestRepository,
                                     CollectionLineItemRepository lineItemRepository,
                                     CollectionRequirementRepository requirementRepository,
                                     RequestIdService requestIdService) {
        this.requestRepository = requestRepository;
        this.lineItemRepository = lineItemRepository;
        this.requirementRepository = requirementRepository;
        this.requestIdService = requestIdService;
    }

    @Transactional
    public CollectionLineItemsDto createWithNewRequest(Organization organization, CollectionLineItemsDto body,
                                                       String editorEmail) {
        RequestIdService.checkFormat(body.getRequestCode());
        List<CollectionLineItemsDto.LineItem> items = body.getLineItems();
        validate(body);

        SpecimenRequest request = new SpecimenRequest();
        request.setOrganization(organization);
        request.setRequestCode(body.getRequestCode());
        // No quantity or price on the request: suppliers provide them in their proposals
        CollectionRequirementService.summarizeTypes(request,
                items.stream().map(CollectionLineItemsDto.LineItem::getProductType).toList(), null);
        request.setUnitPrice(null);
        request.setStatus(RequestStatus.PENDING);
        try {
            request = requestRepository.saveAndFlush(request);
        } catch (DataIntegrityViolationException e) {
            // UNIQUE request_code: the code already belongs to a saved request
            throw new InvalidFieldException("requestCode", RequestIdService.RESERVATION_LOST_MESSAGE);
        }
        requestIdService.claim(body.getRequestCode(), organization.getId(), editorEmail, request.getId());

        CollectionRequirement criteria = new CollectionRequirement();
        criteria.setRequest(request);
        CollectionRequirementService.applyPatient(criteria, body.getPatient());
        applySpecimen(criteria, body.getSpecimen());
        applyData(criteria, body.getData());
        criteria.setUpdatedByEmail(editorEmail);
        criteria = requirementRepository.saveAndFlush(criteria);

        List<CollectionLineItem> entities = new ArrayList<>();
        for (int i = 0; i < items.size(); i++) {
            CollectionLineItemsDto.LineItem item = items.get(i);
            CollectionLineItem entity = new CollectionLineItem();
            entity.setRequest(request);
            entity.setLineNumber(i + 1);
            entity.setProductType(item.getProductType().strip());
            entity.setDescription(item.getDescription() == null || item.getDescription().isBlank()
                    ? null : item.getDescription().strip());
            entity.setQuantity(null);
            entity.setUnitPrice(null);
            entity.setLineTotal(null);
            entity.setCreatedByEmail(editorEmail);
            entities.add(entity);
        }
        CollectionLineItemsDto saved = toDto(request, lineItemRepository.saveAllAndFlush(entities));
        saved.setPatient(CollectionRequirementService.toPatientDto(criteria));
        saved.setSpecimen(toSpecimenCriteria(criteria));
        saved.setData(toDataCriteria(criteria));
        return saved;
    }

    /** Line items of every request of the organization, keyed by request id, lines in order. Read-only. */
    @Transactional(readOnly = true)
    public Map<Long, CollectionLineItemsDto> listForOrganization(Long organizationId) {
        Map<Long, List<CollectionLineItem>> byRequest = new LinkedHashMap<>();
        for (CollectionLineItem item : lineItemRepository.findAllByOrganizationId(organizationId)) {
            byRequest.computeIfAbsent(item.getRequest().getId(), id -> new ArrayList<>()).add(item);
        }
        Map<Long, CollectionLineItemsDto> result = new LinkedHashMap<>();
        byRequest.forEach((id, items) -> result.put(id, toDto(items.getFirst().getRequest(), items)));
        return result;
    }

    // ---------------------------------------------------------------- validation and amounts

    /**
     * Rules the bean-validation annotations can't express: Patient Criteria as in the earlier form, with this form's
     * Sex choices; line numbers, when sent, must be 1..n in order. Quantity and prices are not checked: they are not
     * part of a request (see the class comment). Throws on the first problem.
     */
    static void validate(CollectionLineItemsDto body) {
        if (body.getPatient() == null) {
            throw new InvalidFieldException("patient", "Patient criteria are required");
        }
        CollectionRequirementService.validatePatient(body.getPatient());
        if (body.getPatient().getSex() != null
                && !CollectionRequirementOptions.LINE_ITEM_FORM_SEXES.contains(body.getPatient().getSex())) {
            throw new InvalidFieldException("patient.sex", "Please choose All, Male, Female or Unknown");
        }
        validateSpecimen(body.getSpecimen());

        List<CollectionLineItemsDto.LineItem> items = body.getLineItems();
        if (items == null || items.isEmpty()) {
            throw new InvalidFieldException("lineItems", "Add at least one line item");
        }
        for (int i = 0; i < items.size(); i++) {
            CollectionLineItemsDto.LineItem item = items.get(i);
            String path = "lineItems[" + i + "]";
            if (item.getLineItem() != null && item.getLineItem() != i + 1) {
                throw new InvalidFieldException(path + ".lineItem", "Line items must be numbered 1, 2, 3… in order");
            }
        }
    }

    /** Specimen Criteria: Yes/No answers (no "Not applicable"), known tumor type, tissue site on Yes, certifications. */
    static void validateSpecimen(CollectionLineItemsDto.SpecimenCriteria s) {
        if (s == null) {
            throw new InvalidFieldException("specimen", "Specimen criteria are required");
        }
        CollectionRequirementService.checkYesNo("specimen.exUsAcceptable", s.getExUsAcceptable());
        CollectionRequirementService.checkRange("specimen.collectedWithinLast", "specimen.collectedWithinLast",
                "specimen.collectedWithinUnit", null, s.getCollectedWithinLast(), s.getCollectedWithinUnit(),
                "collection period");
        CollectionRequirementService.checkYesNo("specimen.primaryTissueSiteRequired", s.getPrimaryTissueSiteRequired());
        if (s.getPrimaryTissueSiteRequired() == YesNoChoice.YES
                && CollectionRequirementService.text(s.getPrimaryTissueSite()) == null) {
            throw new InvalidFieldException("specimen.primaryTissueSite", "Please enter the primary tissue site");
        }
        CollectionRequirementService.checkOption("specimen.tumorType", s.getTumorType(),
                CollectionRequirementOptions.TUMOR_TYPES);
        CollectionRequirementService.checkYesNo("specimen.normalAdjacentRequired", s.getNormalAdjacentRequired());
        CollectionRequirementService.checkYesNo("specimen.metastaticSiteRequired", s.getMetastaticSiteRequired());
        CollectionRequirementService.validateCertifications(s.getSupplierCertifications());
    }

    /** Specimen Criteria → the existing specimen columns; the tissue site is only kept when it is required. */
    static void applySpecimen(CollectionRequirement e, CollectionLineItemsDto.SpecimenCriteria s) {
        e.setExUsAcceptable(s.getExUsAcceptable());
        e.setHistology(CollectionRequirementService.text(s.getHistology()));
        e.setCollectedWithinMin(null);
        e.setCollectedWithinMax(s.getCollectedWithinLast());
        e.setCollectedWithinUnit(s.getCollectedWithinUnit());
        e.setPrimaryTissueSiteRequired(s.getPrimaryTissueSiteRequired());
        e.setPrimaryTissueSite(s.getPrimaryTissueSiteRequired() == YesNoChoice.YES
                ? CollectionRequirementService.text(s.getPrimaryTissueSite()) : null);
        e.setTumorType(s.getTumorType());
        e.setNormalAdjacentRequired(s.getNormalAdjacentRequired());
        e.setMetastaticSiteRequired(s.getMetastaticSiteRequired());
        e.getSupplierCertifications().clear();
        e.getSupplierCertifications().addAll(new LinkedHashSet<>(s.getSupplierCertifications()));
    }

    static CollectionLineItemsDto.SpecimenCriteria toSpecimenCriteria(CollectionRequirement e) {
        CollectionLineItemsDto.SpecimenCriteria out = new CollectionLineItemsDto.SpecimenCriteria();
        out.setExUsAcceptable(e.getExUsAcceptable());
        out.setHistology(e.getHistology());
        out.setCollectedWithinLast(e.getCollectedWithinMax());
        out.setCollectedWithinUnit(e.getCollectedWithinUnit());
        out.setPrimaryTissueSiteRequired(e.getPrimaryTissueSiteRequired());
        out.setPrimaryTissueSite(e.getPrimaryTissueSite());
        out.setTumorType(e.getTumorType());
        out.setNormalAdjacentRequired(e.getNormalAdjacentRequired());
        out.setMetastaticSiteRequired(e.getMetastaticSiteRequired());
        out.setSupplierCertifications(new ArrayList<>(e.getSupplierCertifications()));
        return out;
    }

    /**
     * Specimen Criteria from the request's saved criteria (as the request list loads them); null when the request was
     * saved before the line-item form had this section.
     */
    static CollectionLineItemsDto.SpecimenCriteria toSpecimenCriteria(CollectionRequirementsDto.Specimen s) {
        if (s == null || s.getExUsAcceptable() == null) {
            return null;
        }
        CollectionLineItemsDto.SpecimenCriteria out = new CollectionLineItemsDto.SpecimenCriteria();
        out.setExUsAcceptable(s.getExUsAcceptable());
        out.setHistology(s.getHistology());
        out.setCollectedWithinLast(s.getCollectedWithinMax());
        out.setCollectedWithinUnit(s.getCollectedWithinUnit());
        out.setPrimaryTissueSiteRequired(s.getPrimaryTissueSiteRequired());
        out.setPrimaryTissueSite(s.getPrimaryTissueSite());
        out.setTumorType(s.getTumorType());
        out.setNormalAdjacentRequired(s.getNormalAdjacentRequired());
        out.setMetastaticSiteRequired(s.getMetastaticSiteRequired());
        out.setSupplierCertifications(new ArrayList<>(s.getSupplierCertifications()));
        return out;
    }

    /** Data Criteria → its columns; blank text is stored as NULL. Nothing is stored when the section wasn't sent. */
    static void applyData(CollectionRequirement e, CollectionLineItemsDto.DataCriteria d) {
        if (d == null) {
            return;
        }
        e.setAnnotationDiagnosis(CollectionRequirementService.text(d.getDiagnosis()));
        e.setAnnotationPatientAge(d.getPatientAge());
        e.setAnnotationPatientGender(CollectionRequirementService.text(d.getPatientGender()));
        e.setDataAdditionalInfo(CollectionRequirementService.text(d.getSpecimenAdditionalInfo()));
    }

    /** Saved Data Criteria of a request; null for a request saved with the earlier six-section form or without it. */
    static CollectionLineItemsDto.DataCriteria toDataCriteria(CollectionRequirement e) {
        if (e == null) {
            return null;
        }
        CollectionLineItemsDto.DataCriteria out = new CollectionLineItemsDto.DataCriteria();
        out.setDiagnosis(e.getAnnotationDiagnosis());
        out.setPatientAge(e.getAnnotationPatientAge());
        out.setPatientGender(e.getAnnotationPatientGender());
        out.setSpecimenAdditionalInfo(e.getDataAdditionalInfo());
        return out;
    }

    // ---------------------------------------------------------------- mapping

    static CollectionLineItemsDto toDto(SpecimenRequest request, List<CollectionLineItem> items) {
        CollectionLineItemsDto dto = new CollectionLineItemsDto();
        dto.setRequestId(request.getId());
        dto.setRequestCode(request.getRequestCode());
        dto.setCreatedAt(request.getCreatedAt());
        // Grand total only for requests saved with prices (earlier saves); null when any line has none
        BigDecimal grandTotal = BigDecimal.ZERO.setScale(MONEY_SCALE);
        List<CollectionLineItemsDto.LineItem> lines = new ArrayList<>();
        for (CollectionLineItem item : items) {
            CollectionLineItemsDto.LineItem out = new CollectionLineItemsDto.LineItem();
            out.setLineItem(item.getLineNumber());
            out.setProductType(item.getProductType());
            out.setDescription(item.getDescription());
            out.setQuantity(item.getQuantity() == null ? null : BigDecimal.valueOf(item.getQuantity()));
            out.setUnitPrice(item.getUnitPrice());
            out.setLineTotal(item.getLineTotal());
            lines.add(out);
            grandTotal = grandTotal == null || item.getLineTotal() == null ? null : grandTotal.add(item.getLineTotal());
            dto.setCreatedByEmail(item.getCreatedByEmail());
        }
        dto.setLineItems(lines);
        dto.setGrandTotal(grandTotal);
        return dto;
    }
}
