package com.example.demo.repository;

import com.example.demo.entity.CompanyUser;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CompanyUserRepository extends JpaRepository<CompanyUser, Long> {

    boolean existsByEmail(String email);

    // Sign-in and per-request access checks need the organization too
    @EntityGraph(attributePaths = "organization")
    Optional<CompanyUser> findByEmail(String email);

    List<CompanyUser> findByOrganizationIdOrderByJoinedAtAsc(Long organizationId);

    // Always scoped to the caller's organization, so one company can't reach another's users by id
    Optional<CompanyUser> findByIdAndOrganizationId(Long id, Long organizationId);
}
