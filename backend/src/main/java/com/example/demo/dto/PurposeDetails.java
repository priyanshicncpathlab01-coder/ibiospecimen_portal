package com.example.demo.dto;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;

import java.util.List;

@Getter
@Setter
public class PurposeDetails {

    @NotBlank(message = "Primary purpose is required")
    private String primaryPurpose;

    private List<String> researchAreas;

    private String description;

    @AssertTrue(message = "You must agree to the terms")
    private boolean agreeToTerms;
}