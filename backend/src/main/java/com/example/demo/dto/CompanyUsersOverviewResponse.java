package com.example.demo.dto;

import java.util.List;

/**
 * GET /api/company/users. `canManage` is true for Company Admins (invite, edit roles, deactivate); `emailConfigured`
 * is false when the server has no outgoing email set up, so invitations can't be sent yet.
 */
public record CompanyUsersOverviewResponse(
        boolean canManage,
        boolean emailConfigured,
        String currentUserEmail,
        List<CompanyUserResponse> users) {
}
