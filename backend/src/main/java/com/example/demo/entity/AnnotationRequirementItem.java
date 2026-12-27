package com.example.demo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** One annotation field of "Data Criteria": a standard field or one the company added (custom = true). */
@Embeddable
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class AnnotationRequirementItem {

    @Enumerated(EnumType.STRING)
    @Column(name = "category", nullable = false, length = 20)
    private AnnotationCategory category;

    @Column(name = "field_name", nullable = false, length = 120)
    private String fieldName;

    @Enumerated(EnumType.STRING)
    @Column(name = "requirement", nullable = false, length = 20)
    private AnnotationRequirement requirement;

    @Column(name = "custom", nullable = false)
    private boolean custom;
}
