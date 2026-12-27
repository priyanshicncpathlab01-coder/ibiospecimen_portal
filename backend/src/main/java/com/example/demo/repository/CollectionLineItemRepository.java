package com.example.demo.repository;

import com.example.demo.entity.CollectionLineItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface CollectionLineItemRepository extends JpaRepository<CollectionLineItem, Long> {

    /** Request page: every line item of one organization, grouped by request, in line order. Read-only. */
    @Query("select li from CollectionLineItem li join fetch li.request r "
            + "where r.organization.id = :organizationId order by r.id, li.lineNumber")
    List<CollectionLineItem> findAllByOrganizationId(@Param("organizationId") Long organizationId);

    /** Create Proposal: the lines of one request, in line order. Callers have already scoped the request. */
    List<CollectionLineItem> findByRequestIdOrderByLineNumberAsc(Long requestId);

    // Callers pass the id of a request they have already confirmed belongs to the caller's organization
    boolean existsByRequestId(Long requestId);
}
