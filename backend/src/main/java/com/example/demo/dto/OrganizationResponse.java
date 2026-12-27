package com.example.demo.dto;

import com.example.demo.entity.Organization;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;

/**
 * What the API returns after signup. Deliberately has no password field.
 */
@Getter
@Setter
public class OrganizationResponse {

    private Long id;
    private String firstName;
    private String lastName;
    private String email;
    private String phoneNumber;
    private String organizationName;
    private String organizationType;
    private String organizationTypeOther;
    private String website;
    private String country;
    private String stateProvince;
    private String city;
    private String registrationNumber;
    private List<String> purposes;
    private String status;
    private LocalDateTime createdAt;

    public static OrganizationResponse from(Organization org) {
        OrganizationResponse res = new OrganizationResponse();
        res.setId(org.getId());
        res.setFirstName(org.getFirstName());
        res.setLastName(org.getLastName());
        res.setEmail(org.getEmail());
        res.setPhoneNumber(org.getPhoneNumber());
        res.setOrganizationName(org.getOrganizationName());
        res.setOrganizationType(org.getOrganizationType());
        res.setOrganizationTypeOther(org.getOrganizationTypeOther());
        res.setWebsite(org.getWebsite());
        res.setCountry(org.getCountry());
        res.setStateProvince(org.getStateProvince());
        res.setCity(org.getCity());
        res.setRegistrationNumber(org.getRegistrationNumber());
        res.setPurposes(org.getPurposes() == null || org.getPurposes().isBlank()
                ? List.of()
                : Arrays.asList(org.getPurposes().split(",")));
        res.setStatus(org.getStatus());
        res.setCreatedAt(org.getCreatedAt());
        return res;
    }
}
