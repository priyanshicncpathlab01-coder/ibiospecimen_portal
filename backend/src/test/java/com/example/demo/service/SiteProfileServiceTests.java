package com.example.demo.service;

import com.example.demo.config.CompanyRoleInterceptorAccess;
import com.example.demo.dto.SiteProfileRequest;
import com.example.demo.dto.SiteProfileResponse;
import com.example.demo.entity.BusinessRole;
import com.example.demo.entity.CompanyRole;
import com.example.demo.entity.CompanyUser;
import com.example.demo.entity.CompanyUserStatus;
import com.example.demo.entity.Organization;
import com.example.demo.exception.InvalidFieldException;
import com.example.demo.repository.CompanyUserRepository;
import com.example.demo.repository.OrganizationRepository;
import com.example.demo.service.CompanyAccessService.CompanyPrincipal;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Plain unit tests (no Spring context or database) for the Site Profile rules. */
class SiteProfileServiceTests {

    private OrganizationRepository organizations;
    private CompanyUserRepository companyUsers;
    private SiteProfileService service;
    private Organization org;
    private CompanyUser member;

    @BeforeEach
    void setUp() {
        organizations = mock(OrganizationRepository.class);
        companyUsers = mock(CompanyUserRepository.class);
        service = new SiteProfileService(organizations, companyUsers);

        org = new Organization();
        org.setId(7L);
        org.setEmail("owner@example.org");
        org.setFirstName("Old");
        org.setLastName("Owner");
        org.setPhoneNumber("+911234567890");
        org.setCountry("US");
        org.setStatus("VERIFIED");

        member = new CompanyUser();
        member.setId(11L);
        member.setOrganization(org);
        member.setEmail("member@example.org");
        member.setFullName("Old Member");
        member.setRole(CompanyRole.VIEWER);
        member.setStatus(CompanyUserStatus.ACTIVE);

        when(organizations.findById(7L)).thenReturn(Optional.of(org));
        when(companyUsers.findById(11L)).thenReturn(Optional.of(member));
        when(organizations.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(companyUsers.save(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    private CompanyPrincipal owner() {
        return new CompanyPrincipal(org, null, CompanyRole.COMPANY_ADMIN, org.getEmail());
    }

    private CompanyPrincipal memberPrincipal() {
        return new CompanyPrincipal(org, member, member.getRole(), member.getEmail());
    }

    private static SiteProfileRequest request() {
        SiteProfileRequest r = new SiteProfileRequest();
        r.setFirstName("  Asha ");
        r.setLastName("Rao");
        r.setJobTitle("Lab Lead");
        r.setPhoneNumber("+919876543210");
        r.setCountry("IN");
        r.setBusinessRole("SALES");
        r.setTimeZone("Asia/Kolkata");
        return r;
    }

    @Test
    void unsavedProfileReturnsNullsSoThePageCanShowDefaults() {
        SiteProfileResponse res = service.get(owner());
        assertEquals("owner@example.org", res.email());
        assertEquals("Old", res.firstName());
        assertEquals("+911234567890", res.phoneNumber());
        assertNull(res.country());
        assertNull(res.timeZone());
        assertNull(res.businessRole());
    }

    @Test
    void ownerUpdatesTheirOrganizationRowInPlace() {
        SiteProfileResponse res = service.update(owner(), request());
        verify(organizations).save(org);
        verify(companyUsers, never()).save(any());
        assertEquals("Asha", org.getFirstName());
        assertEquals("Lab Lead", org.getJobTitle());
        assertEquals("IN", org.getProfileCountry());
        assertEquals("US", org.getCountry(), "organization country must not change");
        assertEquals(BusinessRole.SALES, org.getBusinessRole());
        assertEquals("Asia/Kolkata", org.getTimeZone());
        assertEquals("owner@example.org", res.email());
        assertEquals(7L, org.getId());
    }

    @Test
    void ownerCanClearPhoneWithoutBreakingTheNotNullColumn() {
        SiteProfileRequest r = request();
        r.setPhoneNumber("");
        SiteProfileResponse res = service.update(owner(), r);
        assertEquals("", org.getPhoneNumber());
        assertNull(res.phoneNumber());
    }

    @Test
    void memberUpdateKeepsEmailAndPermissionRole() {
        SiteProfileRequest r = request();
        r.setBusinessRole("FINANCE");
        SiteProfileResponse res = service.update(memberPrincipal(), r);
        verify(companyUsers).save(member);
        verify(organizations, never()).save(any());
        assertEquals("Asha Rao", member.getFullName());
        assertEquals("Asha", res.firstName());
        assertEquals("Rao", res.lastName());
        assertEquals(CompanyRole.VIEWER, member.getRole());
        assertEquals("member@example.org", member.getEmail());
        assertEquals(BusinessRole.FINANCE, member.getBusinessRole());
    }

    @Test
    void rejectsUnknownTimeZoneCountryAndRole() {
        SiteProfileRequest tz = request();
        tz.setTimeZone("Mars/Base");
        assertEquals("timeZone", assertThrows(InvalidFieldException.class, () -> service.update(owner(), tz)).getField());

        SiteProfileRequest country = request();
        country.setCountry("ZZ");
        assertEquals("country", assertThrows(InvalidFieldException.class, () -> service.update(owner(), country)).getField());

        SiteProfileRequest role = request();
        role.setBusinessRole("COMPANY_ADMIN");
        assertEquals("businessRole", assertThrows(InvalidFieldException.class, () -> service.update(owner(), role)).getField());
        verify(organizations, never()).save(any());
    }

    @Test
    void memberNameMustFitTheFullNameColumn() {
        SiteProfileRequest r = request();
        r.setFirstName("a".repeat(80));
        r.setLastName("b".repeat(80));
        assertEquals("lastName",
                assertThrows(InvalidFieldException.class, () -> service.update(memberPrincipal(), r)).getField());
    }

    @Test
    void requestValidationFlagsMissingRequiredFieldsAndBadPhone() {
        Validator validator = Validation.buildDefaultValidatorFactory().getValidator();
        assertTrue(validator.validate(request()).isEmpty());

        SiteProfileRequest empty = new SiteProfileRequest();
        empty.setPhoneNumber("12345");
        Set<String> fields = validator.validate(empty).stream()
                .map(ConstraintViolation::getPropertyPath).map(Object::toString).collect(Collectors.toSet());
        assertEquals(Set.of("firstName", "lastName", "jobTitle", "phoneNumber", "country", "businessRole", "timeZone"), fields);

        SiteProfileRequest noPhone = request();
        noPhone.setPhoneNumber("");
        assertTrue(validator.validate(noPhone).isEmpty());
    }

    @Test
    void viewersMayEditTheirOwnProfile() {
        assertNull(CompanyRoleInterceptorAccess.allowed("PUT", "/api/auth/profile"));
    }
}
