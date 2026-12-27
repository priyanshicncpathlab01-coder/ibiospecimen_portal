package com.example.demo.repository;

import com.example.demo.entity.SpecimenRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;

import java.util.List;
import java.util.Optional;

public interface SpecimenRequestRepository extends JpaRepository<SpecimenRequest, Long> {

    List<SpecimenRequest> findByOrganizationIdOrderByCreatedAtDesc(Long organizationId);

    // Lookup is always scoped to the caller's organization, so one company can't reach another's request by id
    Optional<SpecimenRequest> findByIdAndOrganizationId(Long id, Long organizationId);

    /**
     * PENDING -> PROPOSAL_SUBMITTED when a proposal against the request is submitted. Only the status and updatedAt
     * change; any other status is left as it is. Returns the number of rows changed (0 or 1).
     */
    @Modifying(flushAutomatically = true)
    @Query("update SpecimenRequest r set r.status = com.example.demo.entity.RequestStatus.PROPOSAL_SUBMITTED,"
            + " r.updatedAt = :now where r.id = :id and r.status = com.example.demo.entity.RequestStatus.PENDING")
    int markProposalSubmitted(@Param("id") Long id, @Param("now") LocalDateTime now);
}
