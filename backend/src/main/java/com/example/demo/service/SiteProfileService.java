package com.example.demo.service;

import com.example.demo.dto.SiteProfileRequest;
import com.example.demo.dto.SiteProfileResponse;
import com.example.demo.entity.BusinessRole;
import com.example.demo.entity.CompanyUser;
import com.example.demo.entity.Organization;
import com.example.demo.exception.InvalidFieldException;
import com.example.demo.repository.CompanyUserRepository;
import com.example.demo.repository.OrganizationRepository;
import com.example.demo.service.CompanyAccessService.CompanyPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.ZoneId;
import java.util.Locale;
import java.util.Set;

/**
 * Site Profile: the signed-in person's own details. The account is always the one the session belongs to (the
 * organization owner or a company user), updated in place; it never creates a record, and never touches the email,
 * password, permission role or status.
 */
@Service
public class SiteProfileService {

    private static final Set<String> COUNTRY_CODES = Set.of(Locale.getISOCountries());
    private static final Set<String> TIME_ZONES = ZoneId.getAvailableZoneIds();
    // company_users.full_name holds "first last" in 120 characters
    private static final int FULL_NAME_MAX = 120;

    private final OrganizationRepository organizationRepository;
    private final CompanyUserRepository companyUserRepository;

    public SiteProfileService(OrganizationRepository organizationRepository,
                              CompanyUserRepository companyUserRepository) {
        this.organizationRepository = organizationRepository;
        this.companyUserRepository = companyUserRepository;
    }

    @Transactional(readOnly = true)
    public SiteProfileResponse get(CompanyPrincipal principal) {
        return principal.owner()
                ? SiteProfileResponse.of(loadOrganization(principal))
                : SiteProfileResponse.of(loadMember(principal));
    }

    @Transactional
    public SiteProfileResponse update(CompanyPrincipal principal, SiteProfileRequest request) {
        String firstName = request.getFirstName().trim();
        String lastName = request.getLastName().trim();
        String jobTitle = request.getJobTitle().trim();
        String phone = request.getPhoneNumber() == null ? "" : request.getPhoneNumber().trim();
        String country = request.getCountry();
        BusinessRole businessRole = parseBusinessRole(request.getBusinessRole());
        String timeZone = request.getTimeZone().trim();

        if (!COUNTRY_CODES.contains(country)) {
            throw new InvalidFieldException("country", "Select a valid country");
        }
        if (!TIME_ZONES.contains(timeZone)) {
            throw new InvalidFieldException("timeZone", "Select a valid time zone");
        }

        if (principal.owner()) {
            Organization org = loadOrganization(principal);
            org.setFirstName(firstName);
            org.setLastName(lastName);
            org.setJobTitle(jobTitle);
            // organizations.phone_number is NOT NULL (it was required at signup), so "no phone" is stored as ""
            org.setPhoneNumber(phone);
            org.setProfileCountry(country);
            org.setBusinessRole(businessRole);
            org.setTimeZone(timeZone);
            return SiteProfileResponse.of(organizationRepository.save(org));
        }

        String fullName = firstName + " " + lastName;
        if (fullName.length() > FULL_NAME_MAX) {
            throw new InvalidFieldException("lastName",
                    "First and last name together must be at most " + (FULL_NAME_MAX - 1) + " characters");
        }
        CompanyUser user = loadMember(principal);
        user.setFullName(fullName);
        user.setJobTitle(jobTitle);
        user.setPhoneNumber(phone.isEmpty() ? null : phone);
        user.setProfileCountry(country);
        user.setBusinessRole(businessRole);
        user.setTimeZone(timeZone);
        return SiteProfileResponse.of(companyUserRepository.save(user));
    }

    // Re-read inside the transaction, by the id resolved from the session (never an id from the client)
    private Organization loadOrganization(CompanyPrincipal principal) {
        return organizationRepository.findById(principal.organizationId())
                .orElseThrow(() -> new IllegalStateException("Signed-in organization no longer exists"));
    }

    private CompanyUser loadMember(CompanyPrincipal principal) {
        return companyUserRepository.findById(principal.member().getId())
                .orElseThrow(() -> new IllegalStateException("Signed-in company user no longer exists"));
    }

    private static BusinessRole parseBusinessRole(String value) {
        try {
            return BusinessRole.valueOf(value.trim());
        } catch (IllegalArgumentException e) {
            throw new InvalidFieldException("businessRole", "Select a valid role");
        }
    }
}
