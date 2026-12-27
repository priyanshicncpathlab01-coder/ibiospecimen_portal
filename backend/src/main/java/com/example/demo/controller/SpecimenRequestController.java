package com.example.demo.controller;

import com.example.demo.dto.SpecimenRequestCreate;
import com.example.demo.entity.Organization;
import com.example.demo.service.OrganizationService;
import com.example.demo.service.RequestIdService;
import com.example.demo.service.SpecimenRequestService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.Optional;

/**
 * Specimen requests of the signed-in organization. SecurityConfig requires a session for /api/requests/**,
 * and the organization always comes from that session, so no endpoint can address another company's data.
 */
@RestController
@RequestMapping("/api/requests")
public class SpecimenRequestController {

    private final OrganizationService organizationService;
    private final SpecimenRequestService requestService;
    private final RequestIdService requestIdService;

    public SpecimenRequestController(OrganizationService organizationService, SpecimenRequestService requestService,
                                     RequestIdService requestIdService) {
        this.organizationService = organizationService;
        this.requestService = requestService;
        this.requestIdService = requestIdService;
    }

    /** GET /api/requests → all of the company's requests, newest first. */
    @GetMapping
    public ResponseEntity<?> list(Authentication authentication) {
        Optional<Organization> account = organizationService.findVerifiedAccount(authentication.getName());
        if (account.isEmpty()) {
            return notAuthenticated();
        }
        return ResponseEntity.ok(requestService.listForOrganization(account.get().getId()));
    }

    /** POST /api/requests → 201 with the new request (status PENDING). */
    @PostMapping
    public ResponseEntity<?> create(@Valid @RequestBody SpecimenRequestCreate body, Authentication authentication) {
        Optional<Organization> account = organizationService.findVerifiedAccount(authentication.getName());
        if (account.isEmpty()) {
            return notAuthenticated();
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(requestService.create(account.get(), body));
    }

    /**
     * POST /api/requests/request-ids → 201 { requestCode: 583, expiresAt } — a unique three-digit Request ID reserved
     * for the signed-in user and company, to save a new request with. 409 when none is free.
     * Needs a request role (CompanyRoleInterceptor, like every change under /api/requests/**).
     */
    @PostMapping("/request-ids")
    public ResponseEntity<?> generateRequestId(Authentication authentication) {
        Optional<Organization> account = organizationService.findVerifiedAccount(authentication.getName());
        if (account.isEmpty()) {
            return notAuthenticated();
        }
        RequestIdService.Reservation reservation =
                requestIdService.reserve(account.get().getId(), authentication.getName());
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "requestCode", reservation.requestCode(),
                "expiresAt", reservation.expiresAt()));
    }

    /** POST /api/requests/{id}/cancel → the updated request; 404 if it isn't this company's, 409 if not PENDING. */
    @PostMapping("/{id}/cancel")
    public ResponseEntity<?> cancel(@PathVariable Long id, Authentication authentication) {
        Optional<Organization> account = organizationService.findVerifiedAccount(authentication.getName());
        if (account.isEmpty()) {
            return notAuthenticated();
        }
        return requestService.cancel(account.get().getId(), id)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body(Map.of("message", "Request not found")));
    }

    private static ResponseEntity<?> notAuthenticated() {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Not authenticated"));
    }
}
