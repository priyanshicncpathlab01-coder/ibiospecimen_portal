package com.example.demo.repository;

import com.example.demo.entity.Proposal;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ProposalRepository extends JpaRepository<Proposal, Long> {

    List<Proposal> findByOrganizationIdOrderByUpdatedAtDesc(Long organizationId);

    Optional<Proposal> findByIdAndOrganizationId(Long id, Long organizationId);

    /** Request page: submitted proposals against the organization's requests, oldest first. Read-only. */
    @Query("select p from Proposal p join fetch p.request r where r.organization.id = :organizationId"
            + " and p.organization.id = :organizationId"
            + " and p.status = com.example.demo.entity.ProposalStatus.SUBMITTED order by p.submittedAt, p.id")
    List<Proposal> findSubmittedForRequestsOfOrganization(@Param("organizationId") Long organizationId);

    /** Before a legal entity is deleted: drafts lose the link, submitted proposals keep their billing address copy. */
    @Modifying
    @Query("update Proposal p set p.legalEntity = null where p.legalEntity.id = :legalEntityId")
    int clearLegalEntity(@Param("legalEntityId") Long legalEntityId);
}
