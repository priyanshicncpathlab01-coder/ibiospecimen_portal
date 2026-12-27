package com.example.demo.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

/** A postal address inside BankAccountRequest (beneficiary address and bank branch address). */
@Getter
@Setter
public class AddressDetails {

    @NotBlank(message = "Please enter the street address")
    @Size(max = 200, message = "Keep the street address under 200 characters")
    private String street;

    @NotBlank(message = "Please enter the city")
    @Size(max = 100, message = "Keep the city under 100 characters")
    private String city;

    @NotBlank(message = "Please enter the state or province")
    @Size(max = 100, message = "Keep this under 100 characters")
    private String state;

    @NotBlank(message = "Please enter the postal code")
    @Size(max = 20, message = "Keep the postal code under 20 characters")
    private String postalCode;

    @NotBlank(message = "Please choose a country")
    @Pattern(regexp = "^[A-Za-z]{2}$", message = "Please choose a country")
    private String country;
}
