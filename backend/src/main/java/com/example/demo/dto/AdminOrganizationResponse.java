package com.example.demo.dto;

import com.example.demo.entity.Organization;

import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;

/**
 * One entry in the admin verification queue (GET /api/admin/organizations).
 * Field names match what src/pages/AdminVerificationsPage.jsx reads.
 */
public record AdminOrganizationResponse(
        Long id,
        String name,
        String type,
        String typeOther,
        String website,
        String country,
        String stateProvince,
        String city,
        String registrationNumber,
        List<String> purposes,
        String status,
        LocalDateTime createdAt,
        SubmittedBy submittedBy,
        // null for accounts created before the company details step existed
        CompanyProfileResponse companyProfile) {

    public record SubmittedBy(String firstName, String lastName, String email, String phoneNumber, boolean emailVerified) {
    }

    public static AdminOrganizationResponse from(Organization org, CompanyProfileResponse companyProfile) {
        return new AdminOrganizationResponse(
                org.getId(),
                org.getOrganizationName(),
                org.getOrganizationType(),
                org.getOrganizationTypeOther(),
                org.getWebsite(),
                org.getCountry(),
                org.getStateProvince(),
                org.getCity(),
                org.getRegistrationNumber(),
                org.getPurposes() == null || org.getPurposes().isBlank()
                        ? List.of()
                        : Arrays.asList(org.getPurposes().split(",")),
                org.getStatus(),
                org.getCreatedAt(),
                // There is no email-verification step yet, so no address has been verified
                new SubmittedBy(org.getFirstName(), org.getLastName(), org.getEmail(), org.getPhoneNumber(), false),
                companyProfile);
    }
}
