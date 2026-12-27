package com.example.demo.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

/** POST /api/company/invitations/accept. Password rules match signup (SignupRequest). */
@Getter
@Setter
public class AcceptInvitationRequest {

    @NotBlank(message = "Invitation link is missing")
    @Size(max = 100, message = "Invitation link is invalid")
    private String token;

    @NotBlank(message = "Full name is required")
    @Size(max = 120, message = "Full name must be at most 120 characters")
    private String fullName;

    @NotBlank(message = "Password is required")
    @Size(min = 12, max = 128, message = "Password must be between 12 and 128 characters")
    @Pattern(
            regexp = "^(?=.*[A-Z])(?=.*[a-z])(?=.*\\d)(?=.*[^A-Za-z0-9]).*$",
            message = "Password does not meet all requirements")
    private String password;

    @NotBlank(message = "Please confirm your password")
    private String confirmPassword;
}
