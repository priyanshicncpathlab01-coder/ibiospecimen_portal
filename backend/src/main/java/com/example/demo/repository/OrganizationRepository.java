package com.example.demo.repository;

import com.example.demo.entity.Organization;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface OrganizationRepository extends JpaRepository<Organization, Long> {

    boolean existsByEmail(String email);

    Optional<Organization> findByEmail(String email);

    List<Organization> findByStatusInOrderByCreatedAtAsc(Collection<String> statuses);
}
