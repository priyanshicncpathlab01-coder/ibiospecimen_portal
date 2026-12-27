package com.example.demo.dto;

import com.example.demo.entity.LegalEntity;

import java.time.LocalDateTime;

public record LegalEntityResponse(Long id, String legalName, AddressResponse billingAddress, LocalDateTime updatedAt) {

    public static LegalEntityResponse from(LegalEntity e) {
        return new LegalEntityResponse(e.getId(), e.getLegalName(),
                new AddressResponse(e.getLegalName(), e.getStreet(), e.getCity(), e.getState(), e.getPostalCode(),
                        e.getCountry()),
                e.getUpdatedAt());
    }
}
