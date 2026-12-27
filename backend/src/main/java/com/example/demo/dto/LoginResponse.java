package com.example.demo.dto;

import com.example.demo.entity.CompanyRole;
import com.example.demo.entity.CompanyUser;
import com.example.demo.entity.Organization;
import lombok.Getter;

import java.util.Arrays;
import java.util.List;

@Getter
public class LoginResponse {

    // The organization (company) id, for both the owner and invited company users
    private final Long id;
    private final String firstName;
    private final String lastName;
    private final String email;
    private final String organizationName;
    private final String status;
    // Shapes the frontend reads (src/utils/access.js, DashboardPage.jsx)
    private final boolean accessApproved;
    private final OrganizationInfo organization;
    private final List<String> purposes;
    // e.g. ["PLATFORM_ADMIN"]; empty for regular accounts
    private final List<String> roles;
    // Role inside the company (Billing › Manage Users). The owner is always COMPANY_ADMIN.
    private final CompanyRole companyRole;
    // True for the account that registered the company
    private final boolean companyOwner;

    /** The organization account itself (the company's owner). */
    public LoginResponse(Organization org, List<String> roles) {
        this(org, org.getFirstName(), org.getLastName(), org.getEmail(), roles, CompanyRole.COMPANY_ADMIN, true);
    }

    /** An invited company user, acting for their organization. */
    public LoginResponse(CompanyUser user) {
        this(user.getOrganization(), firstName(user.getFullName()), lastName(user.getFullName()), user.getEmail(),
                List.of(), user.getRole(), false);
    }

    private LoginResponse(Organization org, String firstName, String lastName, String email, List<String> roles,
                          CompanyRole companyRole, boolean companyOwner) {
        this.id = org.getId();
        this.firstName = firstName;
        this.lastName = lastName;
        this.email = email;
        this.organizationName = org.getOrganizationName();
        this.status = org.getStatus();
        this.accessApproved = "VERIFIED".equals(org.getStatus());
        this.organization = new OrganizationInfo(org.getOrganizationName(), org.getOrganizationType());
        this.purposes = org.getPurposes() == null || org.getPurposes().isBlank()
                ? List.of()
                : Arrays.asList(org.getPurposes().split(","));
        this.roles = List.copyOf(roles);
        this.companyRole = companyRole;
        this.companyOwner = companyOwner;
    }

    static String firstName(String fullName) {
        String trimmed = fullName == null ? "" : fullName.trim();
        int space = trimmed.indexOf(' ');
        return space < 0 ? trimmed : trimmed.substring(0, space);
    }

    static String lastName(String fullName) {
        String trimmed = fullName == null ? "" : fullName.trim();
        int space = trimmed.indexOf(' ');
        return space < 0 ? "" : trimmed.substring(space + 1).trim();
    }

    public record OrganizationInfo(String name, String type) {
    }
}
