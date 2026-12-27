package com.example.demo.service;

import com.example.demo.dto.CollectionRequirementsDto;
import com.example.demo.dto.SpecimenRequestResponse;
import com.example.demo.entity.CollectionRequirement;
import com.example.demo.entity.RequestStatus;
import com.example.demo.entity.SpecimenRequest;
import com.example.demo.entity.SpecimenRequirementItem;
import com.example.demo.entity.SpecimenType;
import com.example.demo.repository.CollectionLineItemRepository;
import com.example.demo.repository.CollectionRequirementRepository;
import com.example.demo.repository.ProposalRepository;
import com.example.demo.entity.CollectionLineItem;
import com.example.demo.entity.Organization;
import com.example.demo.entity.Proposal;
import com.example.demo.entity.ProposalStatus;
import com.example.demo.repository.SpecimenRequestRepository;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Plain unit tests (no database) for the request list that feeds Request › My Requests. */
class SpecimenRequestServiceTests {

    private static final long ORG = 7L;

    @Test
    void listAttachesTheFullSavedRequirementsToTheirRequest() {
        SpecimenRequestRepository requests = mock(SpecimenRequestRepository.class);
        CollectionRequirementRepository requirements = mock(CollectionRequirementRepository.class);
        LocalDateTime now = LocalDateTime.of(2026, 12, 10, 9, 0);
        SpecimenRequest saved = request(2L, 45678, now);
        SpecimenRequest legacy = request(1L, null, now.minusDays(1));

        CollectionRequirement c = new CollectionRequirement();
        c.setRequest(saved);
        c.setPrimaryDisease("Breast Cancer");
        c.setDeliveryDestination("United States");
        c.setOtherDetails("Ship on weekdays only");
        c.getSpecimens().add(new SpecimenRequirementItem("Plasma", 2, "EDTA tubes"));
        c.getSpecimens().add(new SpecimenRequirementItem("Serum", 1, null));
        c.getSupplierCertifications().add("CAP");

        when(requests.findByOrganizationIdOrderByCreatedAtDesc(ORG)).thenReturn(List.of(saved, legacy));
        when(requirements.findAllByOrganizationId(ORG)).thenReturn(List.of(c));

        CollectionLineItemRepository lineItems = mock(CollectionLineItemRepository.class);
        when(lineItems.findAllByOrganizationId(ORG)).thenReturn(List.of());
        List<SpecimenRequestResponse> list = new SpecimenRequestService(requests, requirements,
                new CollectionLineItemService(requests, lineItems, requirements, null), mock(ProposalRepository.class))
                .listForOrganization(ORG);

        SpecimenRequestResponse row = list.get(0);
        assertEquals("45678", row.requestNumber(), "five-digit and longer Request IDs are shown as they are");
        CollectionRequirementsDto dto = row.collectionRequirements();
        assertEquals("Breast Cancer", dto.getPatient().getPrimaryDisease());
        assertEquals("United States", dto.getShipping().getDeliveryDestination());
        assertEquals("Ship on weekdays only", dto.getTerms().getOtherDetails());
        assertEquals(List.of("CAP"), dto.getSpecimen().getSupplierCertifications());
        assertEquals(2, dto.getSpecimen().getSpecimens().size());
        assertEquals("EDTA tubes", dto.getSpecimen().getSpecimens().get(0).getNotes());
        assertEquals(1, dto.getSpecimen().getSpecimens().get(1).getQuantityPerCase());

        assertEquals("REQ-0001", list.get(1).requestNumber());
        assertNull(list.get(1).collectionRequirements(), "no requirements saved, so not on My Requests");
        assertEquals(List.of(), row.proposals(), "no proposal submitted yet");
    }

    @Test
    void listAttachesEachSubmittedProposalWithItsOwnAmountAndKeepsTheRequestUnpriced() {
        SpecimenRequestRepository requests = mock(SpecimenRequestRepository.class);
        CollectionRequirementRepository requirements = mock(CollectionRequirementRepository.class);
        CollectionLineItemRepository lineItems = mock(CollectionLineItemRepository.class);
        ProposalRepository proposals = mock(ProposalRepository.class);
        LocalDateTime now = LocalDateTime.of(2026, 12, 22, 9, 0);
        SpecimenRequest quoted = request(2L, 583, now);
        quoted.setQuantity(null);
        SpecimenRequest awaiting = request(1L, 584, now.minusDays(1));
        awaiting.setQuantity(null);

        CollectionLineItem line = new CollectionLineItem();
        line.setRequest(quoted);
        line.setLineNumber(1);
        line.setProductType("Serum");
        line.setCreatedByEmail("requester@x.com");
        CollectionLineItem other = new CollectionLineItem();
        other.setRequest(awaiting);
        other.setLineNumber(1);
        other.setProductType("Plasma");
        other.setCreatedByEmail("requester@x.com");

        when(requests.findByOrganizationIdOrderByCreatedAtDesc(ORG)).thenReturn(List.of(quoted, awaiting));
        when(requirements.findAllByOrganizationId(ORG)).thenReturn(List.of());
        when(lineItems.findAllByOrganizationId(ORG)).thenReturn(List.of(line, other));
        when(proposals.findSubmittedForRequestsOfOrganization(ORG)).thenReturn(List.of(
                proposal(11L, quoted, "35.00", "a@x.com", now.plusHours(1)),
                proposal(12L, quoted, "49.00", "b@x.com", now.plusHours(2))));

        List<SpecimenRequestResponse> list = new SpecimenRequestService(requests, requirements,
                new CollectionLineItemService(requests, lineItems, requirements, null), proposals)
                .listForOrganization(ORG);

        SpecimenRequestResponse row = list.get(0);
        assertEquals(List.of(11L, 12L), row.proposals().stream().map(SpecimenRequestResponse.SubmittedProposal::proposalId).toList());
        assertEquals(new BigDecimal("35.00"), row.proposals().get(0).totalAmount());
        assertEquals(new BigDecimal("49.00"), row.proposals().get(1).totalAmount());
        assertNull(row.collectionLineItems().getGrandTotal(), "the request's own amount stays empty");
        assertNull(row.quantity());
        assertEquals(List.of(), list.get(1).proposals(), "awaiting a proposal");
    }

    private static Proposal proposal(Long id, SpecimenRequest request, String total, String email, LocalDateTime at) {
        Proposal p = new Proposal();
        p.setId(id);
        p.setOrganization(new Organization());
        p.setRequest(request);
        p.setStatus(ProposalStatus.SUBMITTED);
        p.setCurrency("USD");
        p.setTotalAmount(new BigDecimal(total));
        p.setSubmittedByEmail(email);
        p.setSubmittedAt(at);
        return p;
    }

    private static SpecimenRequest request(Long id, Integer code, LocalDateTime createdAt) {
        SpecimenRequest r = new SpecimenRequest();
        r.setId(id);
        r.setRequestCode(code);
        r.setSpecimenType(SpecimenType.OTHER);
        r.setSpecimenTypeOther("Plasma, Serum");
        r.setQuantity(3);
        r.setStatus(RequestStatus.PENDING);
        r.setCreatedAt(createdAt);
        r.setUpdatedAt(createdAt);
        return r;
    }
}
