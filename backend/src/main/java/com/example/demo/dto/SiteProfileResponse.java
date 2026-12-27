package com.example.demo.dto;

import com.example.demo.entity.BusinessRole;
import com.example.demo.entity.CompanyUser;
import com.example.demo.entity.Organization;

/**
 * The signed-in person's Site Profile. Fields never saved are null (the page shows its defaults for them).
 * Company users store one full name, split here the same way as at sign-in (LoginResponse).
 */
public record SiteProfileResponse(String email, String firstName, String lastName, String jobTitle,
                                  String phoneNumber, String country, BusinessRole businessRole, String timeZone) {

    public static SiteProfileResponse of(Organization org) {
        return new SiteProfileResponse(org.getEmail(), org.getFirstName(), org.getLastName(), org.getJobTitle(),
                blankToNull(org.getPhoneNumber()), org.getProfileCountry(), org.getBusinessRole(), org.getTimeZone());
    }

    public static SiteProfileResponse of(CompanyUser user) {
        return new SiteProfileResponse(user.getEmail(), LoginResponse.firstName(user.getFullName()),
                LoginResponse.lastName(user.getFullName()), user.getJobTitle(), blankToNull(user.getPhoneNumber()),
                user.getProfileCountry(), user.getBusinessRole(), user.getTimeZone());
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }
}
