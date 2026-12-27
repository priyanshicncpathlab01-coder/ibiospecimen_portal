package com.example.demo.dto;

import com.example.demo.entity.CompanyRole;
import com.example.demo.entity.CompanyUser;
import com.example.demo.entity.CompanyUserStatus;
import com.example.demo.entity.InvitationStatus;
import com.example.demo.entity.Organization;

import java.time.LocalDateTime;

/**
 * A company user as shown on Manage Users. The owner row is the account that registered the company: it has no
 * company_users id and can't be edited or deactivated from here.
 */
public record CompanyUserResponse(
        Long id,
        boolean owner,
        String fullName,
        String email,
        CompanyRole role,
        InvitationStatus invitationStatus,
        CompanyUserStatus accountStatus,
        LocalDateTime joinedAt) {

    public static CompanyUserResponse owner(Organization org) {
        return new CompanyUserResponse(null, true, (org.getFirstName() + " " + org.getLastName()).trim(), org.getEmail(),
                CompanyRole.COMPANY_ADMIN, InvitationStatus.ACCEPTED, CompanyUserStatus.ACTIVE, org.getCreatedAt());
    }

    public static CompanyUserResponse from(CompanyUser user) {
        return new CompanyUserResponse(user.getId(), false, user.getFullName(), user.getEmail(), user.getRole(),
                InvitationStatus.ACCEPTED, user.getStatus(), user.getJoinedAt());
    }
}
