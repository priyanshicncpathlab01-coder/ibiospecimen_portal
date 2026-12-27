package com.example.demo.controller;

import com.example.demo.dto.SiteProfileRequest;
import com.example.demo.service.CompanyAccessService;
import com.example.demo.service.CompanyAccessService.CompanyPrincipal;
import com.example.demo.service.SiteProfileService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.Optional;
import java.util.function.Function;

/**
 * Site Profile of the signed-in person. SecurityConfig requires a session (and CSRF on PUT); the account is resolved
 * from the session's email on every request, so a user can only ever read or update their own profile. Lives under
 * /api/auth/ next to /me: every role, Viewers included, may edit their own personal details.
 */
@RestController
@RequestMapping("/api/auth/profile")
public class SiteProfileController {

    private final CompanyAccessService accessService;
    private final SiteProfileService siteProfileService;

    public SiteProfileController(CompanyAccessService accessService, SiteProfileService siteProfileService) {
        this.accessService = accessService;
        this.siteProfileService = siteProfileService;
    }

    /** GET /api/auth/profile → { email, firstName, lastName, jobTitle, phoneNumber, country, businessRole, timeZone } */
    @GetMapping
    public ResponseEntity<?> get(Authentication authentication) {
        return withPrincipal(authentication, p -> ResponseEntity.ok(siteProfileService.get(p)));
    }

    /** PUT /api/auth/profile → the saved profile. */
    @PutMapping
    public ResponseEntity<?> update(@Valid @RequestBody SiteProfileRequest body, Authentication authentication) {
        return withPrincipal(authentication, p -> ResponseEntity.ok(siteProfileService.update(p, body)));
    }

    private ResponseEntity<?> withPrincipal(Authentication authentication,
                                            Function<CompanyPrincipal, ResponseEntity<?>> action) {
        Optional<CompanyPrincipal> principal = accessService.resolve(authentication.getName());
        return principal.<ResponseEntity<?>>map(action)
                .orElseGet(() -> ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Not authenticated")));
    }
}
