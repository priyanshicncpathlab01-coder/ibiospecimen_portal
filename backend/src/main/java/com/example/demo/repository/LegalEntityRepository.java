package com.example.demo.repository;

import com.example.demo.entity.LegalEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface LegalEntityRepository extends JpaRepository<LegalEntity, Long> {

    List<LegalEntity> findByOrganizationIdOrderByLegalNameAsc(Long organizationId);

    Optional<LegalEntity> findByIdAndOrganizationId(Long id, Long organizationId);

    long countByOrganizationId(Long organizationId);
}
