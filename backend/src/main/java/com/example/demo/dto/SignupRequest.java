package com.example.demo.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.util.List;

/**
 * Full 4-step signup body. Mirrors buildSignupPayload() in src/pages/SignupPage.jsx:
 * Step 1 fields are top-level, Step 2 is the nested "organization" object, Step 3 is the nested
 * "companyProfile" object, Step 4 is "purposes".
 */
@Getter
@Setter
public class SignupRequest {

    // ---- Step 1: Account ----
    @NotBlank(message = "First name is required")
    @Size(max = 80, message = "First name must be at most 80 characters")
    private String firstName;

    @NotBlank(message = "Last name is required")
    @Size(max = 80, message = "Last name must be at most 80 characters")
    private String lastName;

    @NotBlank(message = "Email address is required")
    @Email(message = "Enter a valid email address")
    @Size(max = 254, message = "Email address is too long")
    private String email;

    @NotBlank(message = "Password is required")
    @Size(min = 12, max = 128, message = "Password must be between 12 and 128 characters")
    @Pattern(
            regexp = "^(?=.*[A-Z])(?=.*[a-z])(?=.*\\d)(?=.*[^A-Za-z0-9]).*$",
            message = "Password does not meet all requirements")
    private String password;

    @NotBlank(message = "Please confirm your password")
    private String confirmPassword;

    // E.164 style, e.g. +919876543210 (built by toE164() on the frontend)
    @NotBlank(message = "Phone number is required")
    @Pattern(regexp = "^\\+\\d{5,18}$", message = "Enter a valid phone number")
    private String phoneNumber;

    @AssertTrue(message = "You must accept the Terms of Service and Privacy Policy")
    private boolean acceptedTerms;

    // ---- Step 2: Organization ----
    @NotNull(message = "Organization details are required")
    @Valid
    private OrganizationDetails organization;

    // ---- Step 3: Company details & contacts ----
    // Must arrive with signup: a PENDING account cannot sign in to add it later.
    @NotNull(message = "Company details are required")
    @Valid
    private CompanyProfileRequest companyProfile;

    // ---- Step 4: Purpose ----
    // Values must match ACCOUNT_PURPOSES in src/utils/constants.js
    @NotEmpty(message = "Select at least one option")
    private List<@Pattern(
            regexp = "PURCHASE_SPECIMENS|PROVIDE_SPECIMENS|OFFER_LAB_SERVICES|FIND_RESEARCH_PARTNERS|MANAGE_RESEARCH_PROJECTS",
            message = "Select a valid option") String> purposes;
}
