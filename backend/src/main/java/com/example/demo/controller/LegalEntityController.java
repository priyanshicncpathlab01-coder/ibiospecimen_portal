package com.example.demo.controller;

import com.example.demo.dto.LegalEntityRequest;
import com.example.demo.entity.Organization;
import com.example.demo.service.LegalEntityService;
import com.example.demo.service.OrganizationService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Optional;

/**
 * Legal entities with billing addresses (Billing › Legal Entities). Under /api/billing/**, so CompanyRoleInterceptor
 * limits it to Company Admin and Billing Manager. Proposal creators read the list through GET /api/proposals/options.
 */
@RestController
@RequestMapping("/api/billing/legal-entities")
public class LegalEntityController {

    private final OrganizationService organizationService;
    private final LegalEntityService service;

    public LegalEntityController(OrganizationService organizationService, LegalEntityService service) {
        this.organizationService = organizationService;
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<?> list(Authentication auth) {
        Optional<Organization> org = organizationService.findVerifiedAccount(auth.getName());
        return org.<ResponseEntity<?>>map(o -> ResponseEntity.ok(service.list(o.getId()))).orElseGet(LegalEntityController::notAuthenticated);
    }

    @PostMapping
    public ResponseEntity<?> create(@Valid @RequestBody LegalEntityRequest body, Authentication auth) {
        Optional<Organization> org = organizationService.findVerifiedAccount(auth.getName());
        return org.<ResponseEntity<?>>map(o -> ResponseEntity.status(HttpStatus.CREATED).body(service.create(o, body)))
                .orElseGet(LegalEntityController::notAuthenticated);
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> update(@PathVariable Long id, @Valid @RequestBody LegalEntityRequest body, Authentication auth) {
        Optional<Organization> org = organizationService.findVerifiedAccount(auth.getName());
        if (org.isEmpty()) {
            return notAuthenticated();
        }
        return service.update(org.get().getId(), id, body).<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(LegalEntityController::notFound);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> delete(@PathVariable Long id, Authentication auth) {
        Optional<Organization> org = organizationService.findVerifiedAccount(auth.getName());
        if (org.isEmpty()) {
            return notAuthenticated();
        }
        return service.delete(org.get().getId(), id) ? ResponseEntity.noContent().build() : notFound();
    }

    private static ResponseEntity<?> notAuthenticated() {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Not authenticated"));
    }

    private static ResponseEntity<?> notFound() {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", "Legal entity not found"));
    }
}
