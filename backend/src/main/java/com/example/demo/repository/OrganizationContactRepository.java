package com.example.demo.repository;

import com.example.demo.entity.OrganizationContact;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface OrganizationContactRepository extends JpaRepository<OrganizationContact, Long> {

    List<OrganizationContact> findByOrganizationId(Long organizationId);

    List<OrganizationContact> findByOrganizationIdIn(Collection<Long> organizationIds);
}
