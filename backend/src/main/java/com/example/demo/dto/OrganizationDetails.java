package com.example.demo.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

/**
 * Step 2 (Organization). Mirrors the nested "organization" object built by
 * buildSignupPayload() in src/pages/SignupPage.jsx.
 */
@Getter
@Setter
public class OrganizationDetails {

    @NotBlank(message = "Organization name is required")
    @Size(max = 80, message = "Organization name must be at most 80 characters")
    private String name;

    // Values must match ORGANIZATION_TYPES in src/utils/constants.js
    @NotBlank(message = "Select your organization type")
    @Pattern(
            regexp = "PHARMACEUTICAL|BIOTECHNOLOGY|CRO|HOSPITAL|BIOBANK|LABORATORY|ACADEMIC|SPECIMEN_PROVIDER|OTHER",
            message = "Select a valid organization type")
    private String type;

    // Required only when type is OTHER (checked in OrganizationService)
    @Size(max = 120, message = "Keep this under 120 characters")
    private String typeOther;

    // Optional: empty allowed; "example.org" and "https://example.org" both allowed
    @Size(max = 255, message = "Website is too long")
    @Pattern(
            regexp = "^$|^(https?://)?[^\\s/]+\\.[^\\s]+$",
            message = "Enter a valid website, e.g. example.org")
    private String website;

    // ISO country code, e.g. IN, US
    @NotBlank(message = "Select a country")
    @Pattern(regexp = "^[A-Z]{2}$", message = "Select a valid country")
    private String country;

    @NotBlank(message = "State or province is required")
    @Size(max = 80, message = "State or province must be at most 80 characters")
    private String stateProvince;

    @NotBlank(message = "City is required")
    @Size(max = 80, message = "City must be at most 80 characters")
    private String city;

    @Size(max = 64, message = "Keep this under 64 characters")
    private String registrationNumber;
}