package com.example.demo.dto;

import com.example.demo.entity.CompanyType;
import com.example.demo.entity.ContactRole;
import com.example.demo.entity.OrganizationContact;
import com.example.demo.entity.OrganizationProfile;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;

/** Company details and contacts as read by the dashboard and the admin queue. */
public record CompanyProfileResponse(
        String address,
        String vatId,
        Integer yearOfFoundation,
        String placeOfRegistration,
        String otherLocations,
        Integer employeeCount,
        List<CompanyType> companyTypes,
        String companyTypeOther,
        String productsServices,
        // Only roles that were filled in, in ContactRole order
        List<Contact> contacts,
        LocalDateTime createdAt,
        LocalDateTime updatedAt) {

    public record Contact(ContactRole role, String name, String email) {
    }

    public static CompanyProfileResponse from(OrganizationProfile profile, List<OrganizationContact> contacts) {
        return new CompanyProfileResponse(
                profile.getAddress(),
                profile.getVatId(),
                profile.getYearOfFoundation(),
                profile.getPlaceOfRegistration(),
                profile.getOtherLocations(),
                profile.getEmployeeCount(),
                profile.getCompanyTypes().stream().sorted().toList(),
                profile.getCompanyTypeOther(),
                profile.getProductsServices(),
                contacts.stream()
                        .sorted(Comparator.comparing(OrganizationContact::getRole))
                        .map(c -> new Contact(c.getRole(), c.getName(), c.getEmail()))
                        .toList(),
                profile.getCreatedAt(),
                profile.getUpdatedAt());
    }
}
