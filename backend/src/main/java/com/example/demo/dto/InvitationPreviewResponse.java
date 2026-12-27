package com.example.demo.dto;

import com.example.demo.entity.CompanyRole;

import java.time.LocalDateTime;

/** What the accept-invitation page shows before the invitee sets a password. Only returned for a valid, unused link. */
public record InvitationPreviewResponse(
        String organizationName,
        String email,
        String fullName,
        CompanyRole role,
        LocalDateTime expiresAt) {
}
