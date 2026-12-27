package com.example.demo.service;

import com.example.demo.entity.CompanyRole;
import com.example.demo.entity.CompanyUser;
import com.example.demo.entity.CompanyUserStatus;
import com.example.demo.entity.Organization;
import com.example.demo.repository.CompanyUserRepository;
import com.example.demo.repository.OrganizationRepository;
import org.springframework.stereotype.Service;

import java.util.Arrays;
import java.util.Locale;
import java.util.Optional;

/**
 * Works out which company the signed-in email acts for, and with which role. Read from the database on every call,
 * never from the session, so a role change or deactivation takes effect on the user's very next request.
 *
 * - The organization account (the person who registered the company) is its owner and always a COMPANY_ADMIN.
 * - A company user acts for their organization with their assigned role, while ACTIVE.
 * Either way the organization must be VERIFIED.
 */
@Service
public class CompanyAccessService {

    private static final String VERIFIED = "VERIFIED";

    private final OrganizationRepository organizationRepository;
    private final CompanyUserRepository companyUserRepository;

    public CompanyAccessService(OrganizationRepository organizationRepository,
                                CompanyUserRepository companyUserRepository) {
        this.organizationRepository = organizationRepository;
        this.companyUserRepository = companyUserRepository;
    }

    public Optional<CompanyPrincipal> resolve(String email) {
        String normalized = normalizeEmail(email);
        if (normalized.isEmpty()) {
            return Optional.empty();
        }
        Optional<Organization> org = organizationRepository.findByEmail(normalized);
        if (org.isPresent()) {
            return org.filter(o -> VERIFIED.equals(o.getStatus()))
                    .map(o -> new CompanyPrincipal(o, null, CompanyRole.COMPANY_ADMIN, o.getEmail()));
        }
        return companyUserRepository.findByEmail(normalized)
                .filter(user -> user.getStatus() == CompanyUserStatus.ACTIVE)
                .filter(user -> VERIFIED.equals(user.getOrganization().getStatus()))
                .map(user -> new CompanyPrincipal(user.getOrganization(), user, user.getRole(), user.getEmail()));
    }

    /** True if the email already identifies a portal account (an organization or a company user). */
    public boolean isRegistered(String email) {
        String normalized = normalizeEmail(email);
        return organizationRepository.existsByEmail(normalized) || companyUserRepository.existsByEmail(normalized);
    }

    static String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    /** `member` is null for the organization owner. */
    public record CompanyPrincipal(Organization organization, CompanyUser member, CompanyRole role, String email) {

        public boolean owner() {
            return member == null;
        }

        public Long organizationId() {
            return organization.getId();
        }

        public boolean hasAnyRole(CompanyRole... roles) {
            return Arrays.asList(roles).contains(role);
        }
    }
}
