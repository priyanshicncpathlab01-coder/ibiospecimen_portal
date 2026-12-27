package com.example.demo.service;

import com.example.demo.dto.CollectionLineItemsDto;
import com.example.demo.dto.ProposalRequest;
import com.example.demo.dto.ProposalResponse;
import com.example.demo.dto.SpecimenRequestResponse;
import com.example.demo.entity.Organization;
import com.example.demo.entity.ProposalStatus;
import com.example.demo.entity.ProposalType;
import com.example.demo.entity.RequestStatus;
import com.example.demo.entity.TurnaroundUnit;
import com.example.demo.exception.ProposalNotEditableException;
import com.example.demo.exception.ProposalValidationException;
import com.example.demo.repository.OrganizationRepository;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Request page › Create Proposal against a real PostgreSQL: save Collection Requirements (new request under its Request
 * ID), submit proposals against that request, and check the stored rows. Uses its own database, portal_proposal_test,
 * created here and rebuilt by Hibernate (create-drop), so portal_db is never touched. Runs only when DB_PASSWORD is
 * set, e.g. in PowerShell:
 * $env:DB_PASSWORD='...'; ./mvnw test -Dtest=ProposalRequestPostgresIntegrationTests
 */
@SpringBootTest
@EnabledIfEnvironmentVariable(named = "DB_PASSWORD", matches = ".+")
class ProposalRequestPostgresIntegrationTests {

    private static final String TEST_DB = "portal_proposal_test";
    private static final String SERVER = System.getenv().getOrDefault("DB_TEST_SERVER", "jdbc:postgresql://localhost:5432/");
    private static final String USER = System.getenv().getOrDefault("DB_USERNAME", "postgres");
    private static final String PASSWORD = System.getenv("DB_PASSWORD");

    @Autowired
    private RequestIdService requestIdService;
    @Autowired
    private CollectionLineItemService lineItemService;
    @Autowired
    private ProposalService proposalService;
    @Autowired
    private SpecimenRequestService requestService;
    @Autowired
    private SpecimenRequestStatusSchema statusSchema;
    @Autowired
    private SupplierQuotationSchema quotationSchema;
    @Autowired
    private OrganizationRepository organizationRepository;
    @Autowired
    private JdbcTemplate jdbc;

    private Organization org;
    private Organization otherOrg;

    @BeforeAll
    static void createTestDatabase() throws Exception {
        try (Connection c = DriverManager.getConnection(SERVER + "postgres", USER, PASSWORD);
             ResultSet rs = c.createStatement().executeQuery(
                     "SELECT 1 FROM pg_database WHERE datname = '" + TEST_DB + "'")) {
            if (!rs.next()) {
                c.createStatement().execute("CREATE DATABASE " + TEST_DB);
            }
        }
    }

    @DynamicPropertySource
    static void testDatabase(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> SERVER + TEST_DB);
        registry.add("spring.datasource.username", () -> USER);
        registry.add("spring.datasource.password", () -> PASSWORD);
        registry.add("spring.jpa.hibernate.ddl-auto", () -> "create-drop");
        registry.add("spring.jpa.show-sql", () -> "false");
    }

    @BeforeEach
    void resetData() {
        jdbc.update("DELETE FROM proposal_questionnaire_choices");
        jdbc.update("DELETE FROM proposal_attachments");
        jdbc.update("DELETE FROM proposal_line_items");
        jdbc.update("DELETE FROM proposals");
        jdbc.update("UPDATE request_ids SET status = 'AVAILABLE', organization_id = NULL, reserved_by_email = NULL, "
                + "reserved_at = NULL, expires_at = NULL, specimen_request_id = NULL");
        jdbc.update("DELETE FROM collection_line_items");
        jdbc.update("DELETE FROM collection_requirement_specimens");
        jdbc.update("DELETE FROM collection_requirement_annotations");
        jdbc.update("DELETE FROM collection_requirement_certifications");
        jdbc.update("DELETE FROM collection_requirements");
        jdbc.update("DELETE FROM specimen_requests");
        jdbc.update("DELETE FROM organizations");
        org = organizationRepository.save(organization("owner@a.test"));
        otherOrg = organizationRepository.save(organization("owner@b.test"));
    }

    /**
     * Saves Collection Requirements the way the form does: a reserved Request ID and two line items with product type
     * and description only (no quantity or pricing).
     */
    private CollectionLineItemsDto savedRequest() {
        int code = requestIdService.reserve(org.getId(), "buyer@a.test").requestCode();
        return lineItemService.createWithNewRequest(org, CollectionLineItemServiceTests.body(code,
                CollectionLineItemServiceTests.line("Serum", "Fasting"),
                CollectionLineItemServiceTests.line("FFPE Block", null)), "buyer@a.test");
    }

    @Test
    void fullWorkflowFromRequestIdToSubmittedProposal() {
        CollectionLineItemsDto request = savedRequest();
        Long requestId = request.getRequestId();
        Map<String, Object> requestBefore = jdbc.queryForMap(
                "SELECT request_code, created_at, quantity, unit_price FROM specimen_requests WHERE id = ?", requestId);
        List<Map<String, Object>> linesBefore = jdbc.queryForList(
                "SELECT * FROM collection_line_items WHERE specimen_request_id = ? ORDER BY line_number", requestId);
        Map<String, Object> criteriaBefore = jdbc.queryForMap(
                "SELECT * FROM collection_requirements WHERE specimen_request_id = ?", requestId);
        assertEquals("PENDING", status(requestId));

        // Create Proposal: the form saves a draft linked to the request, then submits it
        ProposalRequest body = complete(requestId);
        ProposalResponse draft = proposalService.createDraft(org, body, "supplier@a.test");
        assertEquals("PENDING", status(requestId), "a draft doesn't change the request status");
        ProposalResponse submitted = proposalService.submit(org.getId(), draft.id(), body, "supplier@a.test");

        // Proposal stored with its own id, linked to the request by its database id, with the original Request ID
        assertEquals(ProposalStatus.SUBMITTED, submitted.status());
        assertEquals(requestId, submitted.requestId());
        assertEquals(String.valueOf(request.getRequestCode()), submitted.requestNumber());
        Map<String, Object> row = jdbc.queryForMap("SELECT * FROM proposals WHERE id = ?", submitted.id());
        assertEquals(requestId, ((Number) row.get("request_id")).longValue());
        assertEquals(org.getId(), ((Number) row.get("organization_id")).longValue());
        assertEquals("SUBMITTED", row.get("status"));
        assertEquals("supplier@a.test", row.get("submitted_by_email"));
        assertNotNull(row.get("submitted_at"));
        // Supplier pricing, calculated by the server: 3 × 40.00 + 2 × 200.00 = 520.00
        assertEquals(new BigDecimal("520.00"), row.get("total_amount"));
        assertEquals(2, count("SELECT count(*) FROM proposal_line_items WHERE proposal_id = " + submitted.id()));

        // The request moved to PROPOSAL_SUBMITTED; nothing else about it changed
        assertEquals("PROPOSAL_SUBMITTED", status(requestId));
        assertEquals(requestBefore, jdbc.queryForMap(
                "SELECT request_code, created_at, quantity, unit_price FROM specimen_requests WHERE id = ?", requestId));
        assertEquals(linesBefore, jdbc.queryForList(
                "SELECT * FROM collection_line_items WHERE specimen_request_id = ? ORDER BY line_number", requestId));
        assertEquals(criteriaBefore, jdbc.queryForMap(
                "SELECT * FROM collection_requirements WHERE specimen_request_id = ?", requestId));

        // The Request page lists it with the new status and the proposal's own amount; the request stays unpriced
        SpecimenRequestResponse listed = requestService.listForOrganization(org.getId()).get(0);
        assertEquals(RequestStatus.PROPOSAL_SUBMITTED, listed.status());
        assertNull(listed.collectionLineItems().getGrandTotal());
        assertEquals(1, listed.proposals().size());
        assertEquals(submitted.id(), listed.proposals().get(0).proposalId());
        assertEquals(new BigDecimal("520.00"), listed.proposals().get(0).totalAmount());

        // Submitting the same proposal again is refused (no duplicate)
        assertThrows(ProposalNotEditableException.class,
                () -> proposalService.submit(org.getId(), draft.id(), body, "supplier@a.test"));
        assertEquals(1, count("SELECT count(*) FROM proposals WHERE status = 'SUBMITTED'"));
    }

    @Test
    void requesterSavesWithoutPricingThenSuppliersQuoteEachLine() {
        // 1. The request creator saves Collection Requirements with no quantity or pricing at all
        CollectionLineItemsDto request = savedRequest();
        Long requestId = request.getRequestId();
        assertNull(request.getGrandTotal());
        List<Map<String, Object>> lines = jdbc.queryForList("SELECT id, line_number, quantity, unit_price, line_total "
                + "FROM collection_line_items WHERE specimen_request_id = ? ORDER BY line_number", requestId);
        assertEquals(2, lines.size());
        lines.forEach(l -> {
            assertNull(l.get("quantity"));
            assertNull(l.get("unit_price"));
            assertNull(l.get("line_total"));
        });
        assertNull(jdbc.queryForMap("SELECT quantity, unit_price FROM specimen_requests WHERE id = ?", requestId).get("quantity"));
        SpecimenRequestResponse awaiting = requestService.listForOrganization(org.getId()).get(0);
        assertEquals(List.of(), awaiting.proposals(), "Awaiting Proposal");

        // 2. Two suppliers quote the request's lines with their own quantities and unit prices
        ProposalRequest a = quoting(requestId, quote(1, "3", "19.99", "59.97"), quote(2, "2", "150.50", "301.00"));
        a.setTotalAmount(new BigDecimal("360.97"));
        ProposalResponse first = proposalService.submit(org.getId(),
                proposalService.createDraft(org, a, "a@a.test").id(), a, "a@a.test");
        ProposalRequest b = quoting(requestId, quote(1, "5", "10.00", null), quote(2, "1", "99.99", null));
        ProposalResponse second = proposalService.submit(org.getId(),
                proposalService.createDraft(org, b, "b@a.test").id(), b, "b@a.test");

        assertEquals(new BigDecimal("360.97"), first.totalAmount());
        assertEquals(new BigDecimal("149.99"), second.totalAmount());
        assertEquals("Serum", first.lineItems().get(0).title(), "the request's own product type");
        assertEquals("Fasting", first.lineItems().get(0).description(), "the request's own description");
        assertEquals(List.of(1, 2), first.lineItems().stream().map(ProposalResponse.LineItem::requestLineItem).toList());

        // Each proposal line points at its original request line; the request lines stay unpriced
        for (Long proposalId : List.of(first.id(), second.id())) {
            List<Map<String, Object>> stored = jdbc.queryForList("SELECT request_line_item_id FROM proposal_line_items "
                    + "WHERE proposal_id = ? ORDER BY position", proposalId);
            assertEquals(lines.get(0).get("id"), stored.get(0).get("request_line_item_id"));
            assertEquals(lines.get(1).get("id"), stored.get(1).get("request_line_item_id"));
        }
        assertEquals(lines, jdbc.queryForList("SELECT id, line_number, quantity, unit_price, line_total "
                + "FROM collection_line_items WHERE specimen_request_id = ? ORDER BY line_number", requestId));
        assertEquals("PROPOSAL_SUBMITTED", status(requestId));

        // 3. The Request page shows each quote within its own proposal record
        SpecimenRequestResponse listed = requestService.listForOrganization(org.getId()).get(0);
        assertNull(listed.collectionLineItems().getGrandTotal());
        assertEquals(List.of(first.id(), second.id()),
                listed.proposals().stream().map(SpecimenRequestResponse.SubmittedProposal::proposalId).toList());
        assertEquals(new BigDecimal("149.99"), listed.proposals().get(1).totalAmount());

        // A whole-number quantity is required and tampered totals are refused
        ProposalRequest fractional = quoting(requestId, quote(1, "1.5", "1", null), quote(2, "1", "1", null));
        Long draftId = proposalService.createDraft(org, quoting(requestId, quote(1, "1", "1", null), quote(2, "1", "1", null)),
                "c@a.test").id();
        assertTrue(assertThrows(ProposalValidationException.class,
                () -> proposalService.submit(org.getId(), draftId, fractional, "c@a.test"))
                .getErrors().containsKey("lineItems.0.quantity"));
        ProposalRequest tampered = quoting(requestId, quote(1, "1", "1", "999.00"), quote(2, "1", "1", null));
        assertTrue(assertThrows(ProposalValidationException.class,
                () -> proposalService.submit(org.getId(), draftId, tampered, "c@a.test"))
                .getErrors().containsKey("lineItems.0.lineTotal"));
    }

    @Test
    void startupMakesRequestPricingOptionalWithoutTouchingRows() {
        // The columns as the earlier schema created them (no rows yet, so NOT NULL can be put back)
        jdbc.execute("ALTER TABLE collection_line_items ALTER COLUMN quantity SET NOT NULL");
        jdbc.execute("ALTER TABLE collection_line_items ALTER COLUMN unit_price SET NOT NULL");
        jdbc.execute("ALTER TABLE collection_line_items ALTER COLUMN line_total SET NOT NULL");

        quotationSchema.update();
        quotationSchema.update(); // idempotent

        assertEquals(0, count("SELECT count(*) FROM information_schema.columns WHERE table_name = 'collection_line_items' "
                + "AND column_name IN ('quantity', 'unit_price', 'line_total') AND is_nullable = 'NO'"));
        assertEquals(1, count("SELECT count(*) FROM information_schema.columns WHERE table_name = 'proposal_line_items' "
                + "AND column_name = 'request_line_item_id'"));
        assertNotNull(savedRequest().getRequestId());
    }

    @Test
    void manyProposalsPerRequestEachWithItsOwnId() {
        Long requestId = savedRequest().getRequestId();
        ProposalRequest body = complete(requestId);
        Long first = proposalService.submit(org.getId(), proposalService.createDraft(org, body, "a@a.test").id(), body, "a@a.test").id();
        Long second = proposalService.submit(org.getId(), proposalService.createDraft(org, body, "b@a.test").id(), body, "b@a.test").id();

        assertNotEquals(first, second);
        assertEquals(2, count("SELECT count(*) FROM proposals WHERE request_id = " + requestId));
        assertEquals("PROPOSAL_SUBMITTED", status(requestId));
    }

    @Test
    void failedSubmissionChangesNothing() {
        Long requestId = savedRequest().getRequestId();
        ProposalRequest body = complete(requestId);
        Long draftId = proposalService.createDraft(org, body, "a@a.test").id();
        body.setProposalType(null);

        assertThrows(ProposalValidationException.class, () -> proposalService.submit(org.getId(), draftId, body, "a@a.test"));
        assertEquals("PENDING", status(requestId));
        assertEquals("DRAFT", jdbc.queryForObject("SELECT status FROM proposals WHERE id = ?", String.class, draftId));
    }

    @Test
    void anotherCompanyCannotProposeAgainstTheRequestOrSeeTheProposal() {
        Long requestId = savedRequest().getRequestId();
        ProposalRequest body = complete(requestId);
        ProposalValidationException ex = assertThrows(ProposalValidationException.class,
                () -> proposalService.createDraft(otherOrg, body, "x@b.test"));
        assertTrue(ex.getErrors().containsKey("requestId"));

        Long mine = proposalService.createDraft(org, body, "a@a.test").id();
        assertThrows(Exception.class, () -> proposalService.get(otherOrg.getId(), mine));
        assertEquals(0, proposalService.list(otherOrg.getId()).size());
        assertEquals("PENDING", status(requestId));
    }

    @Test
    void cancelledRequestTakesNoProposal() {
        Long requestId = savedRequest().getRequestId();
        requestService.cancel(org.getId(), requestId);
        ProposalRequest body = complete(requestId);
        Long draftId = proposalService.createDraft(org, body, "a@a.test").id();

        assertThrows(ProposalValidationException.class, () -> proposalService.submit(org.getId(), draftId, body, "a@a.test"));
        assertEquals("CANCELLED", status(requestId));
    }

    @Test
    void startupWidensAnOldStatusConstraintWithoutTouchingRows() {
        Long requestId = savedRequest().getRequestId();
        // Recreate the constraint Hibernate made before PROPOSAL_SUBMITTED existed
        jdbc.execute("ALTER TABLE specimen_requests DROP CONSTRAINT IF EXISTS ck_specimen_requests_status");
        jdbc.execute("ALTER TABLE specimen_requests DROP CONSTRAINT IF EXISTS specimen_requests_status_check");
        jdbc.execute("ALTER TABLE specimen_requests ADD CONSTRAINT specimen_requests_status_check "
                + "CHECK (status IN ('PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'CANCELLED'))");

        statusSchema.update();
        statusSchema.update(); // idempotent

        assertEquals(1, count("SELECT count(*) FROM pg_constraint WHERE conrelid = 'specimen_requests'::regclass "
                + "AND contype = 'c' AND pg_get_constraintdef(oid) ILIKE '%status%'"));
        jdbc.update("UPDATE specimen_requests SET status = 'PROPOSAL_SUBMITTED' WHERE id = ?", requestId);
        assertEquals("PROPOSAL_SUBMITTED", status(requestId));
        assertThrows(Exception.class, () -> jdbc.update("UPDATE specimen_requests SET status = 'BOGUS' WHERE id = ?", requestId));
    }

    private String status(Long requestId) {
        return jdbc.queryForObject("SELECT status FROM specimen_requests WHERE id = ?", String.class, requestId);
    }

    private int count(String sql) {
        Integer value = jdbc.queryForObject(sql, Integer.class);
        return value == null ? 0 : value;
    }

    /** A proposal against `requestId` with every mandatory field answered. */
    private static ProposalRequest complete(Long requestId) {
        ProposalRequest r = new ProposalRequest();
        r.setRequestId(requestId);
        r.setProposalType(ProposalType.SOW);
        r.setCurrency("USD");
        r.setLineItems(new ArrayList<>(List.of(line("Serum", "3", "40.00"), line("FFPE Block", "2", "200.00"))));
        r.setTurnaroundMin(2);
        r.setTurnaroundMax(4);
        r.setTurnaroundUnit(TurnaroundUnit.WEEKS);
        r.setNoExpiration(true);
        r.setMessage("Our offer for this request.");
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

    /** complete() quoting the request's own lines, without discount, shipping or tax. */
    private static ProposalRequest quoting(Long requestId, ProposalRequest.LineItem... lines) {
        ProposalRequest r = complete(requestId);
        r.setLineItems(new ArrayList<>(List.of(lines)));
        return r;
    }

    private static ProposalRequest.LineItem quote(int requestLine, String qty, String unitPrice, String lineTotal) {
        ProposalRequest.LineItem l = new ProposalRequest.LineItem();
        l.setRequestLineItem(requestLine);
        l.setQuantity(new BigDecimal(qty));
        l.setBasePrice(new BigDecimal(unitPrice));
        l.setLineTotal(lineTotal == null ? null : new BigDecimal(lineTotal));
        return l;
    }

    private static ProposalRequest.LineItem line(String title, String qty, String price) {
        ProposalRequest.LineItem l = new ProposalRequest.LineItem();
        l.setTitle(title);
        l.setDescription("Offer for " + title);
        l.setQuantity(new BigDecimal(qty));
        l.setBasePrice(new BigDecimal(price));
        return l;
    }

    private static Organization organization(String email) {
        Organization o = new Organization();
        o.setFirstName("Test");
        o.setLastName("User");
        o.setEmail(email);
        o.setPassword("x");
        o.setPhoneNumber("1234567890");
        o.setAcceptedTerms(true);
        o.setOrganizationName("Test Org " + email);
        o.setOrganizationType("OTHER");
        o.setCountry("US");
        o.setStateProvince("CA");
        o.setCity("Town");
        o.setPurposes("RESEARCH");
        o.setStatus("VERIFIED");
        return o;
    }
}
