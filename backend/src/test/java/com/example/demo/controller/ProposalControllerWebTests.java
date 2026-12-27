package com.example.demo.controller;

import com.example.demo.config.CompanyRoleInterceptor;
import com.example.demo.config.SecurityConfig;
import com.example.demo.config.WebConfig;
import com.example.demo.dto.ProposalRequest;
import com.example.demo.dto.ProposalResponse;
import com.example.demo.entity.CompanyRole;
import com.example.demo.entity.CompanyUser;
import com.example.demo.entity.Organization;
import com.example.demo.entity.ProposalAttachment;
import com.example.demo.entity.ProposalStatus;
import com.example.demo.entity.ProposalType;
import com.example.demo.entity.TurnaroundUnit;
import com.example.demo.exception.ProposalNotFoundException;
import com.example.demo.service.CompanyAccessService;
import com.example.demo.service.CompanyAccessService.CompanyPrincipal;
import com.example.demo.service.OrganizationService;
import com.example.demo.service.ProposalAttachmentService;
import com.example.demo.service.ProposalService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.hamcrest.Matchers.startsWith;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * HTTP layer of /api/proposals with the real security config, CSRF and role interceptor; services are mocked (no DB).
 */
@WebMvcTest(controllers = ProposalController.class)
@Import({SecurityConfig.class, WebConfig.class, CompanyRoleInterceptor.class})
class ProposalControllerWebTests {

    private static final String OWNER = "owner@lab.test";
    private static final String VIEWER = "viewer@lab.test";

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private OrganizationService organizationService;
    @MockitoBean
    private ProposalService proposalService;
    @MockitoBean
    private ProposalAttachmentService attachmentService;
    @MockitoBean
    private CompanyAccessService accessService;

    private Organization org;

    @BeforeEach
    void setUp() {
        org = new Organization();
        org.setId(7L);
        when(organizationService.findVerifiedAccount(anyString())).thenReturn(Optional.of(org));
        when(accessService.resolve(OWNER)).thenReturn(Optional.of(new CompanyPrincipal(org, null, CompanyRole.COMPANY_ADMIN, OWNER)));
        CompanyUser viewer = new CompanyUser();
        when(accessService.resolve(VIEWER)).thenReturn(Optional.of(new CompanyPrincipal(org, viewer, CompanyRole.VIEWER, VIEWER)));
    }

    private static ProposalResponse response(ProposalStatus status) {
        return new ProposalResponse(5L, status, null, null, ProposalType.SOW, null, null, "USD", List.of(),
                new BigDecimal("0.00"), new BigDecimal("0.00"), false, new BigDecimal("0.00"), new BigDecimal("0.00"),
                new BigDecimal("0.00"), new BigDecimal("6.50"), new BigDecimal("0.00"), new BigDecimal("0.00"), null,
                null, null, null, null, null, null, null, null, true, null, new ProposalRequest.Questionnaire(), List.of(),
                null, null, null);
    }

    @Test
    void notSignedInIsRejected() throws Exception {
        mvc.perform(get("/api/proposals")).andExpect(status().isUnauthorized());
    }

    @Test
    void changesWithoutCsrfTokenAreRejected() throws Exception {
        mvc.perform(post("/api/proposals").with(user(OWNER)).contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isForbidden());
        verifyNoInteractions(proposalService);
    }

    @Test
    void viewersCanReadButNotChangeProposals() throws Exception {
        when(proposalService.list(7L)).thenReturn(List.of());
        mvc.perform(get("/api/proposals").with(user(VIEWER))).andExpect(status().isOk());
        mvc.perform(post("/api/proposals").with(user(VIEWER)).with(csrf()).contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isForbidden());
        verify(proposalService, never()).createDraft(any(), any(), any());
    }

    @Test
    void jsonFromTheFormBindsDecimalsDatesAndCodes() throws Exception {
        when(proposalService.createDraft(any(), any(), any())).thenReturn(response(ProposalStatus.DRAFT));
        String body = """
                {"proposalType":"SOW","currency":"EUR","taxCategoryId":null,
                 "lineItems":[{"title":"Blocks","description":"FFPE","quantity":2.5,"basePrice":19.99}],
                 "shippingCost":0,"freeShipping":true,"taxAmount":1.5,"discountPercent":12.25,
                 "turnaroundMin":1,"turnaroundMax":3,"turnaroundUnit":"BUSINESS_DAYS",
                 "noExpiration":false,"expirationDate":"2027-01-31","shipsToClient":true,
                 "questionnaire":{"consentStatuses":["FULL_CONSENT","UNKNOWN"],"icfProvision":"PROVIDED_IN_RFI"}}
                """;
        mvc.perform(post("/api/proposals").with(user(OWNER)).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(5))
                .andExpect(jsonPath("$.status").value("DRAFT"));
        ArgumentCaptor<ProposalRequest> captor = ArgumentCaptor.forClass(ProposalRequest.class);
        verify(proposalService).createDraft(eq(org), captor.capture(), eq(OWNER));
        ProposalRequest r = captor.getValue();
        assertEquals(0, new BigDecimal("19.99").compareTo(r.getLineItems().get(0).getBasePrice()));
        assertEquals(0, new BigDecimal("2.5").compareTo(r.getLineItems().get(0).getQuantity()));
        assertEquals(0, new BigDecimal("12.25").compareTo(r.getDiscountPercent()));
        assertEquals(LocalDate.of(2027, 1, 31), r.getExpirationDate());
        assertEquals(TurnaroundUnit.BUSINESS_DAYS, r.getTurnaroundUnit());
        assertEquals(List.of("FULL_CONSENT", "UNKNOWN"), r.getQuestionnaire().getConsentStatuses());
        assertTrue(r.getShipsToClient());
    }

    @Test
    void anotherCompanysProposalAnswers404() throws Exception {
        when(proposalService.get(7L, 99L)).thenThrow(new ProposalNotFoundException());
        mvc.perform(get("/api/proposals/99").with(user(OWNER))).andExpect(status().isNotFound());
    }

    @Test
    void uploadIsMultipartWithCsrfAndPassesTheConfirmation() throws Exception {
        when(attachmentService.upload(eq(7L), eq(5L), any(), eq(true), eq(true), eq(OWNER)))
                .thenReturn(new ProposalResponse.Attachment(1L, "icf.pdf", "application/pdf", 9, true, null));
        MockMultipartFile file = new MockMultipartFile("file", "icf.pdf", "application/pdf", "%PDF-1.7\n".getBytes());
        mvc.perform(multipart("/api/proposals/5/attachments").file(file)
                        .param("icfTemplate", "true").param("confirmNoIdentifiableData", "true")
                        .with(user(OWNER)).with(csrf()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.fileName").value("icf.pdf"));
    }

    @Test
    void downloadIsAlwaysAnAttachmentAndNeverCached() throws Exception {
        ProposalAttachment a = new ProposalAttachment();
        a.setFileName("report one.pdf");
        a.setContentType("application/pdf");
        a.setSizeBytes(9);
        a.setData("%PDF-1.7\n".getBytes());
        when(attachmentService.download(7L, 5L, 1L)).thenReturn(a);
        mvc.perform(get("/api/proposals/5/attachments/1").with(user(OWNER)))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "application/pdf"))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(header().string("Content-Disposition", startsWith("attachment;")));
    }
}
