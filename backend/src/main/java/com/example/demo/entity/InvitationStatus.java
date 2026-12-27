package com.example.demo.entity;

/**
 * Invitation status. Only PENDING and ACCEPTED are stored: a PENDING invitation past its expiresAt is reported as
 * EXPIRED (see UserInvitation#effectiveStatus), so the status can never lag behind the clock.
 */
public enum InvitationStatus {
    PENDING,
    ACCEPTED,
    EXPIRED
}
