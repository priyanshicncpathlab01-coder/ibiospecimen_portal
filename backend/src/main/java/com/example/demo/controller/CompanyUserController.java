package com.example.demo.controller;

import com.example.demo.dto.CompanyRoleRequest;
import com.example.demo.dto.CompanyUserStatusRequest;
import com.example.demo.entity.CompanyRole;
import com.example.demo.entity.CompanyUserStatus;
import com.example.demo.service.CompanyAccessService;
import com.example.demo.service.CompanyAccessService.CompanyPrincipal;
import com.example.demo.service.CompanyUserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.Optional;
import java.util.function.Function;

/**
 * Users of the signed-in company (Billing › Manage Users). SecurityConfig requires a session; the company and the
 * caller's role are resolved from that session's email on every request (never taken from the client), and the
 * service enforces who may do what.
 */
@RestController
@RequestMapping("/api/company/users")
public class CompanyUserController {

    private final CompanyAccessService accessService;
    private final CompanyUserService companyUserService;

    public CompanyUserController(CompanyAccessService accessService, CompanyUserService companyUserService) {
        this.accessService = accessService;
        this.companyUserService = companyUserService;
    }

    /** GET /api/company/users → { canManage, emailConfigured, currentUserEmail, users: [...] }. */
    @GetMapping
    public ResponseEntity<?> list(Authentication authentication) {
        return withPrincipal(authentication, p -> ResponseEntity.ok(companyUserService.overview(p)));
    }

    /** PATCH /api/company/users/{id}/role { role } → the updated user. Company Admins only. */
    @PatchMapping("/{id}/role")
    public ResponseEntity<?> updateRole(@PathVariable Long id, @Valid @RequestBody CompanyRoleRequest body,
                                        Authentication authentication) {
        return withPrincipal(authentication, p ->
                ResponseEntity.ok(companyUserService.updateRole(p, id, CompanyRole.valueOf(body.getRole()))));
    }

    /** PATCH /api/company/users/{id}/status { status: ACTIVE | INACTIVE } → the updated user. Company Admins only. */
    @PatchMapping("/{id}/status")
    public ResponseEntity<?> updateStatus(@PathVariable Long id, @Valid @RequestBody CompanyUserStatusRequest body,
                                          Authentication authentication) {
        return withPrincipal(authentication, p ->
                ResponseEntity.ok(companyUserService.updateStatus(p, id, CompanyUserStatus.valueOf(body.getStatus()))));
    }

    private ResponseEntity<?> withPrincipal(Authentication authentication,
                                            Function<CompanyPrincipal, ResponseEntity<?>> action) {
        Optional<CompanyPrincipal> principal = accessService.resolve(authentication.getName());
        return principal.<ResponseEntity<?>>map(action)
                .orElseGet(() -> ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Not authenticated")));
    }
}
