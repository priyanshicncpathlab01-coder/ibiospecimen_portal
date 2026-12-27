package com.example.demo.service;

import com.example.demo.dto.LoginRequest;
import com.example.demo.dto.LoginResponse;
import com.example.demo.entity.CompanyUser;
import com.example.demo.entity.CompanyUserStatus;
import com.example.demo.entity.Organization;
import com.example.demo.repository.CompanyUserRepository;
import com.example.demo.repository.OrganizationRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class AuthService {

    /** Role name the frontend checks (ROLES.PLATFORM_ADMIN in src/utils/constants.js). */
    public static final String PLATFORM_ADMIN = "PLATFORM_ADMIN";

    private final OrganizationRepository organizationRepository;
    private final CompanyUserRepository companyUserRepository;
    private final CompanyAccessService companyAccessService;
    private final PasswordEncoder passwordEncoder;
    private final Set<String> adminEmails;

    public AuthService(OrganizationRepository organizationRepository,
                       CompanyUserRepository companyUserRepository,
                       CompanyAccessService companyAccessService,
                       PasswordEncoder passwordEncoder,
                       @Value("${app.admin-emails:}") List<String> adminEmails) {
        this.organizationRepository = organizationRepository;
        this.companyUserRepository = companyUserRepository;
        this.companyAccessService = companyAccessService;
        this.passwordEncoder = passwordEncoder;
        this.adminEmails = adminEmails.stream()
                .map(email -> email.trim().toLowerCase(Locale.ROOT))
                .filter(email -> !email.isEmpty())
                .collect(Collectors.toUnmodifiableSet());
    }

    public LoginResult login(LoginRequest request) {
        String email = request.getEmail().trim().toLowerCase();

        Organization org = organizationRepository.findByEmail(email).orElse(null);
        if (org == null) {
            // Not an organization account: maybe a team member who joined through an invitation
            return loginCompanyUser(email, request.getPassword());
        }

        // Email nahi mila ya password match nahi hua → same message (security ke liye)
        if (!passwordEncoder.matches(request.getPassword(), org.getPassword())) {
            return LoginResult.invalid();
        }

        // Account abhi review mein hai
        if (!"VERIFIED".equals(org.getStatus())) {
            return LoginResult.notApproved(org.getStatus());
        }

        return LoginResult.success(toResponse(org));
    }

    private LoginResult loginCompanyUser(String email, String password) {
        CompanyUser user = companyUserRepository.findByEmail(email).orElse(null);
        if (user == null || !passwordEncoder.matches(password, user.getPassword())) {
            return LoginResult.invalid();
        }
        // Checked only after the password, so the response doesn't reveal the state of an account to a guesser
        if (user.getStatus() != CompanyUserStatus.ACTIVE) {
            return LoginResult.deactivated();
        }
        String orgStatus = user.getOrganization().getStatus();
        if (!"VERIFIED".equals(orgStatus)) {
            return LoginResult.notApproved(orgStatus);
        }
        return LoginResult.success(new LoginResponse(user));
    }

    /**
     * Profile for an existing session. Empty if the account is gone, no longer verified, or (for a company user)
     * deactivated.
     */
    public Optional<LoginResponse> currentUser(String email) {
        Optional<Organization> org = organizationRepository.findByEmail(email);
        if (org.isPresent()) {
            return org.filter(o -> "VERIFIED".equals(o.getStatus())).map(this::toResponse);
        }
        return companyAccessService.resolve(email)
                .filter(principal -> !principal.owner())
                .map(principal -> new LoginResponse(principal.member()));
    }

    // Admins are listed in app.admin-emails (application.properties); there is no role column yet
    private LoginResponse toResponse(Organization org) {
        return new LoginResponse(org, adminEmails.contains(org.getEmail()) ? List.of(PLATFORM_ADMIN) : List.of());
    }

    public record LoginResult(Type type, LoginResponse user, String status) {
        public enum Type { SUCCESS, INVALID, NOT_APPROVED, DEACTIVATED }

        static LoginResult success(LoginResponse user) { return new LoginResult(Type.SUCCESS, user, null); }
        static LoginResult invalid() { return new LoginResult(Type.INVALID, null, null); }
        static LoginResult notApproved(String status) { return new LoginResult(Type.NOT_APPROVED, null, status); }
        static LoginResult deactivated() { return new LoginResult(Type.DEACTIVATED, null, null); }
    }
}
