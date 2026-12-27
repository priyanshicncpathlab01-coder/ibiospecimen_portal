package com.example.demo.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

/** POST /api/company/invitations/preview. The token travels in the body, never in a URL the server logs. */
@Getter
@Setter
public class InvitationTokenRequest {

    @NotBlank(message = "Invitation link is missing")
    @Size(max = 100, message = "Invitation link is invalid")
    private String token;
}
