package com.example.demo;

import com.example.demo.config.CompanyRoleInterceptorAccess;
import com.example.demo.entity.CompanyRole;
import com.example.demo.entity.InvitationStatus;
import com.example.demo.entity.UserInvitation;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Plain unit tests (no Spring context or database) for Manage Users rules. */
class CompanyUsersUnitTests {

    @Test
    void pendingInvitationPastExpiryReadsAsExpired() {
        LocalDateTime now = LocalDateTime.now();
        UserInvitation inv = new UserInvitation();
        inv.setStatus(InvitationStatus.PENDING);

        inv.setExpiresAt(now.plusHours(1));
        assertEquals(InvitationStatus.PENDING, inv.effectiveStatus(now));

        inv.setExpiresAt(now);
        assertEquals(InvitationStatus.EXPIRED, inv.effectiveStatus(now));

        inv.setStatus(InvitationStatus.ACCEPTED);
        assertEquals(InvitationStatus.ACCEPTED, inv.effectiveStatus(now));
    }

    @Test
    void billingIsLimitedToAdminsAndBillingManagers() {
        Set<CompanyRole> get = CompanyRoleInterceptorAccess.allowed("GET", "/api/billing/bank-accounts");
        Set<CompanyRole> reveal = CompanyRoleInterceptorAccess.allowed("POST", "/api/billing/bank-accounts/4/reveal");
        for (Set<CompanyRole> allowed : new Set[]{get, reveal}) {
            assertTrue(allowed.contains(CompanyRole.COMPANY_ADMIN));
            assertTrue(allowed.contains(CompanyRole.BILLING_MANAGER));
            assertFalse(allowed.contains(CompanyRole.VIEWER));
            assertFalse(allowed.contains(CompanyRole.REQUEST_MANAGER));
            assertFalse(allowed.contains(CompanyRole.MANAGER));
        }
    }

    @Test
    void viewersAreReadOnlyAndRequestsNeedARequestRole() {
        assertNull(CompanyRoleInterceptorAccess.allowed("GET", "/api/requests"));
        Set<CompanyRole> createRequest = CompanyRoleInterceptorAccess.allowed("POST", "/api/requests");
        assertTrue(createRequest.contains(CompanyRole.REQUEST_MANAGER));
        assertFalse(createRequest.contains(CompanyRole.VIEWER));
        assertFalse(createRequest.contains(CompanyRole.BILLING_MANAGER));

        assertFalse(CompanyRoleInterceptorAccess.allowed("PUT", "/api/organizations/me/profile").contains(CompanyRole.VIEWER));
        assertFalse(CompanyRoleInterceptorAccess.allowed("POST", "/api/anything-else").contains(CompanyRole.VIEWER));
    }

    @Test
    void authCompanyAndAdminPathsAreNotRestrictedHere() {
        assertNull(CompanyRoleInterceptorAccess.allowed("POST", "/api/auth/logout"));
        assertNull(CompanyRoleInterceptorAccess.allowed("POST", "/api/company/invitations"));
        assertNull(CompanyRoleInterceptorAccess.allowed("POST", "/api/admin/organizations/1/approve"));
    }
}
