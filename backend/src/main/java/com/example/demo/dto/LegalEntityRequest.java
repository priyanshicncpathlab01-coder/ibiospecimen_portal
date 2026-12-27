package com.example.demo.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

/** Body of POST and PUT /api/billing/legal-entities. The organization always comes from the session. */
@Getter
@Setter
public class LegalEntityRequest {

    @NotBlank(message = "Please enter the legal entity name")
    @Size(max = 200, message = "Keep this under 200 characters")
    private String legalName;

    @Valid
    @NotNull(message = "Please enter the billing address")
    private AddressDetails billingAddress;
}
