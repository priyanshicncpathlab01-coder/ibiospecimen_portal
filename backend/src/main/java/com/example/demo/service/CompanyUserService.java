package com.example.demo.service;

import com.example.demo.dto.CompanyUserResponse;
import com.example.demo.dto.CompanyUsersOverviewResponse;
import com.example.demo.entity.CompanyRole;
import com.example.demo.entity.CompanyUser;
import com.example.demo.entity.CompanyUserStatus;
import com.example.demo.exception.CompanyUserException;
import com.example.demo.repository.CompanyUserRepository;
import com.example.demo.service.CompanyAccessService.CompanyPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/**
 * Users of the signed-in company (Billing › Manage Users). The company always comes from the CompanyPrincipal
 * (resolved from the session), and every lookup by id is scoped to it, so no call can reach another company's users.
 *
 * Company Admins and Managers can see the list; only Company Admins can change roles or account status.
 * The owner (the account that registered the company) can't be changed here, and nobody can change their own
 * role or status, so a company always keeps at least one admin.
 */
@Service
public class CompanyUserService {

    private final CompanyUserRepository companyUserRepository;
    private final InvitationEmailService emailService;

    public CompanyUserService(CompanyUserRepository companyUserRepository, InvitationEmailService emailService) {
        this.companyUserRepository = companyUserRepository;
        this.emailService = emailService;
    }

    @Transactional(readOnly = true)
    public CompanyUsersOverviewResponse overview(CompanyPrincipal principal) {
        requireCanView(principal);
        List<CompanyUserResponse> users = new ArrayList<>();
        users.add(CompanyUserResponse.owner(principal.organization()));
        companyUserRepository.findByOrganizationIdOrderByJoinedAtAsc(principal.organizationId()).stream()
                .map(CompanyUserResponse::from)
                .forEach(users::add);
        return new CompanyUsersOverviewResponse(isAdmin(principal), emailService.isConfigured(), principal.email(), users);
    }

    @Transactional
    public CompanyUserResponse updateRole(CompanyPrincipal principal, Long userId, CompanyRole role) {
        CompanyUser user = findManageable(principal, userId, "You can't change your own role.");
        user.setRole(role);
        return CompanyUserResponse.from(companyUserRepository.saveAndFlush(user));
    }

    @Transactional
    public CompanyUserResponse updateStatus(CompanyPrincipal principal, Long userId, CompanyUserStatus status) {
        CompanyUser user = findManageable(principal, userId, "You can't deactivate your own account.");
        user.setStatus(status);
        return CompanyUserResponse.from(companyUserRepository.saveAndFlush(user));
    }

    private CompanyUser findManageable(CompanyPrincipal principal, Long userId, String selfMessage) {
        requireAdmin(principal);
        CompanyUser user = companyUserRepository.findByIdAndOrganizationId(userId, principal.organizationId())
                .orElseThrow(() -> CompanyUserException.notFound("User not found"));
        if (!principal.owner() && Objects.equals(principal.member().getId(), user.getId())) {
            throw CompanyUserException.forbidden(selfMessage);
        }
        return user;
    }

    static boolean isAdmin(CompanyPrincipal principal) {
        return principal.hasAnyRole(CompanyRole.COMPANY_ADMIN);
    }

    static void requireAdmin(CompanyPrincipal principal) {
        if (!isAdmin(principal)) {
            throw CompanyUserException.forbidden("Only Company Admins can manage users and invitations.");
        }
    }

    static void requireCanView(CompanyPrincipal principal) {
        if (!principal.hasAnyRole(CompanyRole.COMPANY_ADMIN, CompanyRole.MANAGER)) {
            throw CompanyUserException.forbidden("Only Company Admins and Managers can view your company's users.");
        }
    }
}
