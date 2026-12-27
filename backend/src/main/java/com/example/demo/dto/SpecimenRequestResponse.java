package com.example.demo.dto;

import com.example.demo.entity.RequestStatus;
import com.example.demo.entity.SpecimenRequest;
import com.example.demo.entity.SpecimenType;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/** A specimen request as read by the "All Company Requests" and Request › My Requests pages. */
public record SpecimenRequestResponse(
        Long id,
        // Display id: the three-digit Request ID (e.g. "583"), or REQ-0012 for requests created before Request IDs
        String requestNumber,
        // Three-digit Request ID, null for older requests
        Integer requestCode,
        SpecimenType specimenType,
        String specimenTypeOther,
        Integer quantity,
        // USD per sample; null when the company left it empty
        BigDecimal unitPrice,
        String notes,
        RequestStatus status,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        // The saved Collection Requirements (same shape as GET /api/requests/{id}/collection-requirements); null when
        // none are saved. Only filled by the list (GET /api/requests); create/cancel responses leave it null.
        CollectionRequirementsDto collectionRequirements,
        // Line items saved through Request › Collection Requirements (requestCode, lines in order, grand total); null
        // when the request has none. Only filled by the list (GET /api/requests).
        CollectionLineItemsDto collectionLineItems,
        // Submitted proposals against this request, each with its own Proposal ID and quoted amount (oldest first).
        // Empty when none has been submitted. Only filled by the list (GET /api/requests).
        List<SubmittedProposal> proposals) {

    /** One submitted proposal as the Request page shows it. totalAmount is the supplier's own quote. */
    public record SubmittedProposal(Long proposalId, String currency, BigDecimal totalAmount,
                                    LocalDateTime submittedAt, String submittedByEmail) {
    }

    public static SpecimenRequestResponse from(SpecimenRequest request) {
        return from(request, null, null, List.of());
    }

    public static SpecimenRequestResponse from(SpecimenRequest request, CollectionRequirementsDto collectionRequirements,
                                               CollectionLineItemsDto collectionLineItems) {
        return from(request, collectionRequirements, collectionLineItems, List.of());
    }

    public static SpecimenRequestResponse from(SpecimenRequest request, CollectionRequirementsDto collectionRequirements,
                                               CollectionLineItemsDto collectionLineItems,
                                               List<SubmittedProposal> proposals) {
        return new SpecimenRequestResponse(
                request.getId(),
                request.getRequestCode() != null
                        ? String.valueOf(request.getRequestCode())
                        : String.format("REQ-%04d", request.getId()),
                request.getRequestCode(),
                request.getSpecimenType(),
                request.getSpecimenTypeOther(),
                request.getQuantity(),
                request.getUnitPrice(),
                request.getNotes(),
                request.getStatus(),
                request.getCreatedAt(),
                request.getUpdatedAt(),
                collectionRequirements,
                collectionLineItems,
                proposals == null ? List.of() : proposals);
    }
}
