package com.example.demo.config;

import com.example.demo.entity.CompanyRole;
import com.example.demo.service.CompanyAccessService;
import com.example.demo.service.CompanyAccessService.CompanyPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import java.io.IOException;
import java.util.EnumSet;
import java.util.Optional;
import java.util.Set;

/**
 * Role checks for invited company users (Billing › Manage Users) on the existing company endpoints. The company owner
 * (the organization account) is a Company Admin and passes every check, so nothing changes for them.
 * Roles are read from the database on each request (CompanyAccessService), never from the session.
 *
 *  - /api/billing/**                  Company Admin, Billing Manager
 *  - PUT /api/organizations/me/profile Company Admin, Manager
 *  - changes under /api/requests/**    Company Admin, Manager, Request Manager
 *  - changes under /api/proposals/**   Company Admin, Manager, Request Manager (reading is open to every company user)
 *  - any other change                 everyone except Viewer (Viewers are read-only)
 *
 * /api/company/** enforces its own rules in CompanyUserService / UserInvitationService. Requests with no resolvable
 * account pass through, and the controllers answer them with 401 as before.
 */
@Component
public class CompanyRoleInterceptor implements HandlerInterceptor {

    private static final Set<CompanyRole> BILLING = EnumSet.of(CompanyRole.COMPANY_ADMIN, CompanyRole.BILLING_MANAGER);
    private static final Set<CompanyRole> PROFILE = EnumSet.of(CompanyRole.COMPANY_ADMIN, CompanyRole.MANAGER);
    private static final Set<CompanyRole> REQUESTS =
            EnumSet.of(CompanyRole.COMPANY_ADMIN, CompanyRole.MANAGER, CompanyRole.REQUEST_MANAGER);
    private static final Set<CompanyRole> NOT_VIEWER = EnumSet.complementOf(EnumSet.of(CompanyRole.VIEWER));
    private static final Set<String> SAFE_METHODS = Set.of("GET", "HEAD", "OPTIONS");

    private final CompanyAccessService accessService;

    public CompanyRoleInterceptor(CompanyAccessService accessService) {
        this.accessService = accessService;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws IOException {
        String path = request.getRequestURI().substring(request.getContextPath().length());
        Set<CompanyRole> allowed = allowedRoles(request.getMethod(), path);
        if (allowed == null) {
            return true;
        }
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || auth instanceof AnonymousAuthenticationToken) {
            return true;
        }
        Optional<CompanyPrincipal> principal = accessService.resolve(auth.getName());
        if (principal.isEmpty() || principal.get().owner() || allowed.contains(principal.get().role())) {
            return true;
        }
        response.setStatus(HttpStatus.FORBIDDEN.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        response.getWriter().write(
                "{\"message\":\"Your role doesn't allow this action. Ask your company admin for access.\",\"errors\":{}}");
        return false;
    }

    /** null = no company-role restriction for this request. */
    static Set<CompanyRole> allowedRoles(String method, String path) {
        boolean safe = SAFE_METHODS.contains(method.toUpperCase());
        if (path.startsWith("/api/auth/") || path.startsWith("/api/company/") || path.startsWith("/api/admin/")) {
            return null;
        }
        if (path.equals("/api/billing") || path.startsWith("/api/billing/")) {
            return BILLING;
        }
        if (safe) {
            return null;
        }
        if (path.equals("/api/organizations/me/profile")) {
            return PROFILE;
        }
        if (path.equals("/api/requests") || path.startsWith("/api/requests/")) {
            return REQUESTS;
        }
        if (path.equals("/api/proposals") || path.startsWith("/api/proposals/")) {
            return REQUESTS;
        }
        return NOT_VIEWER;
    }
}
