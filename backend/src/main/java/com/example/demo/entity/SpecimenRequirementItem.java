package com.example.demo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** One row of the "Specimen Requirements" table. The same specimen type may appear more than once with other notes. */
@Embeddable
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class SpecimenRequirementItem {

    @Column(name = "specimen_type", nullable = false, length = 120)
    private String specimenType;

    @Column(name = "quantity_per_case", nullable = false)
    private Integer quantityPerCase;

    @Column(name = "notes", length = 1000)
    private String notes;
}
