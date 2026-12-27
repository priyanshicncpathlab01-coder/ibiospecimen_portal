package com.example.demo.service;

import com.example.demo.config.CompanyRoleInterceptorAccess;
import com.example.demo.dto.ProposalRequest;
import com.example.demo.dto.ProposalResponse;
import com.example.demo.entity.CollectionLineItem;
import com.example.demo.entity.CompanyRole;
import com.example.demo.entity.Organization;
import com.example.demo.entity.OrganizationProfile;
import com.example.demo.entity.Proposal;
import com.example.demo.entity.ProposalStatus;
import com.example.demo.entity.ProposalType;
import com.example.demo.entity.RequestStatus;
import com.example.demo.entity.SpecimenRequest;
import com.example.demo.entity.TurnaroundUnit;
import com.example.demo.exception.ProposalNotEditableException;
import com.example.demo.exception.ProposalNotFoundException;
import com.example.demo.exception.ProposalValidationException;
import com.example.demo.repository.CollectionLineItemRepository;
import com.example.demo.repository.LegalEntityRepository;
import com.example.demo.repository.OrganizationProfileRepository;
import com.example.demo.repository.ProposalAttachmentRepository;
import com.example.demo.repository.ProposalRepository;
import com.example.demo.repository.SpecimenRequestRepository;
import com.example.demo.repository.TaxCategoryRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

/** Plain unit tests (no Spring context or database) for proposal pricing, validation and organization scoping. */
class ProposalServiceTests {

    private ProposalRepository proposals;
    private ProposalAttachmentRepository attachments;
    private TaxCategoryRepository taxCategories;
    private OrganizationProfileRepository profiles;
    private SpecimenRequestRepository requests;
    private CollectionLineItemRepository requestLines;
    private ProposalService service;
    private Organization org;

    @BeforeEach
    void setUp() {
        proposals = mock(ProposalRepository.class);
        attachments = mock(ProposalAttachmentRepository.class);
        taxCategories = mock(TaxCategoryRepository.class);
        profiles = mock(OrganizationProfileRepository.class);
        requests = mock(SpecimenRequestRepository.class);
        requestLines = mock(CollectionLineItemRepository.class);
        service = new ProposalService(proposals, attachments, mock(LegalEntityRepository.class), taxCategories,
                requests, profiles, requestLines, new BigDecimal("6.5"));
        org = new Organization();
        org.setId(7L);
        org.setOrganizationName("CNC Pathlab");
        org.setCity("New Delhi");
        org.setStateProvince("Delhi");
        org.setCountry("IN");
        when(proposals.saveAndFlush(any(Proposal.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    private static BigDecimal d(String v) {
        return new BigDecimal(v);
    }

    private static ProposalRequest.LineItem line(String title, String qty, String price) {
        ProposalRequest.LineItem l = new ProposalRequest.LineItem();
        l.setTitle(title);
        l.setDescription(title == null ? null : "Work for " + title);
        l.setQuantity(qty == null ? null : d(qty));
        l.setBasePrice(price == null ? null : d(price));
        return l;
    }

    /** A proposal with every mandatory field answered. */
    private static ProposalRequest complete() {
        ProposalRequest r = new ProposalRequest();
        r.setProposalType(ProposalType.SOW);
        r.setCurrency("USD");
        r.setLineItems(new ArrayList<>(List.of(line("Tissue blocks", "2.5", "100.00"), line("Shipping kit", "1", "19.99"))));
        r.setDiscountPercent(d("10"));
        r.setShippingCost(d("25.00"));
        r.setTaxAmount(d("12.34"));
        r.setTurnaroundMin(2);
        r.setTurnaroundMax(4);
        r.setTurnaroundUnit(TurnaroundUnit.WEEKS);
        r.setNoExpiration(true);
        ProposalRequest.Questionnaire q = r.getQuestionnaire();
        q.setConsentStatuses(List.of("FULL_CONSENT"));
        q.setIcfProvision("PROVIDED_IN_RFI");
        q.setUsageRestricted("NO");
        q.setEthicalApprovals(List.of("IRB_APPROVED"));
        q.setCollectionCountries(List.of("IN"));
        q.setDonorAgeCategories(List.of("ADULT"));
        q.setPostMortem("NO");
        q.setHealthState("DISEASED");
        q.setVulnerablePopulation("NO");
        q.setPathogenTesting("TESTED_NEGATIVE");
        q.setAnonymization("CODED");
        return r;
    }

    private Proposal draft(Long id) {
        Proposal p = new Proposal();
        p.setId(id);
        p.setOrganization(org);
        p.setStatus(ProposalStatus.DRAFT);
        p.setCreatedByEmail("a@x.com");
        when(proposals.findByIdAndOrganizationId(id, 7L)).thenReturn(Optional.of(p));
        return p;
    }

    // ---- Pricing ----

    @Test
    void pricingAppliesDiscountOnceAndKeepsSupplierFeeOutOfTheTotal() {
        ProposalPricing.Result r = ProposalPricing.calculate("USD",
                List.of(new ProposalPricing.Line(d("2.5"), d("100.00")), new ProposalPricing.Line(d("1"), d("19.99"))),
                d("10"), d("25.00"), false, d("12.34"), d("6.5"));
        assertEquals(d("90.00"), r.lines().get(0).netPrice());
        assertEquals(d("225.00"), r.lines().get(0).netSubtotal());
        assertEquals(d("17.99"), r.lines().get(1).netPrice());   // 19.99 × 0.9 = 17.991 → 17.99
        assertEquals(d("17.99"), r.lines().get(1).netSubtotal());
        assertEquals(d("242.99"), r.netSubtotal());
        assertEquals(d("280.33"), r.totalAmount());              // 242.99 + 25.00 + 12.34, no second discount, no fee
        assertEquals(d("15.79"), r.transactionFeeAmount());      // 6.5% of 242.99 = 15.794 → 15.79
        assertEquals(d("264.54"), r.supplierPayout());
    }

    @Test
    void freeShippingZeroesShippingAndRoundingFollowsTheCurrency() {
        ProposalPricing.Result r = ProposalPricing.calculate("JPY",
                List.of(new ProposalPricing.Line(d("3"), d("333"))), d("0"), d("500"), true, d("0"), d("6.5"));
        assertEquals(d("999"), r.netSubtotal());
        assertEquals(d("0"), r.shippingCost());
        assertEquals(d("999"), r.totalAmount());
        assertEquals(d("65"), r.transactionFeeAmount());          // 64.935 → 65
    }

    @Test
    void draftMissingValuesCountAsZero() {
        ProposalPricing.Result r = ProposalPricing.calculate("USD",
                List.of(new ProposalPricing.Line(null, null)), null, null, false, null, d("6.5"));
        assertEquals(d("0.00"), r.totalAmount());
    }

    // ---- Draft vs submit ----

    @Test
    void draftCanBeSavedPartiallyCompleteAndServerRecalculatesAmounts() {
        ProposalRequest r = new ProposalRequest();
        r.setLineItems(new ArrayList<>(List.of(line(null, "1", "50"))));
        ProposalResponse saved = service.createDraft(org, r, "a@x.com");
        assertEquals(ProposalStatus.DRAFT, saved.status());
        assertEquals("USD", saved.currency());
        assertEquals(d("50.00"), saved.totalAmount());
        assertEquals(d("6.50"), saved.transactionFeePercent());
    }

    @Test
    void draftStillRejectsNegativeAndOutOfRangeValues() {
        ProposalRequest r = new ProposalRequest();
        r.setLineItems(new ArrayList<>(List.of(line("A", "0", "-1"))));
        r.setDiscountPercent(d("101"));
        r.setTaxAmount(d("-5"));
        r.setShippingCost(d("1.005"));
        r.setTurnaroundMin(5);
        r.setTurnaroundMax(3);
        ProposalValidationException e = assertThrows(ProposalValidationException.class,
                () -> service.createDraft(org, r, "a@x.com"));
        assertEquals("Quantity must be greater than 0", e.getErrors().get("lineItems.0.quantity"));
        assertEquals("Can't be negative", e.getErrors().get("lineItems.0.basePrice"));
        assertTrue(e.getErrors().containsKey("discountPercent"));
        assertTrue(e.getErrors().containsKey("taxAmount"));
        assertTrue(e.getErrors().containsKey("shippingCost"));
        assertTrue(e.getErrors().containsKey("turnaroundMax"));
        verify(proposals, never()).saveAndFlush(any());
    }

    @Test
    void submitRequiresEveryMandatoryFieldAndAllElevenQuestions() {
        draft(1L);
        ProposalRequest r = new ProposalRequest();
        r.setLineItems(new ArrayList<>(List.of(line(null, null, null))));
        ProposalValidationException e = assertThrows(ProposalValidationException.class,
                () -> service.submit(7L, 1L, r, "a@x.com"));
        for (String field : List.of("proposalType", "lineItems.0.title", "lineItems.0.description", "lineItems.0.quantity",
                "lineItems.0.basePrice", "turnaroundMin", "turnaroundMax", "turnaroundUnit", "expirationDate",
                "questionnaire.consentStatuses", "questionnaire.icfProvision", "questionnaire.usageRestricted",
                "questionnaire.ethicalApprovals", "questionnaire.collectionCountries", "questionnaire.donorAgeCategories",
                "questionnaire.postMortem", "questionnaire.healthState", "questionnaire.vulnerablePopulation",
                "questionnaire.pathogenTesting", "questionnaire.anonymization")) {
            assertTrue(e.getErrors().containsKey(field), "missing error for " + field);
        }
    }

    @Test
    void submitValidProposalLocksIt() {
        Proposal p = draft(1L);
        ProposalResponse res = service.submit(7L, 1L, complete(), "a@x.com");
        assertEquals(ProposalStatus.SUBMITTED, res.status());
        assertEquals(d("280.33"), res.totalAmount());
        assertNotNull(p.getSubmittedAt());
        // A second submit (or any edit) is refused
        assertThrows(ProposalNotEditableException.class, () -> service.submit(7L, 1L, complete(), "a@x.com"));
        assertThrows(ProposalNotEditableException.class, () -> service.updateDraft(7L, 1L, complete(), "a@x.com"));
    }

    @Test
    void conditionalQuestionnaireFieldsAreRequired() {
        draft(1L);
        ProposalRequest r = complete();
        r.getQuestionnaire().setEthicalApprovals(List.of("IRB_CONSENT_WAIVER", "OTHER"));
        r.getQuestionnaire().setCollectionCountries(List.of("OTHER"));
        r.getQuestionnaire().setAnonymization("OTHER");
        ProposalValidationException e = assertThrows(ProposalValidationException.class,
                () -> service.submit(7L, 1L, r, "a@x.com"));
        assertTrue(e.getErrors().containsKey("questionnaire.restrictionsOfUse"));
        assertTrue(e.getErrors().containsKey("questionnaire.ethicalApprovalOther"));
        assertTrue(e.getErrors().containsKey("questionnaire.collectionCountriesOther"));
        assertTrue(e.getErrors().containsKey("questionnaire.anonymizationOther"));
    }

    @Test
    void icfAttachedToSowNeedsAnIcfTemplateFile() {
        draft(1L);
        ProposalRequest r = complete();
        r.getQuestionnaire().setIcfProvision("ATTACHED_TO_SOW");
        when(attachments.existsByProposalIdAndIcfTemplateTrue(1L)).thenReturn(false);
        assertTrue(assertThrows(ProposalValidationException.class, () -> service.submit(7L, 1L, r, "a@x.com"))
                .getErrors().containsKey("questionnaire.icfProvision"));
        when(attachments.existsByProposalIdAndIcfTemplateTrue(1L)).thenReturn(true);
        assertEquals(ProposalStatus.SUBMITTED, service.submit(7L, 1L, r, "a@x.com").status());
    }

    @Test
    void expirationMustNotBeInThePastUnlessTheProposalNeverExpires() {
        draft(1L);
        ProposalRequest r = complete();
        r.setNoExpiration(false);
        r.setExpirationDate(LocalDate.now().minusDays(3));
        assertTrue(assertThrows(ProposalValidationException.class, () -> service.submit(7L, 1L, r, "a@x.com"))
                .getErrors().containsKey("expirationDate"));

        ProposalRequest never = complete();
        never.setNoExpiration(true);
        never.setExpirationDate(LocalDate.now().plusDays(30));
        assertNull(service.submit(7L, 1L, never, "a@x.com").expirationDate());
    }

    @Test
    void taxCategoryIsRequiredOnlyOnceCategoriesAreConfigured() {
        draft(1L);
        when(taxCategories.existsByActiveTrue()).thenReturn(true);
        assertTrue(assertThrows(ProposalValidationException.class, () -> service.submit(7L, 1L, complete(), "a@x.com"))
                .getErrors().containsKey("taxCategoryId"));
    }

    @Test
    void unknownCurrencyAndQuestionnaireCodesAreRejected() {
        ProposalRequest r = complete();
        r.setCurrency("XYZ");
        r.getQuestionnaire().setConsentStatuses(List.of("MADE_UP"));
        ProposalValidationException e = assertThrows(ProposalValidationException.class,
                () -> service.createDraft(org, r, "a@x.com"));
        assertTrue(e.getErrors().containsKey("currency"));
        assertTrue(e.getErrors().containsKey("questionnaire.consentStatuses"));
    }

    // ---- Scoping and roles ----

    @Test
    void anotherCompanysProposalIsNotFound() {
        when(proposals.findByIdAndOrganizationId(99L, 7L)).thenReturn(Optional.empty());
        assertThrows(ProposalNotFoundException.class, () -> service.get(7L, 99L));
        assertThrows(ProposalNotFoundException.class, () -> service.updateDraft(7L, 99L, complete(), "a@x.com"));
        assertThrows(ProposalNotFoundException.class, () -> service.submit(7L, 99L, complete(), "a@x.com"));
    }

    @Test
    void shippingAddressComesFromTheRegisteredCompanyAddress() {
        OrganizationProfile profile = new OrganizationProfile();
        profile.setAddress("2E/21 Jhandewalan");
        when(profiles.findByOrganizationId(7L)).thenReturn(Optional.of(profile));
        ProposalRequest r = complete();
        r.setShippingAddressKey("REGISTERED");
        ProposalResponse saved = service.createDraft(org, r, "a@x.com");
        assertEquals("CNC Pathlab", saved.shippingAddress().name());
        assertEquals("2E/21 Jhandewalan", saved.shippingAddress().street());
        assertEquals("New Delhi", saved.shippingAddress().city());

        ProposalRequest bogus = complete();
        bogus.setShippingAddressKey("SOMEWHERE_ELSE");
        assertThrows(ProposalValidationException.class, () -> service.createDraft(org, bogus, "a@x.com"));
    }

    @Test
    void onlyRequestRolesMayChangeProposals() {
        assertNull(CompanyRoleInterceptorAccess.allowed("GET", "/api/proposals/5"));
        var allowed = CompanyRoleInterceptorAccess.allowed("POST", "/api/proposals/5/submit");
        assertTrue(allowed.contains(CompanyRole.REQUEST_MANAGER));
        assertFalse(allowed.contains(CompanyRole.VIEWER));
        assertFalse(allowed.contains(CompanyRole.BILLING_MANAGER));
    }

    // ---- Files ----

    @Test
    void attachmentContentMustMatchItsExtension() {
        assertTrue(ProposalAttachmentService.contentMatches("pdf", "%PDF-1.7 ...".getBytes()));
        assertFalse(ProposalAttachmentService.contentMatches("pdf", "MZ\u0090\u0000".getBytes()));
        assertFalse(ProposalAttachmentService.contentMatches("txt", new byte[]{'a', 0, 'b'}));
        assertFalse(ProposalAttachmentService.contentMatches("exe", new byte[]{'M', 'Z'}));
        assertEquals("report.pdf", ProposalAttachmentService.cleanFileName("C:\\fakepath\\..\\report.pdf"));
        assertEquals("evil.pdf", ProposalAttachmentService.cleanFileName("../../evil.pdf"));
    }

    // ---- Proposals against a request (Request page › Create Proposal) ----

    private SpecimenRequest request(Long id, Integer code, RequestStatus status) {
        SpecimenRequest r = new SpecimenRequest();
        r.setId(id);
        r.setRequestCode(code);
        r.setOrganization(org);
        r.setStatus(status);
        r.setQuantity(1);
        r.setUnitPrice(d("50.00"));
        when(requests.findByIdAndOrganizationId(id, 7L)).thenReturn(Optional.of(r));
        return r;
    }

    @Test
    void submittingAgainstARequestLinksItAndMarksTheRequestProposalSubmitted() {
        SpecimenRequest req = request(30L, 101, RequestStatus.PENDING);
        draft(5L);
        ProposalRequest body = complete();
        body.setRequestId(30L);

        ProposalResponse res = service.submit(7L, 5L, body, "supplier@x.com");

        assertEquals(ProposalStatus.SUBMITTED, res.status());
        assertEquals(30L, res.requestId());
        assertEquals("101", res.requestNumber());               // the original Request ID, not a new one
        verify(requests).markProposalSubmitted(eq(30L), any());
        // The request's own pricing and Request ID are untouched
        assertEquals(d("50.00"), req.getUnitPrice());
        assertEquals(101, req.getRequestCode());
    }

    @Test
    void severalProposalsCanBeSubmittedAgainstTheSameRequest() {
        request(30L, 101, RequestStatus.PROPOSAL_SUBMITTED);
        draft(5L);
        draft(6L);
        ProposalRequest body = complete();
        body.setRequestId(30L);

        assertEquals(30L, service.submit(7L, 5L, body, "a@x.com").requestId());
        assertEquals(30L, service.submit(7L, 6L, body, "b@x.com").requestId());
    }

    @Test
    void savingADraftDoesNotChangeTheRequestStatus() {
        request(30L, 101, RequestStatus.PENDING);
        ProposalRequest body = complete();
        body.setRequestId(30L);

        service.createDraft(org, body, "a@x.com");

        verify(requests, never()).markProposalSubmitted(any(), any());
    }

    @Test
    void failedSubmissionLeavesTheRequestStatusUnchanged() {
        request(30L, 101, RequestStatus.PENDING);
        draft(5L);
        ProposalRequest body = complete();
        body.setRequestId(30L);
        body.setProposalType(null);

        assertThrows(ProposalValidationException.class, () -> service.submit(7L, 5L, body, "a@x.com"));
        verify(requests, never()).markProposalSubmitted(any(), any());
    }

    @Test
    void anotherCompanysRequestIsRefused() {
        when(requests.findByIdAndOrganizationId(99L, 7L)).thenReturn(Optional.empty());
        draft(5L);
        ProposalRequest body = complete();
        body.setRequestId(99L);

        ProposalValidationException ex = assertThrows(ProposalValidationException.class,
                () -> service.submit(7L, 5L, body, "a@x.com"));
        assertTrue(ex.getErrors().containsKey("requestId"));
        verify(requests, never()).markProposalSubmitted(any(), any());
    }

    @Test
    void cancelledOrRejectedRequestsTakeNoNewProposals() {
        for (RequestStatus closed : List.of(RequestStatus.CANCELLED, RequestStatus.REJECTED)) {
            request(30L, 101, closed);
            draft(5L);
            ProposalRequest body = complete();
            body.setRequestId(30L);
            ProposalValidationException ex = assertThrows(ProposalValidationException.class,
                    () -> service.submit(7L, 5L, body, "a@x.com"));
            assertTrue(ex.getErrors().containsKey("requestId"));
        }
        verify(requests, never()).markProposalSubmitted(any(), any());
    }

    @Test
    void submittingAProposalWithoutARequestTouchesNoRequest() {
        draft(5L);
        service.submit(7L, 5L, complete(), "a@x.com");
        verify(requests, never()).markProposalSubmitted(any(), any());
    }

    @Test
    void aSubmittedProposalCannotBeSubmittedTwice() {
        request(30L, 101, RequestStatus.PENDING);
        Proposal p = draft(5L);
        p.setStatus(ProposalStatus.SUBMITTED);
        ProposalRequest body = complete();
        body.setRequestId(30L);

        assertThrows(ProposalNotEditableException.class, () -> service.submit(7L, 5L, body, "a@x.com"));
        verify(requests, never()).markProposalSubmitted(any(), any());
    }

    // ---- Supplier quotations of the request's line items ----

    /** A saved request line as the requester saved it: product type and description, no quantity or price. */
    private CollectionLineItem requestLine(SpecimenRequest r, int number, String type, String description) {
        CollectionLineItem l = new CollectionLineItem();
        l.setId(100L + number);
        l.setRequest(r);
        l.setLineNumber(number);
        l.setProductType(type);
        l.setDescription(description);
        l.setCreatedByEmail("requester@x.com");
        return l;
    }

    private SpecimenRequest requestWithLines() {
        SpecimenRequest r = request(30L, 101, RequestStatus.PENDING);
        when(requestLines.findByRequestIdOrderByLineNumberAsc(30L)).thenReturn(List.of(
                requestLine(r, 1, "Serum", "Fasting, EDTA"), requestLine(r, 2, "FFPE Block", null)));
        return r;
    }

    private static ProposalRequest.LineItem quote(int requestLine, String qty, String unitPrice) {
        ProposalRequest.LineItem l = line(null, qty, unitPrice);
        l.setRequestLineItem(requestLine);
        return l;
    }

    /** complete() quoting the request's two lines, without discount, shipping or tax. */
    private static ProposalRequest quoting(ProposalRequest.LineItem... lines) {
        ProposalRequest body = complete();
        body.setRequestId(30L);
        body.setDiscountPercent(null);
        body.setShippingCost(null);
        body.setTaxAmount(null);
        body.setLineItems(new ArrayList<>(List.of(lines)));
        return body;
    }

    @Test
    void supplierQuotesEachRequestLineAndTheServerCalculatesTheTotals() {
        SpecimenRequest req = requestWithLines();
        draft(5L);
        ProposalRequest.LineItem first = quote(1, "3", "19.99");
        first.setTitle("Changed by the browser");     // ignored: the request's own product type is kept
        first.setLineTotal(d("59.97"));
        ProposalRequest.LineItem second = quote(2, "2", "150.50");
        second.setLineTotal(d("301.00"));
        ProposalRequest body = quoting(first, second);
        body.setTotalAmount(d("360.97"));

        ProposalResponse res = service.submit(7L, 5L, body, "supplier@x.com");

        assertEquals(30L, res.requestId());
        assertEquals("101", res.requestNumber());
        assertEquals(List.of(1, 2), res.lineItems().stream().map(ProposalResponse.LineItem::requestLineItem).toList());
        assertEquals("Serum", res.lineItems().get(0).title());
        assertEquals("Fasting, EDTA", res.lineItems().get(0).description());
        assertEquals("FFPE Block", res.lineItems().get(1).title());
        assertNull(res.lineItems().get(1).description(), "an empty request description doesn't block submitting");
        assertEquals(d("59.97"), res.lineItems().get(0).netSubtotal());   // 3 × 19.99
        assertEquals(d("301.00"), res.lineItems().get(1).netSubtotal());  // 2 × 150.50
        assertEquals(d("360.97"), res.totalAmount());
        verify(requests).markProposalSubmitted(eq(30L), any());
        // The request's own lines are untouched
        verify(requestLines, never()).save(any());
        verify(requestLines, never()).saveAll(any());
        verify(requestLines, never()).saveAllAndFlush(any());
        assertEquals(d("50.00"), req.getUnitPrice(), "the request's own amount isn't replaced by the quote");
    }

    @Test
    void quotedQuantityMustBeAPositiveWholeNumberAndPricesAreRequired() {
        requestWithLines();
        draft(5L);
        ProposalRequest body = quoting(quote(1, "1.5", "10"), quote(2, null, null));

        ProposalValidationException ex = assertThrows(ProposalValidationException.class,
                () -> service.submit(7L, 5L, body, "a@x.com"));
        assertEquals("Enter a positive whole number", ex.getErrors().get("lineItems.0.quantity"));
        assertEquals("Enter a quantity", ex.getErrors().get("lineItems.1.quantity"));
        assertEquals("Enter a unit price", ex.getErrors().get("lineItems.1.basePrice"));

        ProposalRequest negative = quoting(quote(1, "0", "-1"), quote(2, "1", "1"));
        ProposalValidationException ex2 = assertThrows(ProposalValidationException.class,
                () -> service.submit(7L, 5L, negative, "a@x.com"));
        assertTrue(ex2.getErrors().containsKey("lineItems.0.quantity"));
        assertTrue(ex2.getErrors().containsKey("lineItems.0.basePrice"));
        verify(requests, never()).markProposalSubmitted(any(), any());
    }

    @Test
    void calculatedTotalsSentByTheFormMustMatchTheServer() {
        requestWithLines();
        draft(5L);
        ProposalRequest.LineItem wrong = quote(1, "3", "19.99");
        wrong.setLineTotal(d("60.00"));
        ProposalRequest body = quoting(wrong, quote(2, "1", "1"));
        body.setTotalAmount(d("1.00"));

        ProposalValidationException ex = assertThrows(ProposalValidationException.class,
                () -> service.submit(7L, 5L, body, "a@x.com"));
        assertTrue(ex.getErrors().containsKey("lineItems.0.lineTotal"));
        assertTrue(ex.getErrors().containsKey("totalAmount"));
        verify(requests, never()).markProposalSubmitted(any(), any());
    }

    @Test
    void aQuoteMustCoverExactlyTheRequestsLines() {
        requestWithLines();
        draft(5L);
        ProposalValidationException missing = assertThrows(ProposalValidationException.class,
                () -> service.submit(7L, 5L, quoting(quote(1, "1", "1")), "a@x.com"));
        assertTrue(missing.getErrors().containsKey("lineItems"));

        ProposalValidationException reordered = assertThrows(ProposalValidationException.class,
                () -> service.submit(7L, 5L, quoting(quote(2, "1", "1"), quote(1, "1", "1")), "a@x.com"));
        assertTrue(reordered.getErrors().containsKey("lineItems"));

        ProposalRequest unlinked = quoting(quote(1, "1", "1"), quote(2, "1", "1"));
        unlinked.setRequestId(null);
        ProposalValidationException noRequest = assertThrows(ProposalValidationException.class,
                () -> service.submit(7L, 5L, unlinked, "a@x.com"));
        assertTrue(noRequest.getErrors().containsKey("requestId"));
    }

    @Test
    void severalSuppliersQuoteDifferentQuantitiesAndPricesForTheSameRequest() {
        requestWithLines();
        Proposal a = draft(5L);
        Proposal b = draft(6L);

        service.submit(7L, 5L, quoting(quote(1, "3", "10.00"), quote(2, "1", "5.00")), "a@x.com");
        service.submit(7L, 6L, quoting(quote(1, "5", "8.00"), quote(2, "2", "4.50")), "b@x.com");

        assertEquals(d("35.00"), a.getTotalAmount());
        assertEquals(d("49.00"), b.getTotalAmount());
        assertEquals(0, d("3").compareTo(a.getLineItems().get(0).getQuantity()));
        assertEquals(0, d("5").compareTo(b.getLineItems().get(0).getQuantity()));
        // Each proposal line points at the same original request line
        assertEquals(101L, a.getLineItems().get(0).getRequestLineItem().getId());
        assertEquals(101L, b.getLineItems().get(0).getRequestLineItem().getId());
        assertEquals("a@x.com", a.getSubmittedByEmail());
        assertEquals("b@x.com", b.getSubmittedByEmail());
    }
}
