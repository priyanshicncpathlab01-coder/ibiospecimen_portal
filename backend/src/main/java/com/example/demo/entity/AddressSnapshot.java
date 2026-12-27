package com.example.demo.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Copy of an address as it was when a proposal was saved, so a later change to the company profile or a legal entity
 * never rewrites a proposal that was already submitted. Column names are set by @AttributeOverrides on Proposal.
 */
@Embeddable
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class AddressSnapshot {

    @Column(length = 200)
    private String name;

    @Column(length = 500)
    private String street;

    @Column(length = 100)
    private String city;

    @Column(length = 100)
    private String state;

    @Column(length = 20)
    private String postalCode;

    // ISO 3166-1 alpha-2
    @Column(length = 2)
    private String country;
}
