package com.example.demo.repository;

import com.example.demo.entity.OrganizationProfile;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface OrganizationProfileRepository extends JpaRepository<OrganizationProfile, Long> {

    Optional<OrganizationProfile> findByOrganizationId(Long organizationId);

    List<OrganizationProfile> findByOrganizationIdIn(Collection<Long> organizationIds);
}
