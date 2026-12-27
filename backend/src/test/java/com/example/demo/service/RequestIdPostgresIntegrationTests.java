package com.example.demo.service;

import com.example.demo.dto.CollectionLineItemsDto;
import com.example.demo.dto.SpecimenRequestResponse;
import com.example.demo.entity.Organization;
import com.example.demo.entity.YesNoChoice;
import com.example.demo.exception.CollectionRequirementsConflictException;
import com.example.demo.exception.InvalidFieldException;
import com.example.demo.exception.RequestIdUnavailableException;
import com.example.demo.repository.OrganizationRepository;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTimeoutPreemptively;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Request IDs against a real PostgreSQL (row locks, SKIP LOCKED and the UNIQUE constraint can't be faked).
 * Uses its own database, portal_request_id_test, created here and rebuilt by Hibernate (create-drop), so portal_db is
 * never touched. Runs only when DB_PASSWORD is set, e.g. in PowerShell:
 * $env:DB_PASSWORD='...'; ./mvnw test -Dtest=RequestIdPostgresIntegrationTests
 */
@SpringBootTest
@EnabledIfEnvironmentVariable(named = "DB_PASSWORD", matches = ".+")
class RequestIdPostgresIntegrationTests {

    private static final String TEST_DB = "portal_request_id_test";
    private static final String SERVER = System.getenv().getOrDefault("DB_TEST_SERVER", "jdbc:postgresql://localhost:5432/");
    private static final String USER = System.getenv().getOrDefault("DB_USERNAME", "postgres");
    private static final String PASSWORD = System.getenv("DB_PASSWORD");

    @Autowired
    private RequestIdService requestIdService;
    @Autowired
    private CollectionRequirementService requirementService;
    @Autowired
    private CollectionLineItemService lineItemService;
    @Autowired
    private CollectionRequirementSchema schema;
    @Autowired
    private SpecimenRequestService requestService;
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
        registry.add("spring.datasource.hikari.maximum-pool-size", () -> "40");
    }

    @BeforeEach
    void resetData() {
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

    @Test
    void poolIsSeededWithExactly900CodesAndConstraintsExist() {
        assertEquals(900, count("SELECT count(*) FROM request_ids"));
        assertEquals(100, count("SELECT min(code) FROM request_ids"));
        assertEquals(999, count("SELECT max(code) FROM request_ids"));
        assertEquals(1, count("SELECT count(*) FROM pg_indexes WHERE indexname = 'uk_specimen_requests_request_code' "
                + "AND indexdef LIKE 'CREATE UNIQUE INDEX%'"));
        assertThrows(DataIntegrityViolationException.class,
                () -> jdbc.update("INSERT INTO request_ids (code, status) VALUES (1000, 'AVAILABLE')"));
    }

    @Test
    void generatedIdIsThreeDigitsReservedForTheUserAndCompany() {
        RequestIdService.Reservation r = requestIdService.reserve(org.getId(), "user@a.test");
        assertTrue(r.requestCode() >= 100 && r.requestCode() <= 999);
        assertEquals("RESERVED", jdbc.queryForObject("SELECT status FROM request_ids WHERE code = ?", String.class,
                r.requestCode()));
        assertEquals(org.getId(), jdbc.queryForObject("SELECT organization_id FROM request_ids WHERE code = ?",
                Long.class, r.requestCode()));
        assertEquals("user@a.test", jdbc.queryForObject("SELECT reserved_by_email FROM request_ids WHERE code = ?",
                String.class, r.requestCode()));
    }

    @Test
    void simultaneousGenerationNeverHandsOutTheSameId() throws Exception {
        int callers = 300;
        ExecutorService pool = Executors.newFixedThreadPool(32);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<Integer>> results = new ArrayList<>();
        for (int i = 0; i < callers; i++) {
            String email = "user" + i + "@a.test";
            results.add(pool.submit(() -> {
                start.await();
                return requestIdService.reserve(org.getId(), email).requestCode();
            }));
        }
        start.countDown();
        Set<Integer> codes = new HashSet<>();
        for (Future<Integer> f : results) {
            codes.add(f.get());
        }
        pool.shutdown();
        assertEquals(callers, codes.size(), "every caller got a different Request ID");
        assertEquals(callers, count("SELECT count(*) FROM request_ids WHERE status = 'RESERVED'"));
        System.out.println("[concurrency] " + callers + " simultaneous reservations -> " + codes.size() + " distinct IDs");
    }

    @Test
    void savingCreatesTheRequestUnderItsIdWithAllLineItemsAndListsIt() {
        int code = requestIdService.reserve(org.getId(), "user@a.test").requestCode();
        CollectionLineItemsDto body = lineItems(code,
                line("Serum", "Fasting\nEDTA tubes", "3", "19.99"),
                line("FFPE Block", null, "2", "150.50"),
                line("Plasma", "", "1", "0"));

        CollectionLineItemsDto saved = lineItemService.createWithNewRequest(org, body, "user@a.test");

        assertEquals(code, saved.getRequestCode());
        assertEquals(null, saved.getGrandTotal(), "no pricing: suppliers quote it in proposals");
        assertEquals(code, count("SELECT request_code FROM specimen_requests WHERE id = " + saved.getRequestId()));
        assertEquals("USED", jdbc.queryForObject("SELECT status FROM request_ids WHERE code = ?", String.class, code));
        assertEquals(saved.getRequestId(), jdbc.queryForObject(
                "SELECT specimen_request_id FROM request_ids WHERE code = ?", Long.class, code));

        // Stored rows: numbered 1..3, all under the same request, without quantity or pricing (even when sent)
        List<Map<String, Object>> rows = jdbc.queryForList("SELECT line_number, product_type, description, quantity, "
                + "unit_price, line_total, specimen_request_id FROM collection_line_items ORDER BY line_number");
        assertEquals(3, rows.size());
        assertEquals(List.of(1, 2, 3), rows.stream().map(r -> r.get("line_number")).toList());
        rows.forEach(r -> {
            assertEquals(null, r.get("quantity"));
            assertEquals(null, r.get("unit_price"));
            assertEquals(null, r.get("line_total"));
        });
        assertEquals("Fasting\nEDTA tubes", rows.get(0).get("description"));
        assertEquals(null, rows.get(2).get("description"));
        rows.forEach(r -> assertEquals(saved.getRequestId(), ((Number) r.get("specimen_request_id")).longValue()));
        assertEquals(null, jdbc.queryForObject("SELECT quantity FROM specimen_requests WHERE id = ?", Integer.class,
                saved.getRequestId()));

        // Patient Criteria: one collection_requirements row for the same request, patient columns only
        Map<String, Object> criteria = jdbc.queryForMap("SELECT * FROM collection_requirements WHERE specimen_request_id = ?",
                saved.getRequestId());
        assertEquals(18, criteria.get("min_age"));
        assertEquals(65, criteria.get("max_age"));
        assertEquals("YEARS", criteria.get("age_unit"));
        assertEquals("HISPANIC_OR_LATINO", criteria.get("ethnicity"));
        assertEquals("UNKNOWN", criteria.get("sex"));
        assertEquals("ASIAN", criteria.get("race"));
        assertEquals("NO", criteria.get("unique_patients_required"));
        assertEquals("UNKNOWN", criteria.get("disease_stage"));
        assertEquals("Rare Disease Typed By Hand", criteria.get("primary_disease"));
        assertEquals(null, criteria.get("patient_additional_info"));
        // Specimen Criteria in the same row (defaults), certifications in the existing child table
        assertEquals("YES", criteria.get("ex_us_acceptable"));
        assertEquals("Any", criteria.get("histology"));
        assertEquals(null, criteria.get("collected_within_max"));
        assertEquals("YEARS", criteria.get("collected_within_unit"));
        assertEquals("NO", criteria.get("primary_tissue_site_required"));
        assertEquals(null, criteria.get("primary_tissue_site"));
        assertEquals("ANY", criteria.get("tumor_type"));
        assertEquals("NO", criteria.get("normal_adjacent_required"));
        assertEquals("NO", criteria.get("metastatic_site_required"));
        assertEquals(List.of("ANY"), jdbc.queryForList("SELECT certification FROM collection_requirement_certifications "
                + "WHERE collection_requirement_id = ? ORDER BY position", String.class, criteria.get("id")));
        assertEquals(null, criteria.get("delivery_destination"));
        assertEquals(1, count("SELECT count(*) FROM collection_requirements"));

        // Request page and All Company Requests read them back from the database
        List<SpecimenRequestResponse> list = requestService.listForOrganization(org.getId());
        assertEquals(1, list.size());
        assertEquals(String.valueOf(code), list.getFirst().requestNumber());
        CollectionLineItemsDto listed = list.getFirst().collectionLineItems();
        assertEquals(code, listed.getRequestCode());
        assertEquals(List.of("Serum", "FFPE Block", "Plasma"),
                listed.getLineItems().stream().map(CollectionLineItemsDto.LineItem::getProductType).toList());
        assertEquals(null, listed.getGrandTotal());
        assertEquals(List.of(), list.getFirst().proposals(), "awaiting a proposal");
        assertEquals("Rare Disease Typed By Hand", listed.getPatient().getPrimaryDisease());
        assertEquals("UNKNOWN", listed.getPatient().getSex().name());
        assertEquals("ANY", listed.getSpecimen().getTumorType());
        assertEquals(List.of("ANY"), listed.getSpecimen().getSupplierCertifications());
        assertEquals(null, list.getFirst().collectionRequirements(), "not listed as an earlier-form record");
        assertTrue(requestService.listForOrganization(otherOrg.getId()).isEmpty(), "other company doesn't see it");
    }

    @Test
    void additionalInfoAndFilledSpecimenCriteriaAreStoredAndListed() {
        int code = requestIdService.reserve(org.getId(), "user@a.test").requestCode();
        CollectionLineItemsDto body = lineItems(code, line("FFPE Block", null, "2", "10"));
        body.getPatient().setAdditionalInfo("Inclusion: adults\nExclusion: prior chemo");
        body.getSpecimen().setExUsAcceptable(YesNoChoice.NO);
        body.getSpecimen().setHistology("Adenocarcinoma");
        body.getSpecimen().setCollectedWithinLast(5);
        body.getSpecimen().setPrimaryTissueSiteRequired(YesNoChoice.YES);
        body.getSpecimen().setPrimaryTissueSite("Lung");
        body.getSpecimen().setTumorType("PRIMARY");
        body.getSpecimen().setSupplierCertifications(new ArrayList<>(List.of("CAP", "ISO_15189")));
        CollectionLineItemsDto saved = lineItemService.createWithNewRequest(org, body, "user@a.test");

        Map<String, Object> row = jdbc.queryForMap("SELECT * FROM collection_requirements WHERE specimen_request_id = ?",
                saved.getRequestId());
        assertEquals("Inclusion: adults\nExclusion: prior chemo", row.get("patient_additional_info"));
        assertEquals("NO", row.get("ex_us_acceptable"));
        assertEquals(5, row.get("collected_within_max"));
        assertEquals("Lung", row.get("primary_tissue_site"));
        assertEquals(List.of("CAP", "ISO_15189"), jdbc.queryForList("SELECT certification FROM "
                + "collection_requirement_certifications WHERE collection_requirement_id = ? ORDER BY position",
                String.class, row.get("id")));

        CollectionLineItemsDto listed = requestService.listForOrganization(org.getId()).getFirst().collectionLineItems();
        assertEquals("Inclusion: adults\nExclusion: prior chemo", listed.getPatient().getAdditionalInfo());
        assertEquals("Adenocarcinoma", listed.getSpecimen().getHistology());
        assertEquals(5, listed.getSpecimen().getCollectedWithinLast());
        assertEquals("Lung", listed.getSpecimen().getPrimaryTissueSite());
        assertEquals(List.of("CAP", "ISO_15189"), listed.getSpecimen().getSupplierCertifications());
    }

    @Test
    void aFailedSaveLeavesNothingBehind() {
        int code = requestIdService.reserve(org.getId(), "user@a.test").requestCode();
        // A product type longer than the column makes the line-item insert fail after the request row was written
        CollectionLineItemsDto body = lineItems(code, line("Serum", null, "1", "1"), line("x".repeat(300), null, "1", "1"));
        assertThrows(Exception.class, () -> lineItemService.createWithNewRequest(org, body, "user@a.test"));
        assertEquals(0, count("SELECT count(*) FROM specimen_requests"));
        assertEquals(0, count("SELECT count(*) FROM collection_line_items"));
        assertEquals(0, count("SELECT count(*) FROM collection_requirements"));
        assertEquals("RESERVED", jdbc.queryForObject("SELECT status FROM request_ids WHERE code = ?", String.class, code),
                "the Request ID is still reserved, so the user can fix the form and save again");
        assertEquals(code, lineItemService.createWithNewRequest(org,
                lineItems(code, line("Serum", null, "1", "1")), "user@a.test").getRequestCode());
    }

    @Test
    void startupMigrationUpgradesAnOldShapedTable() {
        // The table as the earlier form created it: specimen/shipping columns NOT NULL, sex without UNKNOWN
        jdbc.execute("ALTER TABLE collection_requirements ALTER COLUMN tumor_type SET NOT NULL, "
                + "ALTER COLUMN delivery_destination SET NOT NULL, ALTER COLUMN ex_us_acceptable SET NOT NULL");
        jdbc.execute("ALTER TABLE collection_requirements DROP CONSTRAINT IF EXISTS ck_collection_requirements_sex");
        jdbc.execute("ALTER TABLE collection_requirements DROP CONSTRAINT IF EXISTS collection_requirements_sex_check");
        jdbc.execute("ALTER TABLE collection_requirements ADD CONSTRAINT collection_requirements_sex_check "
                + "CHECK (sex IN ('ALL', 'MALE', 'FEMALE', 'OTHER'))");
        int code = requestIdService.reserve(org.getId(), "user@a.test").requestCode();
        assertThrows(Exception.class, () -> lineItemService.createWithNewRequest(org,
                lineItems(code, line("Serum", null, "1", "1")), "user@a.test"), "old shape refuses the new row");

        schema.update();
        schema.update(); // idempotent

        assertEquals(code, lineItemService.createWithNewRequest(org, lineItems(code, line("Serum", null, "1", "1")),
                "user@a.test").getRequestCode());
        assertEquals("UNKNOWN", jdbc.queryForObject("SELECT sex FROM collection_requirements", String.class));
        assertThrows(DataIntegrityViolationException.class,
                () -> jdbc.update("UPDATE collection_requirements SET sex = 'MARTIAN'"), "sex is still checked");
    }

    @Test
    void earlierSixSectionRecordsAreKeptAndListedAlongsideLineItems() {
        // A request saved with the earlier six-section form
        jdbc.update("INSERT INTO specimen_requests (organization_id, specimen_type, quantity, status, created_at, "
                + "updated_at) VALUES (?, 'SERUM', 4, 'PENDING', now(), now())", org.getId());
        Long legacyId = jdbc.queryForObject("SELECT max(id) FROM specimen_requests", Long.class);
        requirementService.create(org.getId(), legacyId, CollectionRequirementValidationTests.valid(), "user@a.test");

        int code = requestIdService.reserve(org.getId(), "user@a.test").requestCode();
        CollectionLineItemsDto saved = lineItemService.createWithNewRequest(org,
                lineItems(code, line("Plasma", null, "2", "5")), "user@a.test");

        assertEquals(2, count("SELECT count(*) FROM collection_requirements"), "earlier record plus the new criteria");
        assertEquals("Lung and Trachea Cancer", jdbc.queryForObject(
                "SELECT primary_disease FROM collection_requirements WHERE specimen_request_id = ?", String.class, legacyId));
        assertEquals("United States", jdbc.queryForObject(
                "SELECT delivery_destination FROM collection_requirements WHERE specimen_request_id = ?", String.class,
                legacyId), "earlier record's other sections untouched");
        List<SpecimenRequestResponse> list = requestService.listForOrganization(org.getId());
        SpecimenRequestResponse legacy = list.stream().filter(r -> r.id().equals(legacyId)).findFirst().orElseThrow();
        assertEquals("Lung and Trachea Cancer", legacy.collectionRequirements().getPatient().getPrimaryDisease());
        assertEquals(null, legacy.collectionLineItems());
        SpecimenRequestResponse current = list.stream().filter(r -> r.id().equals(saved.getRequestId())).findFirst().orElseThrow();
        assertEquals(null, current.collectionRequirements());
        assertEquals(1, current.collectionLineItems().getLineItems().size());
        assertEquals("Rare Disease Typed By Hand", current.collectionLineItems().getPatient().getPrimaryDisease());

        // The six-section endpoints can't attach a record to a line-item request
        assertThrows(CollectionRequirementsConflictException.class, () -> requirementService.create(org.getId(),
                saved.getRequestId(), CollectionRequirementValidationTests.valid(), "user@a.test"));
        assertThrows(CollectionRequirementsConflictException.class, () -> requirementService.update(org.getId(),
                saved.getRequestId(), CollectionRequirementValidationTests.valid(), "user@a.test"));
    }

    @Test
    void anIdCanOnlyBeSavedOnceAndOnlyByWhoeverReservedIt() {
        int code = requestIdService.reserve(org.getId(), "user@a.test").requestCode();

        // Another company, or another user of the same company, can't use it
        assertRejected(otherOrg, code, "user@a.test");
        assertRejected(org, code, "colleague@a.test");
        // An ID that was never reserved can't be used
        int unreserved = count("SELECT min(code) FROM request_ids WHERE status = 'AVAILABLE'");
        assertRejected(org, unreserved, "user@a.test");

        lineItemService.createWithNewRequest(org, lineItems(code, line("Serum", null, "1", "1")), "user@a.test");
        // Second save with the same ID is refused, and the failed attempts left no stray rows
        assertRejected(org, code, "user@a.test");
        assertEquals(1, count("SELECT count(*) FROM specimen_requests"));
        assertEquals(1, count("SELECT count(*) FROM collection_line_items"));

        // The database itself refuses a duplicate request_code
        assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(
                "INSERT INTO specimen_requests (organization_id, request_code, specimen_type, quantity, status, "
                        + "created_at, updated_at) VALUES (?, ?, 'SERUM', 1, 'PENDING', now(), now())",
                org.getId(), code));
    }

    @Test
    void expiredReservationIsReusedAndTheOldHolderCantSaveIt() {
        int code = requestIdService.reserve(org.getId(), "slow@a.test").requestCode();
        // Abandoned: expired, and it's the only free code left
        jdbc.update("UPDATE request_ids SET expires_at = ? WHERE code = ?", LocalDateTime.now().minusMinutes(1), code);
        jdbc.update("UPDATE request_ids SET status = 'USED' WHERE status = 'AVAILABLE'");

        int reused = requestIdService.reserve(otherOrg.getId(), "fast@b.test").requestCode();
        assertEquals(code, reused);
        assertRejected(org, code, "slow@a.test");
    }

    @Test
    void expiredButUntouchedReservationCanStillBeSaved() {
        int code = requestIdService.reserve(org.getId(), "user@a.test").requestCode();
        jdbc.update("UPDATE request_ids SET expires_at = ? WHERE code = ?", LocalDateTime.now().minusHours(1), code);
        assertEquals(code, lineItemService.createWithNewRequest(org, lineItems(code, line("Serum", null, "1", "1")),
                "user@a.test").getRequestCode());
    }

    @Test
    void oneUserHoldsAtMostFiveUnusedIds() {
        for (int i = 0; i < 8; i++) {
            requestIdService.reserve(org.getId(), "hoarder@a.test");
        }
        assertEquals(RequestIdService.MAX_ACTIVE_PER_USER,
                count("SELECT count(*) FROM request_ids WHERE reserved_by_email = 'hoarder@a.test'"));
    }

    @Test
    void exhaustionFailsFastWithAClearMessage() {
        jdbc.update("UPDATE request_ids SET status = 'USED'");
        RequestIdUnavailableException ex = assertTimeoutPreemptively(Duration.ofSeconds(5),
                () -> assertThrows(RequestIdUnavailableException.class,
                        () -> requestIdService.reserve(org.getId(), "user@a.test")));
        assertEquals(RequestIdService.EXHAUSTED_MESSAGE, ex.getMessage());

        // Reserved by others and not yet expired counts as taken too
        jdbc.update("UPDATE request_ids SET status = 'RESERVED', organization_id = ?, reserved_by_email = 'x@b.test', "
                + "reserved_at = now(), expires_at = ?", otherOrg.getId(), LocalDateTime.now().plusHours(1));
        assertThrows(RequestIdUnavailableException.class, () -> requestIdService.reserve(org.getId(), "user@a.test"));
        System.out.println("[exhaustion] " + ex.getMessage());
    }

    @Test
    void lastFreeIdIsHandedOutThenExhaustion() {
        jdbc.update("UPDATE request_ids SET status = 'USED' WHERE code <> 742");
        assertEquals(742, requestIdService.reserve(org.getId(), "user@a.test").requestCode());
        assertThrows(RequestIdUnavailableException.class, () -> requestIdService.reserve(org.getId(), "u2@a.test"));
    }

    @Test
    void legacyRequestsKeepTheirNumber() {
        jdbc.update("INSERT INTO specimen_requests (organization_id, specimen_type, quantity, status, created_at, "
                + "updated_at) VALUES (?, 'SERUM', 4, 'PENDING', now(), now())", org.getId());
        SpecimenRequestResponse legacy = requestService.listForOrganization(org.getId()).getFirst();
        assertEquals(String.format("REQ-%04d", legacy.id()), legacy.requestNumber());
        assertEquals(null, legacy.requestCode());
        assertNotEquals(0, legacy.id());
    }

    private void assertRejected(Organization organization, int code, String email) {
        CollectionLineItemsDto body = lineItems(code, line("Serum", null, "1", "1"));
        InvalidFieldException ex = assertThrows(InvalidFieldException.class,
                () -> lineItemService.createWithNewRequest(organization, body, email));
        assertEquals("requestCode", ex.getField());
    }

    private static CollectionLineItemsDto lineItems(int code, CollectionLineItemsDto.LineItem... lines) {
        return CollectionLineItemServiceTests.body(code, lines);
    }

    private static CollectionLineItemsDto.LineItem line(String type, String description, String qty, String price) {
        return CollectionLineItemServiceTests.line(type, description, qty, price);
    }

    private int count(String sql) {
        Integer value = jdbc.queryForObject(sql, Integer.class);
        return value == null ? 0 : value;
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
