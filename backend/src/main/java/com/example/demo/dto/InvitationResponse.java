package com.example.demo.dto;

import com.example.demo.entity.CompanyRole;
import com.example.demo.entity.InvitationStatus;
import com.example.demo.entity.UserInvitation;

import java.time.LocalDateTime;

/** An invitation as shown on Manage Users. Never carries the token or its hash. */
public record InvitationResponse(
        Long id,
        String email,
        String fullName,
        CompanyRole role,
        String personalMessage,
        InvitationStatus status,
        LocalDateTime expiresAt,
        LocalDateTime lastSentAt,
        int sendCount,
        String invitedByEmail,
        LocalDateTime createdAt,
        LocalDateTime acceptedAt) {

    public static InvitationResponse from(UserInvitation inv, LocalDateTime now) {
        return new InvitationResponse(inv.getId(), inv.getEmail(), inv.getFullName(), inv.getRole(),
                inv.getPersonalMessage(), inv.effectiveStatus(now), inv.getExpiresAt(), inv.getLastSentAt(),
                inv.getSendCount(), inv.getInvitedByEmail(), inv.getCreatedAt(), inv.getAcceptedAt());
    }
}
