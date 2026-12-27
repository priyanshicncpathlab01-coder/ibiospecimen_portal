package com.example.demo.dto;

import com.example.demo.entity.AddressSnapshot;

/** An address as shown on a proposal. `name` is the company or legal entity name; any part may be null. */
public record AddressResponse(String name, String street, String city, String state, String postalCode, String country) {

    public static AddressResponse from(AddressSnapshot a) {
        return a == null ? null : new AddressResponse(a.getName(), a.getStreet(), a.getCity(), a.getState(),
                a.getPostalCode(), a.getCountry());
    }
}
