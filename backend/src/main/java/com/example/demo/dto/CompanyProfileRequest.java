package com.example.demo.dto;

import com.example.demo.entity.CompanyType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.util.List;

/**
 * "Company details & contacts". Sent nested as "companyProfile" in the signup body, and as the whole body of
 * PUT /api/organizations/me/profile. Mirrors buildCompanyProfilePayload() in src/utils/companyProfile.js.
 * Rules that span fields (year not in the future, "Other" text, contact pairs) are in CompanyProfileService.
 */
@Getter
@Setter
public class CompanyProfileRequest {

    // ---- Company details ----
    @NotBlank(message = "Full address is required")
    @Size(max = 500, message = "Keep the address under 500 characters")
    private String address;

    @Size(max = 32, message = "VAT ID must be at most 32 characters")
    private String vatId;

    @NotNull(message = "Year of foundation is required")
    @Min(value = 1800, message = "Enter a year from 1800 onwards")
    private Integer yearOfFoundation;

    @Size(max = 120, message = "Keep this under 120 characters")
    private String placeOfRegistration;

    @Size(max = 1000, message = "Keep this under 1000 characters")
    private String otherLocations;

    @NotNull(message = "Total number of employees is required")
    @Min(value = 1, message = "Enter a whole number of 1 or more")
    @Max(value = 10_000_000, message = "Enter a realistic number of employees")
    private Integer employeeCount;

    @NotEmpty(message = "Select at least one type of company")
    private List<@NotNull(message = "Select a valid type of company") CompanyType> companyTypes;

    // Required only when companyTypes contains OTHER
    @Size(max = 120, message = "Keep this under 120 characters")
    private String companyTypeOther;

    @NotBlank(message = "Products / services offered is required")
    @Size(max = 1000, message = "Keep this under 1000 characters")
    private String productsServices;

    // ---- Contact information ----
    @NotNull(message = "Contact information is required")
    @Valid
    private List<@NotNull(message = "Contact is required") @Valid ContactRequest> contacts;
}
