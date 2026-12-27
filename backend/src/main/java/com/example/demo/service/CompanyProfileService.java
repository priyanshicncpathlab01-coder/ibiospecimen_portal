package com.example.demo.service;

import com.example.demo.dto.CompanyProfileRequest;
import com.example.demo.dto.CompanyProfileResponse;
import com.example.demo.dto.ContactRequest;
import com.example.demo.entity.CompanyType;
import com.example.demo.entity.ContactRole;
import com.example.demo.entity.Organization;
import com.example.demo.entity.OrganizationContact;
import com.example.demo.entity.OrganizationProfile;
import com.example.demo.exception.InvalidFieldException;
import com.example.demo.repository.OrganizationContactRepository;
import com.example.demo.repository.OrganizationProfileRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Year;
import java.util.Collection;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Company details (organization_profiles) and contacts (organization_contacts) for one organization. */
@Service
public class CompanyProfileService {

    private final OrganizationProfileRepository profileRepository;
    private final OrganizationContactRepository contactRepository;

    public CompanyProfileService(OrganizationProfileRepository profileRepository,
                                 OrganizationContactRepository contactRepository) {
        this.profileRepository = profileRepository;
        this.contactRepository = contactRepository;
    }

    /**
     * Rules the annotations on CompanyProfileRequest can't express. {@code prefix} is where the profile sits in the
     * request body ("companyProfile." on signup, "" on PUT), so the error key points at the field the user filled in.
     */
    public void validate(CompanyProfileRequest request, String prefix) {
        int currentYear = Year.now().getValue();
        if (request.getYearOfFoundation() > currentYear) {
            throw new InvalidFieldException(prefix + "yearOfFoundation",
                    "Enter a year between 1800 and " + currentYear);
        }

        if (request.getCompanyTypes().contains(CompanyType.OTHER) && isBlank(request.getCompanyTypeOther())) {
            throw new InvalidFieldException(prefix + "companyTypeOther", "Please specify the type of company");
        }

        Set<ContactRole> seen = EnumSet.noneOf(ContactRole.class);
        List<ContactRequest> contacts = request.getContacts();
        for (int i = 0; i < contacts.size(); i++) {
            ContactRequest contact = contacts.get(i);
            String path = prefix + "contacts[" + i + "].";
            if (!seen.add(contact.getRole())) {
                throw new InvalidFieldException(path + "role", "Each contact role can be listed only once");
            }

            boolean hasName = !isBlank(contact.getName());
            boolean hasEmail = !isBlank(contact.getEmail());
            if (contact.getRole() == ContactRole.MANAGING_DIRECTOR) {
                if (!hasName) throw new InvalidFieldException(path + "name", "Managing Director's name is required");
                if (!hasEmail) throw new InvalidFieldException(path + "email", "Managing Director's email is required");
            } else if (hasName && !hasEmail) {
                // Optional roles: both fields or neither
                throw new InvalidFieldException(path + "email", "Enter an email for this contact, or clear the name");
            } else if (hasEmail && !hasName) {
                throw new InvalidFieldException(path + "name", "Enter a name for this contact, or clear the email");
            }
        }

        if (!seen.contains(ContactRole.MANAGING_DIRECTOR)) {
            throw new InvalidFieldException(prefix + "contacts", "Managing Director's name and email are required");
        }
    }

    /**
     * Creates or replaces the organization's company details and contacts. Call {@link #validate} first.
     * Joins the caller's transaction, so on signup it commits or rolls back together with the organization.
     */
    @Transactional
    public CompanyProfileResponse save(Organization org, CompanyProfileRequest request) {
        OrganizationProfile profile = profileRepository.findByOrganizationId(org.getId()).orElseGet(() -> {
            OrganizationProfile created = new OrganizationProfile();
            created.setOrganization(org);
            return created;
        });

        boolean isOther = request.getCompanyTypes().contains(CompanyType.OTHER);
        profile.setAddress(request.getAddress().trim());
        profile.setVatId(blankToNull(request.getVatId()));
        profile.setYearOfFoundation(request.getYearOfFoundation());
        profile.setPlaceOfRegistration(blankToNull(request.getPlaceOfRegistration()));
        profile.setOtherLocations(blankToNull(request.getOtherLocations()));
        profile.setEmployeeCount(request.getEmployeeCount());
        // Clear and refill (not replace) the collection so Hibernate tracks the change
        profile.getCompanyTypes().clear();
        profile.getCompanyTypes().addAll(new HashSet<>(request.getCompanyTypes()));
        profile.setCompanyTypeOther(isOther ? request.getCompanyTypeOther().trim() : null);
        profile.setProductsServices(request.getProductsServices().trim());
        profile = profileRepository.save(profile);

        // Update rows in place by role. Deleting and re-inserting the same role in one flush would break the
        // unique (organization_id, role) constraint, because Hibernate runs inserts before deletes.
        Map<ContactRole, OrganizationContact> existing = contactRepository.findByOrganizationId(org.getId()).stream()
                .collect(Collectors.toMap(OrganizationContact::getRole, Function.identity()));
        Map<ContactRole, ContactRequest> submitted = new EnumMap<>(ContactRole.class);
        for (ContactRequest contact : request.getContacts()) {
            if (!isBlank(contact.getName()) && !isBlank(contact.getEmail())) {
                submitted.put(contact.getRole(), contact);
            }
        }

        for (ContactRole role : ContactRole.values()) {
            ContactRequest wanted = submitted.get(role);
            OrganizationContact row = existing.get(role);
            if (wanted == null) {
                if (row != null) contactRepository.delete(row);
                continue;
            }
            if (row == null) {
                row = new OrganizationContact();
                row.setOrganization(org);
                row.setRole(role);
            }
            row.setName(wanted.getName().trim());
            row.setEmail(wanted.getEmail().trim().toLowerCase(Locale.ROOT));
            contactRepository.save(row);
        }

        return CompanyProfileResponse.from(profile, contactRepository.findByOrganizationId(org.getId()));
    }

    @Transactional(readOnly = true)
    public Optional<CompanyProfileResponse> findForOrganization(Long organizationId) {
        return profileRepository.findByOrganizationId(organizationId)
                .map(profile -> CompanyProfileResponse.from(profile, contactRepository.findByOrganizationId(organizationId)));
    }

    /** Profiles for several organizations in two queries, keyed by organization id. Missing ids have no profile. */
    @Transactional(readOnly = true)
    public Map<Long, CompanyProfileResponse> findForOrganizations(Collection<Long> organizationIds) {
        if (organizationIds.isEmpty()) return Map.of();

        Map<Long, List<OrganizationContact>> contactsByOrg = contactRepository.findByOrganizationIdIn(organizationIds)
                .stream()
                .collect(Collectors.groupingBy(c -> c.getOrganization().getId()));
        return profileRepository.findByOrganizationIdIn(organizationIds).stream()
                .collect(Collectors.toMap(
                        p -> p.getOrganization().getId(),
                        p -> CompanyProfileResponse.from(p, contactsByOrg.getOrDefault(p.getOrganization().getId(), List.of()))));
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private static String blankToNull(String value) {
        return isBlank(value) ? null : value.trim();
    }
}
