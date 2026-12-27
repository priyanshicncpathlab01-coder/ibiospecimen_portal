package com.example.demo.service;

import com.example.demo.dto.AdminOrganizationResponse;
import com.example.demo.dto.CompanyProfileResponse;
import com.example.demo.dto.OrganizationDetails;
import com.example.demo.dto.OrganizationResponse;
import com.example.demo.dto.SignupRequest;
import com.example.demo.entity.Organization;
import com.example.demo.exception.EmailAlreadyExistsException;
import com.example.demo.exception.InvalidFieldException;
import com.example.demo.exception.PasswordMismatchException;
import com.example.demo.repository.OrganizationRepository;
import com.example.demo.service.CompanyAccessService.CompanyPrincipal;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

@Service
public class OrganizationService {

    private static final String DUPLICATE_EMAIL_MESSAGE = "An account with this email already exists.";

    private final OrganizationRepository organizationRepository;
    private final PasswordEncoder passwordEncoder;
    private final CompanyProfileService companyProfileService;
    private final CompanyAccessService companyAccessService;

    public OrganizationService(OrganizationRepository organizationRepository, PasswordEncoder passwordEncoder,
                               CompanyProfileService companyProfileService, CompanyAccessService companyAccessService) {
        this.organizationRepository = organizationRepository;
        this.passwordEncoder = passwordEncoder;
        this.companyProfileService = companyProfileService;
        this.companyAccessService = companyAccessService;
    }

    // Company users (Billing › Manage Users) sign in by email too, so an email is taken if either table has it
    public boolean isEmailAvailable(String email) {
        return !companyAccessService.isRegistered(email);
    }

    /**
     * The organization the signed-in account acts for, if it is still VERIFIED: the organization itself, or for an
     * ACTIVE company user, the organization they belong to. Read fresh on each call, so deactivation applies at once.
     */
    public Optional<Organization> findVerifiedAccount(String email) {
        return companyAccessService.resolve(email).map(CompanyPrincipal::organization);
    }

    @Transactional
    public OrganizationResponse signup(SignupRequest request) {
        String email = normalizeEmail(request.getEmail());

        if (!request.getPassword().equals(request.getConfirmPassword())) {
            throw new PasswordMismatchException("Passwords do not match");
        }

        OrganizationDetails orgDetails = request.getOrganization();
        boolean isOther = "OTHER".equals(orgDetails.getType());
        if (isOther && isBlank(orgDetails.getTypeOther())) {
            throw new InvalidFieldException("organization.typeOther", "Please describe your organization type");
        }

        companyProfileService.validate(request.getCompanyProfile(), "companyProfile.");

        if (companyAccessService.isRegistered(email)) {
            throw new EmailAlreadyExistsException(DUPLICATE_EMAIL_MESSAGE);
        }

        Organization org = new Organization();
        // Step 1
        org.setFirstName(request.getFirstName().trim());
        org.setLastName(request.getLastName().trim());
        org.setEmail(email);
        org.setPassword(passwordEncoder.encode(request.getPassword()));
        org.setPhoneNumber(request.getPhoneNumber());
        org.setAcceptedTerms(request.isAcceptedTerms());
        // Step 2
        org.setOrganizationName(orgDetails.getName().trim());
        org.setOrganizationType(orgDetails.getType());
        org.setOrganizationTypeOther(isOther ? orgDetails.getTypeOther().trim() : null);
        org.setWebsite(blankToNull(orgDetails.getWebsite()));
        org.setCountry(orgDetails.getCountry());
        org.setStateProvince(orgDetails.getStateProvince().trim());
        org.setCity(orgDetails.getCity().trim());
        org.setRegistrationNumber(blankToNull(orgDetails.getRegistrationNumber()));
        // Step 4
        org.setPurposes(String.join(",", request.getPurposes().stream().distinct().toList()));
        org.setStatus("PENDING");

        Organization saved;
        try {
            saved = organizationRepository.saveAndFlush(org);
        } catch (DataIntegrityViolationException ex) {
            // Two signups with the same email at the same moment: the unique column catches the second one
            throw new EmailAlreadyExistsException(DUPLICATE_EMAIL_MESSAGE);
        }

        // Step 3, in this same transaction: if it fails, the organization is rolled back too
        companyProfileService.save(saved, request.getCompanyProfile());
        return OrganizationResponse.from(saved);
    }

    /** Admin verification queue: organizations in the given statuses, oldest first, with their company details. */
    @Transactional(readOnly = true)
    public List<AdminOrganizationResponse> listForReview(List<String> statuses) {
        List<String> normalized = statuses.stream()
                .map(s -> s.trim().toUpperCase(Locale.ROOT))
                .filter(s -> !s.isEmpty())
                .toList();
        List<Organization> orgs = organizationRepository.findByStatusInOrderByCreatedAtAsc(normalized);
        Map<Long, CompanyProfileResponse> profiles =
                companyProfileService.findForOrganizations(orgs.stream().map(Organization::getId).toList());
        return orgs.stream()
                .map(org -> AdminOrganizationResponse.from(org, profiles.get(org.getId())))
                .toList();
    }

    private static String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private static String blankToNull(String value) {
        return isBlank(value) ? null : value.trim();
    }
}
