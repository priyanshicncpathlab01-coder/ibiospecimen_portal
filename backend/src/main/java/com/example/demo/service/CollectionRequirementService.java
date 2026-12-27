package com.example.demo.service;

import com.example.demo.dto.CollectionRequirementsDto;
import com.example.demo.entity.AnnotationCategory;
import com.example.demo.entity.AnnotationRequirementItem;
import com.example.demo.entity.CollectionRequirement;
import com.example.demo.entity.RequirementTimeUnit;
import com.example.demo.entity.SpecimenRequest;
import com.example.demo.entity.SpecimenRequirementItem;
import com.example.demo.entity.SpecimenType;
import com.example.demo.entity.YesNoChoice;
import com.example.demo.exception.CollectionRequirementsConflictException;
import com.example.demo.exception.InvalidFieldException;
import com.example.demo.exception.SpecimenRequestNotFoundException;
import com.example.demo.repository.CollectionLineItemRepository;
import com.example.demo.repository.CollectionRequirementRepository;
import com.example.demo.repository.SpecimenRequestRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import static com.example.demo.service.CollectionRequirementOptions.*;

/**
 * Collection requirements of a specimen request. Every method first loads the request scoped to the caller's
 * organization (taken from the session by the controller), so one company can never read or change another's.
 * Role checks (who may change requests) are done by CompanyRoleInterceptor before these run.
 */
@Service
public class CollectionRequirementService {

    static final String REQUEST_NOT_FOUND = "Request not found";

    // Labels of SpecimenType as the dashboard shows them (src/utils/constants.js SPECIMEN_TYPES)
    private static final Map<String, SpecimenType> SPECIMEN_TYPE_LABELS = Map.of(
            "whole blood", SpecimenType.WHOLE_BLOOD, "serum", SpecimenType.SERUM, "plasma", SpecimenType.PLASMA,
            "tissue (ffpe block)", SpecimenType.FFPE_TISSUE, "tissue (fresh frozen)", SpecimenType.FROZEN_TISSUE,
            "urine", SpecimenType.URINE, "saliva", SpecimenType.SALIVA, "dna / rna", SpecimenType.DNA_RNA,
            "cell lines", SpecimenType.CELL_LINES);
    private static final int SPECIMEN_TYPE_OTHER_MAX = 120;

    private final SpecimenRequestRepository requestRepository;
    private final CollectionRequirementRepository requirementRepository;
    private final CollectionLineItemRepository lineItemRepository;

    public CollectionRequirementService(SpecimenRequestRepository requestRepository,
                                        CollectionRequirementRepository requirementRepository,
                                        CollectionLineItemRepository lineItemRepository) {
        this.requestRepository = requestRepository;
        this.requirementRepository = requirementRepository;
        this.lineItemRepository = lineItemRepository;
    }

    /** Empty when the request exists but nothing has been saved for it yet. */
    @Transactional(readOnly = true)
    public Optional<CollectionRequirementsDto> get(Long organizationId, Long requestId) {
        SpecimenRequest request = findRequest(organizationId, requestId);
        return requirementRepository.findByRequestId(request.getId()).map(CollectionRequirementService::toDto);
    }

    @Transactional
    public CollectionRequirementsDto create(Long organizationId, Long requestId, CollectionRequirementsDto body,
                                            String editorEmail) {
        SpecimenRequest request = findRequest(organizationId, requestId);
        if (lineItemRepository.existsByRequestId(request.getId())) {
            // Saved through the line-item form of Request › Collection Requirements; its line items are final
            throw new CollectionRequirementsConflictException(
                    "This request was saved with line items, which can't be changed here.");
        }
        if (requirementRepository.existsByRequestId(request.getId())) {
            throw new CollectionRequirementsConflictException(
                    "Collection requirements already exist for this request. Reload to edit them.");
        }
        validate(body);
        CollectionRequirement entity = new CollectionRequirement();
        entity.setRequest(request);
        apply(entity, body, editorEmail);
        try {
            return toDto(requirementRepository.saveAndFlush(entity));
        } catch (DataIntegrityViolationException e) {
            // Another save for the same request won the race (unique specimen_request_id)
            throw new CollectionRequirementsConflictException(
                    "Collection requirements already exist for this request. Reload to edit them.");
        }
    }

    /**
     * Specimen type and quantity for the request row: the matching dashboard type when there is a single specimen
     * entry named like one, otherwise "Other" with the entries' names; quantity = specimens per case, summed.
     */
    static void summarizeSpecimens(SpecimenRequest request, List<CollectionRequirementsDto.SpecimenItem> specimens) {
        summarizeTypes(request, specimens.stream().map(CollectionRequirementsDto.SpecimenItem::getSpecimenType).toList(),
                specimens.stream().mapToInt(CollectionRequirementsDto.SpecimenItem::getQuantityPerCase).sum());
    }

    /**
     * Fills the request row's specimen type and quantity from a list of type names (also used for the line items of
     * Request › Collection Requirements, see CollectionLineItemService, which passes no quantity).
     */
    static void summarizeTypes(SpecimenRequest request, List<String> typeNames, Integer totalQuantity) {
        List<String> names = typeNames.stream().map(String::trim).distinct().toList();
        SpecimenType type = names.size() == 1
                ? SPECIMEN_TYPE_LABELS.get(names.getFirst().toLowerCase(Locale.ROOT)) : null;
        if (type != null) {
            request.setSpecimenType(type);
            request.setSpecimenTypeOther(null);
        } else {
            String joined = String.join(", ", names);
            request.setSpecimenType(SpecimenType.OTHER);
            request.setSpecimenTypeOther(joined.length() <= SPECIMEN_TYPE_OTHER_MAX
                    ? joined : joined.substring(0, SPECIMEN_TYPE_OTHER_MAX - 1) + "…");
        }
        request.setQuantity(totalQuantity);
    }

    @Transactional
    public CollectionRequirementsDto update(Long organizationId, Long requestId, CollectionRequirementsDto body,
                                            String editorEmail) {
        SpecimenRequest request = findRequest(organizationId, requestId);
        if (lineItemRepository.existsByRequestId(request.getId())) {
            // Saved through the line-item form of Request › Collection Requirements; it is final
            throw new CollectionRequirementsConflictException(
                    "This request was saved with line items, which can't be changed here.");
        }
        CollectionRequirement entity = requirementRepository.findByRequestId(request.getId())
                .orElseThrow(() -> new SpecimenRequestNotFoundException(
                        "No collection requirements have been saved for this request yet."));
        if (body.getVersion() == null || !body.getVersion().equals(entity.getVersion())) {
            throw new CollectionRequirementsConflictException(
                    "Someone else changed these requirements since you opened them. Reload to see the latest version.");
        }
        validate(body);
        apply(entity, body, editorEmail);
        // saveAndFlush so @PreUpdate and @Version run before the response is built
        return toDto(requirementRepository.saveAndFlush(entity));
    }

    private SpecimenRequest findRequest(Long organizationId, Long requestId) {
        return requestRepository.findByIdAndOrganizationId(requestId, organizationId)
                .orElseThrow(() -> new SpecimenRequestNotFoundException(REQUEST_NOT_FOUND));
    }

    // ---------------------------------------------------------------- validation

    /** Cross-field rules the annotations on CollectionRequirementsDto can't express. Throws on the first problem. */
    static void validate(CollectionRequirementsDto body) {
        validatePatient(body.getPatient());

        CollectionRequirementsDto.Specimen s = body.getSpecimen();
        checkYesNo("specimen.exUsAcceptable", s.getExUsAcceptable());
        checkYesNo("specimen.primaryTissueSiteRequired", s.getPrimaryTissueSiteRequired());
        checkRange("specimen.collectedWithinMin", "specimen.collectedWithinMax", "specimen.collectedWithinUnit",
                s.getCollectedWithinMin(), s.getCollectedWithinMax(), s.getCollectedWithinUnit(), "collection period");
        if (s.getPrimaryTissueSiteRequired() == YesNoChoice.YES && isBlank(s.getPrimaryTissueSite())) {
            throw new InvalidFieldException("specimen.primaryTissueSite", "Please enter the primary tissue site");
        }
        checkOption("specimen.tumorType", s.getTumorType(), TUMOR_TYPES);
        validateCertifications(s.getSupplierCertifications());

        validateAnnotations(body.getData().getAnnotations());
    }

    /** Allowed certifications; "Not applicable" and "Any" each stand alone. Also used by the line-item form. */
    static void validateCertifications(List<String> values) {
        List<String> certifications = values == null ? List.of() : values;
        for (String certification : certifications) {
            checkOption("specimen.supplierCertifications", certification, CERTIFICATIONS);
        }
        boolean several = new HashSet<>(certifications).size() > 1;
        if (several && certifications.contains(CERTIFICATION_NOT_APPLICABLE)) {
            throw new InvalidFieldException("specimen.supplierCertifications",
                    "\"Not applicable\" can't be combined with other certifications");
        }
        if (several && certifications.contains(CERTIFICATION_ANY)) {
            throw new InvalidFieldException("specimen.supplierCertifications",
                    "\"Any\" can't be combined with other certifications");
        }
    }

    /** Cross-field rules of Patient Criteria; also used by the line-item form (CollectionLineItemService). */
    static void validatePatient(CollectionRequirementsDto.Patient p) {
        checkRange("patient.minAge", "patient.maxAge", "patient.ageUnit", p.getMinAge(), p.getMaxAge(), p.getAgeUnit(),
                "age range");
        checkOption("patient.ethnicity", p.getEthnicity(), ETHNICITIES);
        checkOption("patient.race", p.getRace(), RACES);
        checkOption("patient.diseaseStage", p.getDiseaseStage(), DISEASE_STAGES);
        checkYesNo("patient.uniquePatientsRequired", p.getUniquePatientsRequired());
    }

    private static void validateAnnotations(List<CollectionRequirementsDto.AnnotationItem> annotations) {
        Map<AnnotationCategory, Set<String>> seen = new HashMap<>();
        Map<AnnotationCategory, Integer> customCount = new HashMap<>();
        for (int i = 0; i < annotations.size(); i++) {
            CollectionRequirementsDto.AnnotationItem item = annotations.get(i);
            String key = item.getFieldName().trim().toLowerCase(Locale.ROOT);
            if (!seen.computeIfAbsent(item.getCategory(), c -> new HashSet<>()).add(key)) {
                throw new InvalidFieldException("data.annotations[" + i + "].fieldName",
                        "This field is already listed");
            }
            if (!isStandard(item.getCategory(), item.getFieldName())
                    && customCount.merge(item.getCategory(), 1, Integer::sum) > MAX_CUSTOM_ANNOTATIONS_PER_CATEGORY) {
                throw new InvalidFieldException("data.annotations",
                        "Add at most " + MAX_CUSTOM_ANNOTATIONS_PER_CATEGORY + " custom fields per category");
            }
        }
        STANDARD_ANNOTATIONS.forEach((category, names) -> {
            for (String name : names) {
                if (!seen.getOrDefault(category, Set.of()).contains(name.toLowerCase(Locale.ROOT))) {
                    throw new InvalidFieldException("data.annotations", "Choose a requirement for \"" + name + "\"");
                }
            }
        });
    }

    static void checkRange(String minField, String maxField, String unitField, Integer min, Integer max,
                           RequirementTimeUnit unit, String what) {
        if ((min != null || max != null) && unit == null) {
            throw new InvalidFieldException(unitField, "Choose a unit for the " + what);
        }
        if (min != null && max != null && min > max) {
            throw new InvalidFieldException(maxField, "Maximum must be greater than or equal to the minimum");
        }
        if (unit != null) {
            int limit = switch (unit) {
                case YEARS -> 150;
                case MONTHS -> 1800;
                case DAYS -> 54750;
            };
            if (min != null && min > limit) {
                throw new InvalidFieldException(minField, "Can't be more than " + limit);
            }
            if (max != null && max > limit) {
                throw new InvalidFieldException(maxField, "Can't be more than " + limit);
            }
        }
    }

    static void checkOption(String field, String value, Set<String> allowed) {
        if (value != null && !allowed.contains(value)) {
            throw new InvalidFieldException(field, "Please choose a value from the list");
        }
    }

    /** These questions need a real answer, so NOT_APPLICABLE is refused. */
    static void checkYesNo(String field, YesNoChoice value) {
        if (value == YesNoChoice.NOT_APPLICABLE) {
            throw new InvalidFieldException(field, "Please choose Yes or No");
        }
    }

    // ---------------------------------------------------------------- mapping

    /** Patient Criteria columns; also used by the line-item form (CollectionLineItemService). */
    static void applyPatient(CollectionRequirement e, CollectionRequirementsDto.Patient p) {
        e.setMinAge(p.getMinAge());
        e.setMaxAge(p.getMaxAge());
        e.setAgeUnit(p.getMinAge() == null && p.getMaxAge() == null ? null : p.getAgeUnit());
        e.setEthnicity(p.getEthnicity());
        e.setSex(p.getSex());
        e.setRace(p.getRace());
        e.setUniquePatientsRequired(p.getUniquePatientsRequired());
        e.setDiseaseStage(p.getDiseaseStage());
        e.setPrimaryDisease(p.getPrimaryDisease().trim());
        e.setPatientAdditionalInfo(text(p.getAdditionalInfo()));
    }

    private static void apply(CollectionRequirement e, CollectionRequirementsDto body, String editorEmail) {
        applyPatient(e, body.getPatient());

        CollectionRequirementsDto.Specimen s = body.getSpecimen();
        e.setExUsAcceptable(s.getExUsAcceptable());
        e.setHistology(text(s.getHistology()));
        e.setCollectedWithinMin(s.getCollectedWithinMin());
        e.setCollectedWithinMax(s.getCollectedWithinMax());
        e.setCollectedWithinUnit(s.getCollectedWithinMin() == null && s.getCollectedWithinMax() == null
                ? null : s.getCollectedWithinUnit());
        e.setPrimaryTissueSiteRequired(s.getPrimaryTissueSiteRequired());
        e.setPrimaryTissueSite(s.getPrimaryTissueSiteRequired() == YesNoChoice.YES ? text(s.getPrimaryTissueSite()) : null);
        e.setTumorType(s.getTumorType());
        e.setNormalAdjacentRequired(s.getNormalAdjacentRequired());
        e.setMetastaticSiteRequired(s.getMetastaticSiteRequired());
        // clear() + addAll keeps the managed collection, which Hibernate needs for @ElementCollection updates
        e.getSupplierCertifications().clear();
        if (s.getSupplierCertifications() != null) {
            e.getSupplierCertifications().addAll(new LinkedHashSet<>(s.getSupplierCertifications()));
        }
        e.getSpecimens().clear();
        for (CollectionRequirementsDto.SpecimenItem item : s.getSpecimens()) {
            e.getSpecimens().add(new SpecimenRequirementItem(
                    item.getSpecimenType().trim(), item.getQuantityPerCase(), text(item.getNotes())));
        }
        e.setSpecimenAdditionalInfo(text(s.getAdditionalInfo()));

        CollectionRequirementsDto.Data d = body.getData();
        e.getAnnotations().clear();
        for (CollectionRequirementsDto.AnnotationItem item : d.getAnnotations()) {
            String name = standardName(item.getCategory(), item.getFieldName());
            boolean custom = name == null;
            e.getAnnotations().add(new AnnotationRequirementItem(item.getCategory(),
                    custom ? item.getFieldName().trim() : name, item.getRequirement(), custom));
        }
        e.setDataAdditionalInfo(text(d.getAdditionalInfo()));

        CollectionRequirementsDto.Shipping sh = body.getShipping();
        e.setRequiredEquipment(text(sh.getRequiredEquipment()));
        e.setLabelRequirements(text(sh.getLabelRequirements()));
        e.setCollectionKitContents(text(sh.getCollectionKitContents()));
        e.setShippingKitContents(text(sh.getShippingKitContents()));
        e.setDeliveryDestination(sh.getDeliveryDestination().trim());

        CollectionRequirementsDto.Instructions in = body.getInstructions();
        e.setCollectionInstructions(text(in.getCollectionInstructions()));
        e.setProcessingInstructions(text(in.getProcessingInstructions()));
        e.setPackingShippingInstructions(text(in.getPackingShippingInstructions()));

        CollectionRequirementsDto.Terms t = body.getTerms();
        e.setChangeCancellationPolicy(text(t.getChangeCancellationPolicy()));
        e.setPartialCollectionPolicy(text(t.getPartialCollectionPolicy()));
        e.setShippingNotifications(text(t.getShippingNotifications()));
        e.setOtherDetails(text(t.getOtherDetails()));

        e.setUpdatedByEmail(editorEmail);
    }

    static CollectionRequirementsDto toDto(CollectionRequirement e) {
        CollectionRequirementsDto dto = new CollectionRequirementsDto();
        dto.setRequestId(e.getRequest().getId());
        dto.setRequestCode(e.getRequest().getRequestCode());
        dto.setVersion(e.getVersion());
        dto.setUpdatedByEmail(e.getUpdatedByEmail());
        dto.setCreatedAt(e.getCreatedAt());
        dto.setUpdatedAt(e.getUpdatedAt());
        dto.setPatient(toPatientDto(e));

        CollectionRequirementsDto.Specimen s = new CollectionRequirementsDto.Specimen();
        s.setExUsAcceptable(e.getExUsAcceptable());
        s.setHistology(e.getHistology());
        s.setCollectedWithinMin(e.getCollectedWithinMin());
        s.setCollectedWithinMax(e.getCollectedWithinMax());
        s.setCollectedWithinUnit(e.getCollectedWithinUnit());
        s.setPrimaryTissueSiteRequired(e.getPrimaryTissueSiteRequired());
        s.setPrimaryTissueSite(e.getPrimaryTissueSite());
        s.setTumorType(e.getTumorType());
        s.setNormalAdjacentRequired(e.getNormalAdjacentRequired());
        s.setMetastaticSiteRequired(e.getMetastaticSiteRequired());
        s.setSupplierCertifications(new ArrayList<>(e.getSupplierCertifications()));
        List<CollectionRequirementsDto.SpecimenItem> specimens = new ArrayList<>();
        for (SpecimenRequirementItem item : e.getSpecimens()) {
            CollectionRequirementsDto.SpecimenItem out = new CollectionRequirementsDto.SpecimenItem();
            out.setSpecimenType(item.getSpecimenType());
            out.setQuantityPerCase(item.getQuantityPerCase());
            out.setNotes(item.getNotes());
            specimens.add(out);
        }
        s.setSpecimens(specimens);
        s.setAdditionalInfo(e.getSpecimenAdditionalInfo());
        dto.setSpecimen(s);

        CollectionRequirementsDto.Data d = new CollectionRequirementsDto.Data();
        List<CollectionRequirementsDto.AnnotationItem> annotations = new ArrayList<>();
        for (AnnotationRequirementItem item : e.getAnnotations()) {
            CollectionRequirementsDto.AnnotationItem out = new CollectionRequirementsDto.AnnotationItem();
            out.setCategory(item.getCategory());
            out.setFieldName(item.getFieldName());
            out.setRequirement(item.getRequirement());
            out.setCustom(item.isCustom());
            annotations.add(out);
        }
        d.setAnnotations(annotations);
        d.setAdditionalInfo(e.getDataAdditionalInfo());
        dto.setData(d);

        CollectionRequirementsDto.Shipping sh = new CollectionRequirementsDto.Shipping();
        sh.setRequiredEquipment(e.getRequiredEquipment());
        sh.setLabelRequirements(e.getLabelRequirements());
        sh.setCollectionKitContents(e.getCollectionKitContents());
        sh.setShippingKitContents(e.getShippingKitContents());
        sh.setDeliveryDestination(e.getDeliveryDestination());
        dto.setShipping(sh);

        CollectionRequirementsDto.Instructions in = new CollectionRequirementsDto.Instructions();
        in.setCollectionInstructions(e.getCollectionInstructions());
        in.setProcessingInstructions(e.getProcessingInstructions());
        in.setPackingShippingInstructions(e.getPackingShippingInstructions());
        dto.setInstructions(in);

        CollectionRequirementsDto.Terms t = new CollectionRequirementsDto.Terms();
        t.setChangeCancellationPolicy(e.getChangeCancellationPolicy());
        t.setPartialCollectionPolicy(e.getPartialCollectionPolicy());
        t.setShippingNotifications(e.getShippingNotifications());
        t.setOtherDetails(e.getOtherDetails());
        dto.setTerms(t);
        return dto;
    }

    static CollectionRequirementsDto.Patient toPatientDto(CollectionRequirement e) {
        CollectionRequirementsDto.Patient p = new CollectionRequirementsDto.Patient();
        p.setMinAge(e.getMinAge());
        p.setMaxAge(e.getMaxAge());
        p.setAgeUnit(e.getAgeUnit());
        p.setEthnicity(e.getEthnicity());
        p.setSex(e.getSex());
        p.setRace(e.getRace());
        p.setUniquePatientsRequired(e.getUniquePatientsRequired());
        p.setDiseaseStage(e.getDiseaseStage());
        p.setPrimaryDisease(e.getPrimaryDisease());
        p.setAdditionalInfo(e.getPatientAdditionalInfo());
        return p;
    }

    /** The canonical spelling of a standard field, or null if the name is a custom field. */
    private static String standardName(AnnotationCategory category, String name) {
        String trimmed = name.trim();
        return STANDARD_ANNOTATIONS.getOrDefault(category, List.of()).stream()
                .filter(standard -> standard.equalsIgnoreCase(trimmed))
                .findFirst()
                .orElse(null);
    }

    private static boolean isStandard(AnnotationCategory category, String name) {
        return standardName(category, name) != null;
    }

    /** Trimmed, or null when blank, so empty optional fields are stored as NULL. */
    static String text(String value) {
        return isBlank(value) ? null : value.strip();
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
