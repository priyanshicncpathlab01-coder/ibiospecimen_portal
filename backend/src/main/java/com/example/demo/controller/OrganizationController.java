package com.example.demo.controller;

import com.example.demo.dto.CompanyProfileRequest;
import com.example.demo.dto.OrganizationResponse;
import com.example.demo.dto.SignupRequest;
import com.example.demo.entity.Organization;
import com.example.demo.service.AuthService;
import com.example.demo.service.CompanyProfileService;
import com.example.demo.service.OrganizationService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/organizations")
public class OrganizationController {

    private final OrganizationService organizationService;
    private final AuthService authService;
    private final CompanyProfileService companyProfileService;

    public OrganizationController(OrganizationService organizationService, AuthService authService,
                                  CompanyProfileService companyProfileService) {
        this.organizationService = organizationService;
        this.authService = authService;
        this.companyProfileService = companyProfileService;
    }

    @PostMapping("/signup")
    public ResponseEntity<OrganizationResponse> signup(@Valid @RequestBody SignupRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(organizationService.signup(request));
    }

    @GetMapping("/check-email")
    public Map<String, Boolean> checkEmail(@RequestParam String email) {
        return Map.of("available", organizationService.isEmailAvailable(email));
    }

    /**
     * Status for the signed-in user (read by the dashboard). Only VERIFIED accounts can hold a session,
     * and there is no separate email-verification step yet, so a session always means fully approved.
     */
    @GetMapping("/verification-status")
    public ResponseEntity<?> verificationStatus(Authentication authentication) {
        return authService.currentUser(authentication.getName())
                .<ResponseEntity<?>>map(user -> ResponseEntity.ok(Map.of(
                        "emailVerified", user.isAccessApproved(),
                        "organizationStatus", user.isAccessApproved() ? "APPROVED" : user.getStatus(),
                        "accessApproved", user.isAccessApproved())))
                .orElseGet(() -> ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                        .body(Map.of("message", "Not authenticated")));
    }

    /** Company details and contacts of the signed-in organization. 404 for accounts created before this step existed. */
    @GetMapping("/me/profile")
    public ResponseEntity<?> myProfile(Authentication authentication) {
        Optional<Organization> account = organizationService.findVerifiedAccount(authentication.getName());
        if (account.isEmpty()) {
            return notAuthenticated();
        }
        return companyProfileService.findForOrganization(account.get().getId())
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body(Map.of("message", "No company details on file")));
    }

    /** Creates or replaces the signed-in organization's company details and contacts. VERIFIED accounts only. */
    @PutMapping("/me/profile")
    public ResponseEntity<?> updateMyProfile(@Valid @RequestBody CompanyProfileRequest request,
                                             Authentication authentication) {
        Optional<Organization> account = organizationService.findVerifiedAccount(authentication.getName());
        if (account.isEmpty()) {
            return notAuthenticated();
        }
        companyProfileService.validate(request, "");
        return ResponseEntity.ok(companyProfileService.save(account.get(), request));
    }

    private static ResponseEntity<?> notAuthenticated() {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Not authenticated"));
    }
}
