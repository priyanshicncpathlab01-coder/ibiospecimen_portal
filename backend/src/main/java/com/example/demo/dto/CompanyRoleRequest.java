package com.example.demo.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Getter;
import lombok.Setter;

/** PATCH /api/company/users/{id}/role. */
@Getter
@Setter
public class CompanyRoleRequest {

    // Must list every CompanyRole value
    static final String ROLE_PATTERN = "COMPANY_ADMIN|MANAGER|REQUEST_MANAGER|BILLING_MANAGER|VIEWER";

    @NotBlank(message = "Select a user role")
    @Pattern(regexp = ROLE_PATTERN, message = "Select a valid user role")
    private String role;
}
