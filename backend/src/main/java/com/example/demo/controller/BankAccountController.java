package com.example.demo.controller;

import com.example.demo.dto.BankAccountRequest;
import com.example.demo.entity.Organization;
import com.example.demo.service.BankAccountService;
import com.example.demo.service.OrganizationService;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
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
 * Bank accounts of the signed-in organization (Billing › Banking). SecurityConfig requires a session, only VERIFIED
 * company accounts get past findVerifiedAccount, and the organization always comes from the session, so no endpoint
 * can address another company's banking details. Responses carry only the last four characters of an account number.
 */
@RestController
@RequestMapping("/api/billing/bank-accounts")
public class BankAccountController {

    private final OrganizationService organizationService;
    private final BankAccountService bankAccountService;

    public BankAccountController(OrganizationService organizationService, BankAccountService bankAccountService) {
        this.organizationService = organizationService;
        this.bankAccountService = bankAccountService;
    }

    /** GET /api/billing/bank-accounts → { configured, accounts: [...] }. */
    @GetMapping
    public ResponseEntity<?> list(Authentication authentication) {
        Optional<Organization> account = organizationService.findVerifiedAccount(authentication.getName());
        if (account.isEmpty()) {
            return notAuthenticated();
        }
        return ResponseEntity.ok(bankAccountService.overview(account.get().getId()));
    }

    /** POST /api/billing/bank-accounts → 201 with the new account (status PENDING_VERIFICATION). */
    @PostMapping
    public ResponseEntity<?> create(@Valid @RequestBody BankAccountRequest body, Authentication authentication) {
        Optional<Organization> account = organizationService.findVerifiedAccount(authentication.getName());
        if (account.isEmpty()) {
            return notAuthenticated();
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(bankAccountService.create(account.get(), body));
    }

    /** PUT /api/billing/bank-accounts/{id} → the updated account; 404 if it isn't this company's. */
    @PutMapping("/{id}")
    public ResponseEntity<?> update(@PathVariable Long id, @Valid @RequestBody BankAccountRequest body,
                                    Authentication authentication) {
        Optional<Organization> account = organizationService.findVerifiedAccount(authentication.getName());
        if (account.isEmpty()) {
            return notAuthenticated();
        }
        return bankAccountService.update(account.get().getId(), id, body)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(BankAccountController::notFound);
    }

    /**
     * POST /api/billing/bank-accounts/{id}/reveal → { accountNumber } in full; 404 if it isn't this company's.
     * POST (not GET) so it needs the CSRF token and is never cached or prefetched; no-store keeps it out of caches.
     */
    @PostMapping("/{id}/reveal")
    public ResponseEntity<?> reveal(@PathVariable Long id, Authentication authentication) {
        Optional<Organization> account = organizationService.findVerifiedAccount(authentication.getName());
        if (account.isEmpty()) {
            return notAuthenticated();
        }
        return bankAccountService.reveal(account.get().getId(), id)
                .<ResponseEntity<?>>map(number -> ResponseEntity.ok()
                        .cacheControl(CacheControl.noStore())
                        .body(Map.of("accountNumber", number)))
                .orElseGet(BankAccountController::notFound);
    }

    /** DELETE /api/billing/bank-accounts/{id} → 204; 404 if it isn't this company's. */
    @DeleteMapping("/{id}")
    public ResponseEntity<?> delete(@PathVariable Long id, Authentication authentication) {
        Optional<Organization> account = organizationService.findVerifiedAccount(authentication.getName());
        if (account.isEmpty()) {
            return notAuthenticated();
        }
        return bankAccountService.delete(account.get().getId(), id)
                ? ResponseEntity.noContent().build()
                : notFound();
    }

    private static ResponseEntity<?> notAuthenticated() {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Not authenticated"));
    }

    private static ResponseEntity<?> notFound() {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", "Bank account not found"));
    }
}
