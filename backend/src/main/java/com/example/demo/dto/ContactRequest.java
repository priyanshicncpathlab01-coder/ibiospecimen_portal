package com.example.demo.dto;

import com.example.demo.entity.ContactRole;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

/**
 * One contact person. Name and email are not @NotBlank here: optional roles may be sent empty.
 * "Managing Director is required" and "fill both or neither" are checked in CompanyProfileService.
 */
@Getter
@Setter
public class ContactRequest {

    @NotNull(message = "Contact role is required")
    private ContactRole role;

    @Size(max = 120, message = "Name must be at most 120 characters")
    private String name;

    // @Email accepts an empty string, so an empty optional contact passes
    @Email(message = "Enter a valid email address")
    @Size(max = 254, message = "Email address is too long")
    private String email;

    public void setEmail(String email) {
        this.email = email == null ? null : email.trim();
    }
}
