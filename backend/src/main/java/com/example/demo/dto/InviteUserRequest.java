package com.example.demo.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

/** POST /api/company/invitations. Mirrors the Invite New User form (src/components/companyUsers/InviteUserForm.jsx). */
@Getter
@Setter
public class InviteUserRequest {

    // Optional: the invitee can enter it when accepting
    @Size(max = 120, message = "Full name must be at most 120 characters")
    private String fullName;

    @NotBlank(message = "Email address is required")
    @Size(max = 254, message = "Email address is too long")
    @Email(message = "Enter a valid email address")
    @Pattern(regexp = "^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$", message = "Enter a valid email address")
    private String email;

    @NotBlank(message = "Select a user role")
    @Pattern(regexp = CompanyRoleRequest.ROLE_PATTERN, message = "Select a valid user role")
    private String role;

    @Size(max = 1000, message = "Personal message must be at most 1000 characters")
    private String personalMessage;
}
