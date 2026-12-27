package com.example.demo.service;

import com.example.demo.dto.CollectionLineItemsDto;
import com.example.demo.dto.CollectionRequirementsDto;
import com.example.demo.dto.SpecimenRequestCreate;
import com.example.demo.dto.SpecimenRequestResponse;
import com.example.demo.entity.CollectionRequirement;
import com.example.demo.entity.Organization;
import com.example.demo.entity.RequestStatus;
import com.example.demo.entity.SpecimenRequest;
import com.example.demo.entity.SpecimenType;
import com.example.demo.exception.InvalidFieldException;
import com.example.demo.exception.RequestNotCancellableException;
import com.example.demo.entity.Proposal;
import com.example.demo.repository.CollectionRequirementRepository;
import com.example.demo.repository.ProposalRepository;
import com.example.demo.repository.SpecimenRequestRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/** Specimen requests of one organization. Every method takes the organization from the session, never the client. */
@Service
public class SpecimenRequestService {

    private final SpecimenRequestRepository requestRepository;
    private final CollectionRequirementRepository requirementRepository;
    private final CollectionLineItemService lineItemService;
    private final ProposalRepository proposalRepository;

    public SpecimenRequestService(SpecimenRequestRepository requestRepository,
                                  CollectionRequirementRepository requirementRepository,
                                  CollectionLineItemService lineItemService,
                                  ProposalRepository proposalRepository) {
        this.requestRepository = requestRepository;
        this.requirementRepository = requirementRepository;
        this.lineItemService = lineItemService;
        this.proposalRepository = proposalRepository;
    }

    /**
     * Newest first. The pages filter, sort and count these in the browser, so one call serves the whole dashboard.
     * Each request carries either its line-item form (Patient Criteria and line items, null when none), which the
     * Request page shows read-only, or collection requirements saved with the earlier six-section form (null when
     * none).
     * Every query is scoped to the organization taken from the session.
     */
    @Transactional(readOnly = true)
    public List<SpecimenRequestResponse> listForOrganization(Long organizationId) {
        Map<Long, CollectionRequirementsDto> requirements = new HashMap<>();
        Map<Long, CollectionLineItemsDto.DataCriteria> dataCriteria = new HashMap<>();
        for (CollectionRequirement c : requirementRepository.findAllByOrganizationId(organizationId)) {
            requirements.put(c.getRequest().getId(), CollectionRequirementService.toDto(c));
            dataCriteria.put(c.getRequest().getId(), CollectionLineItemService.toDataCriteria(c));
        }
        Map<Long, CollectionLineItemsDto> lineItems = lineItemService.listForOrganization(organizationId);
        // Each submitted proposal keeps its own amount; the request's own amounts are never replaced by a quote
        Map<Long, List<SpecimenRequestResponse.SubmittedProposal>> proposals = new HashMap<>();
        for (Proposal p : proposalRepository.findSubmittedForRequestsOfOrganization(organizationId)) {
            proposals.computeIfAbsent(p.getRequest().getId(), id -> new ArrayList<>())
                    .add(new SpecimenRequestResponse.SubmittedProposal(p.getId(), p.getCurrency(), p.getTotalAmount(),
                            p.getSubmittedAt(), p.getSubmittedByEmail()));
        }
        return requestRepository.findByOrganizationIdOrderByCreatedAtDesc(organizationId).stream()
                .map(request -> {
                    CollectionRequirementsDto criteria = requirements.get(request.getId());
                    CollectionLineItemsDto lines = lineItems.get(request.getId());
                    List<SpecimenRequestResponse.SubmittedProposal> submitted =
                            proposals.getOrDefault(request.getId(), List.of());
                    if (lines == null) {
                        return SpecimenRequestResponse.from(request, criteria, null, submitted);
                    }
                    // Line-item form: its Patient Criteria row belongs with the line items, not with the earlier form
                    lines.setPatient(criteria == null ? null : criteria.getPatient());
                    lines.setSpecimen(criteria == null ? null
                            : CollectionLineItemService.toSpecimenCriteria(criteria.getSpecimen()));
                    lines.setData(dataCriteria.get(request.getId()));
                    return SpecimenRequestResponse.from(request, null, lines, submitted);
                })
                .toList();
    }

    @Transactional
    public SpecimenRequestResponse create(Organization org, SpecimenRequestCreate body) {
        boolean isOther = body.getSpecimenType() == SpecimenType.OTHER;
        if (isOther && isBlank(body.getSpecimenTypeOther())) {
            throw new InvalidFieldException("specimenTypeOther", "Please describe the specimen type");
        }

        SpecimenRequest request = new SpecimenRequest();
        request.setOrganization(org);
        request.setSpecimenType(body.getSpecimenType());
        request.setSpecimenTypeOther(isOther ? body.getSpecimenTypeOther().trim() : null);
        request.setQuantity(body.getQuantity());
        request.setUnitPrice(body.getUnitPrice());
        request.setNotes(isBlank(body.getNotes()) ? null : body.getNotes().trim());
        request.setStatus(RequestStatus.PENDING);
        return SpecimenRequestResponse.from(requestRepository.save(request));
    }

    /** Empty if the request doesn't exist or belongs to another organization (the caller answers 404 for both). */
    @Transactional
    public Optional<SpecimenRequestResponse> cancel(Long organizationId, Long requestId) {
        return requestRepository.findByIdAndOrganizationId(requestId, organizationId).map(request -> {
            if (request.getStatus() != RequestStatus.PENDING) {
                throw new RequestNotCancellableException("Only pending requests can be cancelled.");
            }
            request.setStatus(RequestStatus.CANCELLED);
            // saveAndFlush so @PreUpdate sets updatedAt before the response is built
            return SpecimenRequestResponse.from(requestRepository.saveAndFlush(request));
        });
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
