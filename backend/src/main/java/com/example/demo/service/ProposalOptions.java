package com.example.demo.service;

import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Allowed codes of the proposal form. Must match src/utils/proposals.js (which holds the labels).
 */
public final class ProposalOptions {

    private ProposalOptions() {
    }

    // Same list as the Banking page's currency choice (src/utils/banking.js CURRENCIES)
    public static final List<String> CURRENCIES = List.of("USD", "EUR", "GBP", "INR", "CHF", "CAD", "AUD", "JPY", "CNY", "SGD");
    public static final String DEFAULT_CURRENCY = "USD";

    public static final String OTHER = "OTHER";

    // ---- Multiple-choice questions: question code → allowed choices ----
    public static final String Q_CONSENT = "CONSENT_STATUS";
    public static final String Q_ETHICS = "ETHICAL_APPROVAL";
    public static final String Q_COUNTRIES = "COLLECTION_COUNTRY";
    public static final String Q_AGE = "DONOR_AGE";

    public static final Map<String, Set<String>> MULTI_CHOICES = Map.of(
            Q_CONSENT, Set.of("FULL_CONSENT", "NO_CONSENT", "NEXT_OF_KIN_CONSENT", "UNKNOWN"),
            Q_ETHICS, Set.of("IRB_APPROVED", "IRB_CONSENT_WAIVER", "NO_IRB", "UNKNOWN", "CLIENT_IRB_REQUIRED", OTHER),
            Q_COUNTRIES, Set.of("US", "GB", "DE", "FR", "SE", "CA", "RU", "UA", "IN", "CN", OTHER),
            Q_AGE, Set.of("ADULT", "ELDERLY", "CHILD", "NEONATAL", "FETAL_HESC", "UNKNOWN"));

    // ---- Single-choice questions ----
    public static final String ICF_ATTACHED = "ATTACHED_TO_SOW";
    public static final Set<String> ICF_PROVISION = Set.of(ICF_ATTACHED, "PROVIDED_IN_RFI", "NOT_ATTACHED");
    public static final Set<String> YES_NO = Set.of("YES", "NO");
    public static final Set<String> POST_MORTEM = Set.of("YES", "NO", "BOTH", "UNKNOWN");
    public static final Set<String> HEALTH_STATE = Set.of("DISEASED", "HEALTHY", "BOTH", "UNKNOWN");
    public static final Set<String> VULNERABLE = Set.of("YES", "NO", "UNKNOWN");
    public static final Set<String> PATHOGEN = Set.of("TESTED_NEGATIVE", "TESTED_POSITIVE", "NOT_TESTED");
    public static final Set<String> ANONYMIZATION = Set.of("ANONYMISED", "CODED", "BOTH", OTHER);

    // A consent waiver brings restrictions of use (e.g. no identifiable analysis) that must be listed
    public static final String ETHICS_CONSENT_WAIVER = "IRB_CONSENT_WAIVER";

    // ---- Supplemental files ----
    public static final int MAX_ATTACHMENTS = 10;
    public static final long MAX_ATTACHMENT_BYTES = 10L * 1024 * 1024;
    public static final Map<String, String> ATTACHMENT_TYPES = Map.ofEntries(
            Map.entry("pdf", "application/pdf"),
            Map.entry("doc", "application/msword"),
            Map.entry("docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
            Map.entry("xls", "application/vnd.ms-excel"),
            Map.entry("xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
            Map.entry("csv", "text/csv"),
            Map.entry("txt", "text/plain"),
            Map.entry("png", "image/png"),
            Map.entry("jpg", "image/jpeg"),
            Map.entry("jpeg", "image/jpeg"));
}
