package com.example.demo.repository;

import com.example.demo.entity.CollectionRequirement;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface CollectionRequirementRepository extends JpaRepository<CollectionRequirement, Long> {

    // Callers pass the id of a request they have already confirmed belongs to the caller's organization
    Optional<CollectionRequirement> findByRequestId(Long requestId);

    boolean existsByRequestId(Long requestId);

    /**
     * Request › My Requests: every saved requirements row of one organization, with its request. The element
     * collections load in batches (@BatchSize on CollectionRequirement), not one query per row.
     */
    @Query("select c from CollectionRequirement c join fetch c.request r where r.organization.id = :organizationId")
    List<CollectionRequirement> findAllByOrganizationId(@Param("organizationId") Long organizationId);
}
