package com.example.demo.controller;

import com.example.demo.config.CompanyRoleInterceptor;
import com.example.demo.config.SecurityConfig;
import com.example.demo.config.WebConfig;
import com.example.demo.dto.CollectionLineItemsDto;
import com.example.demo.entity.CompanyRole;
import com.example.demo.entity.CompanyUser;
import com.example.demo.entity.Organization;
import com.example.demo.service.CollectionLineItemService;
import com.example.demo.service.CollectionRequirementService;
import com.example.demo.service.CompanyAccessService;
import com.example.demo.service.CompanyAccessService.CompanyPrincipal;
import com.example.demo.service.OrganizationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.math.BigDecimal;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * HTTP layer of POST /api/requests/collection-requirements (line-item form) with the real security config, CSRF,
 * role interceptor and bean validation; services are mocked (no DB).
 */
@WebMvcTest(controllers = CollectionRequirementController.class)
@Import({SecurityConfig.class, WebConfig.class, CompanyRoleInterceptor.class})
class CollectionRequirementControllerWebTests {

    private static final String PATH = "/api/requests/collection-requirements";
    private static final String OWNER = "owner@lab.test";
    private static final String VIEWER = "viewer@lab.test";

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private OrganizationService organizationService;
    @MockitoBean
    private CollectionRequirementService requirementService;
    @MockitoBean
    private CollectionLineItemService lineItemService;
    @MockitoBean
    private CompanyAccessService accessService;

    @BeforeEach
    void setUp() {
        Organization org = new Organization();
        org.setId(7L);
        when(organizationService.findVerifiedAccount(anyString())).thenReturn(Optional.of(org));
        when(accessService.resolve(OWNER)).thenReturn(Optional.of(new CompanyPrincipal(org, null, CompanyRole.COMPANY_ADMIN, OWNER)));
        when(accessService.resolve(VIEWER)).thenReturn(Optional.of(new CompanyPrincipal(org, new CompanyUser(), CompanyRole.VIEWER, VIEWER)));
        when(lineItemService.createWithNewRequest(any(), any(), anyString())).thenAnswer(inv -> {
            CollectionLineItemsDto dto = inv.getArgument(1);
            dto.setRequestId(41L);
            return dto;
        });
    }

    private ResultActions postAs(String email, String json) throws Exception {
        return mvc.perform(post(PATH).with(user(email)).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(json));
    }

    // Patient Criteria exactly as the form sends them by default (ages empty = any age)
    private static final String PATIENT = "\"patient\":{\"minAge\":null,\"maxAge\":null,\"ageUnit\":\"YEARS\","
            + "\"ethnicity\":\"ANY\",\"sex\":\"ALL\",\"race\":\"ANY\",\"uniquePatientsRequired\":\"YES\","
            + "\"diseaseStage\":\"ANY\",\"primaryDisease\":\"Breast Cancer\",\"additionalInfo\":null},"
            // Specimen Criteria exactly as the form sends its defaults
            + "\"specimen\":{\"exUsAcceptable\":\"YES\",\"histology\":\"Any\",\"collectedWithinLast\":null,"
            + "\"collectedWithinUnit\":\"YEARS\",\"primaryTissueSiteRequired\":\"NO\",\"primaryTissueSite\":null,"
            + "\"tumorType\":\"ANY\",\"normalAdjacentRequired\":\"NO\",\"metastaticSiteRequired\":\"NO\","
            + "\"supplierCertifications\":[\"ANY\"]}";

    private static String body(String line) {
        return "{\"requestCode\":583," + PATIENT + ",\"lineItems\":[" + line + "]}";
    }

    @Test
    void validLineItemsAreSavedForTheSignedInCompany() throws Exception {
        postAs(OWNER, body("{\"productType\":\"Serum\",\"description\":\"a\\nb\",\"quantity\":3,\"unitPrice\":19.99},"
                + "{\"productType\":\"Plasma\",\"quantity\":1,\"unitPrice\":0}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.requestId").value(41));
        ArgumentCaptor<CollectionLineItemsDto> captor = ArgumentCaptor.forClass(CollectionLineItemsDto.class);
        verify(lineItemService).createWithNewRequest(any(), captor.capture(), eq(OWNER));
        assertEquals(2, captor.getValue().getLineItems().size());
        assertEquals(new BigDecimal("19.99"), captor.getValue().getLineItems().getFirst().getUnitPrice());
    }

    @Test
    void acceptsTheExactBodyTheFormSends() throws Exception {
        // utils/collectionLineItems.js toPayload: product type and description only; quantity and pricing are left
        // empty because suppliers provide them in their proposals
        String json = "{\"requestCode\":583," + PATIENT + ",\"grandTotal\":null,\"lineItems\":["
                + "{\"lineItem\":1,\"productType\":\"Serum\",\"description\":\"a\\nb\",\"quantity\":null,\"unitPrice\":null,\"lineTotal\":null},"
                + "{\"lineItem\":2,\"productType\":\"Plasma\",\"description\":null,\"quantity\":null,\"unitPrice\":null,\"lineTotal\":null}]}";
        postAs(OWNER, json).andExpect(status().isCreated());
        ArgumentCaptor<CollectionLineItemsDto> captor = ArgumentCaptor.forClass(CollectionLineItemsDto.class);
        verify(lineItemService).createWithNewRequest(any(), captor.capture(), eq(OWNER));
        assertNull(captor.getValue().getGrandTotal());
        assertNull(captor.getValue().getLineItems().get(1).getUnitPrice());
        assertEquals(2, captor.getValue().getLineItems().get(1).getLineItem());
        assertEquals("Breast Cancer", captor.getValue().getPatient().getPrimaryDisease());
    }

    @Test
    void specimenCriteriaAreRequiredAndValidated() throws Exception {
        String line = "{\"productType\":\"Serum\",\"quantity\":1,\"unitPrice\":1}";
        postAs(OWNER, body(line).replaceAll(",\"specimen\":\\{[^}]*}", ""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.specimen").value("Specimen criteria are required"));
        postAs(OWNER, body(line).replace("\"collectedWithinLast\":null", "\"collectedWithinLast\":-1")
                        .replace("\"supplierCertifications\":[\"ANY\"]", "\"supplierCertifications\":[]"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors['specimen.collectedWithinLast']").value("Can't be negative"))
                .andExpect(jsonPath("$.errors['specimen.supplierCertifications']")
                        .value("Choose at least one certification, or Any"));
        postAs(OWNER, body(line).replace("\"collectedWithinLast\":null", "\"collectedWithinLast\":\"abc\""))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(lineItemService);
    }

    @Test
    void patientCriteriaAreRequiredAndValidated() throws Exception {
        postAs(OWNER, "{\"requestCode\":583,\"lineItems\":[{\"productType\":\"Serum\",\"quantity\":1,\"unitPrice\":1}]}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.patient").value("Patient criteria are required"));
        postAs(OWNER, body("{\"productType\":\"Serum\",\"quantity\":1,\"unitPrice\":1}")
                        .replace("\"minAge\":null", "\"minAge\":-1").replace("\"primaryDisease\":\"Breast Cancer\"", "\"primaryDisease\":\" \""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors['patient.minAge']").value("Age can't be negative"))
                .andExpect(jsonPath("$.errors['patient.primaryDisease']").value("Please enter the primary disease"));
        verifyNoInteractions(lineItemService);
    }

    @Test
    void viewerCantSave() throws Exception {
        postAs(VIEWER, body("{\"productType\":\"Serum\",\"quantity\":1,\"unitPrice\":1}")).andExpect(status().isForbidden());
        verifyNoInteractions(lineItemService);
    }

    @Test
    void withoutCsrfTokenIsRejected() throws Exception {
        mvc.perform(post(PATH).with(user(OWNER)).contentType(MediaType.APPLICATION_JSON)
                        .content(body("{\"productType\":\"Serum\",\"quantity\":1,\"unitPrice\":1}")))
                .andExpect(status().isForbidden());
        verifyNoInteractions(lineItemService);
    }

    @Test
    void productTypeIsRequired() throws Exception {
        postAs(OWNER, body("{\"productType\":\"  \",\"quantity\":1,\"unitPrice\":1}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors['lineItems[0].productType']").value("Please enter the product type"));
        verifyNoInteractions(lineItemService);
    }

    @Test
    void quantityAndUnitPriceAreNotRequired() throws Exception {
        // Omitted entirely: the request creator enters only product type and description
        postAs(OWNER, body("{\"productType\":\"Serum\",\"description\":\"EDTA\"}"))
                .andExpect(status().isCreated());
        // Old clients sending values aren't refused either; the service ignores them
        postAs(OWNER, body("{\"productType\":\"Serum\",\"quantity\":1.5,\"unitPrice\":-0.01}"))
                .andExpect(status().isCreated());
    }

    @Test
    void atLeastOneLineItemIsRequired() throws Exception {
        postAs(OWNER, "{\"requestCode\":583," + PATIENT + ",\"lineItems\":[]}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.lineItems").value("Add between 1 and 100 line items"));
        verifyNoInteractions(lineItemService);
    }
}
