package com.example.demo.dto;

import com.example.demo.entity.SpecimenType;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

/** Body of POST /api/requests. Organization and status are never taken from the client. */
@Getter
@Setter
public class SpecimenRequestCreate {

    @NotNull(message = "Please choose a specimen or tissue type")
    private SpecimenType specimenType;

    // Required when specimenType is OTHER (checked in SpecimenRequestService)
    @Size(max = 120, message = "Keep this under 120 characters")
    private String specimenTypeOther;

    @NotNull(message = "Please enter a quantity")
    @Min(value = 1, message = "Quantity must be at least 1")
    @Max(value = 100000, message = "Quantity can't be more than 100,000")
    private Integer quantity;

    // Optional, in USD
    @DecimalMin(value = "0.00", message = "Unit price can't be negative")
    @Digits(integer = 10, fraction = 2, message = "Enter a price with up to 2 decimal places")
    private BigDecimal unitPrice;

    @Size(max = 1000, message = "Keep notes under 1000 characters")
    private String notes;
}
