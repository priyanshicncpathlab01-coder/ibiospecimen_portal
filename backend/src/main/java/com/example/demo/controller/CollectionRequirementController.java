package com.example.demo.controller;

import com.example.demo.dto.CollectionLineItemsDto;
import com.example.demo.dto.CollectionRequirementsDto;
import com.example.demo.entity.Organization;
import com.example.demo.service.CollectionLineItemService;
import com.example.demo.service.CollectionRequirementService;
import com.example.demo.service.OrganizationService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.Optional;

/**
 * Collection requirements of one of the signed-in organization's specimen requests. As with SpecimenRequestController,
 * the organization always comes from the session; a request id of another company answers 404.
 * Any company user may read; POST/PUT need a request role (Company Admin, Manager, Request Manager), enforced by
 * CompanyRoleInterceptor for everything under /api/requests/**.
 *
 * POST /api/requests/collection-requirements (no request id) is the Request › Collection Requirements page: it creates
 * a new request under a Request ID reserved via POST /api/requests/request-ids, together with its line items
 * (CollectionLineItemService). The per-request endpoints below serve collection requirements saved with the earlier
 * six-section form, which are kept as they are.
 */
@RestController
@RequestMapping("/api/requests")
public class CollectionRequirementController {

    private static final String REQUIREMENTS_PATH = "/{requestId}/collection-requirements";

    private final OrganizationService organizationService;
    private final CollectionRequirementService requirementService;
    private final CollectionLineItemService lineItemService;

    public CollectionRequirementController(OrganizationService organizationService,
                                           CollectionRequirementService requirementService,
                                           CollectionLineItemService lineItemService) {
        this.organizationService = organizationService;
        this.requirementService = requirementService;
        this.lineItemService = lineItemService;
    }

    /**
     * POST /api/requests/collection-requirements → 201 with the saved request and line items (requestId, requestCode,
     * server-calculated line totals and grand total). 400 with errors.requestCode if the Request ID is missing or no
     * longer reserved for this user; 400 with errors.lineItems[i].* for invalid lines or mismatching totals.
     */
    @PostMapping("/collection-requirements")
    public ResponseEntity<?> createWithNewRequest(@Valid @RequestBody CollectionLineItemsDto body,
                                                  Authentication authentication) {
        Optional<Organization> account = organizationService.findVerifiedAccount(authentication.getName());
        if (account.isEmpty()) {
            return notAuthenticated();
        }
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(lineItemService.createWithNewRequest(account.get(), body, authentication.getName()));
    }

    /** GET → 200 with the saved requirements, 204 if none are saved yet, 404 if the request isn't this company's. */
    @GetMapping(REQUIREMENTS_PATH)
    public ResponseEntity<?> get(@PathVariable Long requestId, Authentication authentication) {
        Optional<Organization> account = organizationService.findVerifiedAccount(authentication.getName());
        if (account.isEmpty()) {
            return notAuthenticated();
        }
        return requirementService.get(account.get().getId(), requestId)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    /** POST → 201 with the saved requirements; 409 if the request already has some. */
    @PostMapping(REQUIREMENTS_PATH)
    public ResponseEntity<?> create(@PathVariable Long requestId, @Valid @RequestBody CollectionRequirementsDto body,
                                    Authentication authentication) {
        Optional<Organization> account = organizationService.findVerifiedAccount(authentication.getName());
        if (account.isEmpty()) {
            return notAuthenticated();
        }
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(requirementService.create(account.get().getId(), requestId, body, authentication.getName()));
    }

    /** PUT → 200 with the updated requirements; 404 if none saved yet, 409 if `version` is stale. */
    @PutMapping(REQUIREMENTS_PATH)
    public ResponseEntity<?> update(@PathVariable Long requestId, @Valid @RequestBody CollectionRequirementsDto body,
                                    Authentication authentication) {
        Optional<Organization> account = organizationService.findVerifiedAccount(authentication.getName());
        if (account.isEmpty()) {
            return notAuthenticated();
        }
        return ResponseEntity.ok(
                requirementService.update(account.get().getId(), requestId, body, authentication.getName()));
    }

    private static ResponseEntity<?> notAuthenticated() {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Not authenticated"));
    }
}
