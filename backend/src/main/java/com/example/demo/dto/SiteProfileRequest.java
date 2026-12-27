package com.example.demo.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

/**
 * PUT /api/auth/profile body. Email and permission roles are deliberately absent: the email is the sign-in identity and
 * permissions are managed in Billing › Manage Users, so any such properties a client sends are ignored.
 */
@Getter
@Setter
public class SiteProfileRequest {

    @NotBlank(message = "First name is required")
    @Size(max = 80, message = "First name must be at most 80 characters")
    private String firstName;

    @NotBlank(message = "Last name is required")
    @Size(max = 80, message = "Last name must be at most 80 characters")
    private String lastName;

    @NotBlank(message = "Job title is required")
    @Size(max = 120, message = "Job title must be at most 120 characters")
    private String jobTitle;

    // Optional. E.164 style, e.g. +919876543210 (same rule as signup)
    @Pattern(regexp = "^$|^\\+\\d{5,18}$", message = "Enter a valid phone number with country code, e.g. +91 98765 43210")
    private String phoneNumber;

    @NotBlank(message = "Country is required")
    @Pattern(regexp = "^[A-Z]{2}$", message = "Select a valid country")
    private String country;

    // Checked against BusinessRole in SiteProfileService
    @NotBlank(message = "Role is required")
    private String businessRole;

    // Checked against the IANA zone ids in SiteProfileService
    @NotBlank(message = "Time zone is required")
    @Size(max = 64, message = "Select a valid time zone")
    private String timeZone;
}
