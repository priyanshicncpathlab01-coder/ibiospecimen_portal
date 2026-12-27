package com.example.demo.entity;

/**
 * A person's business role on the Site Profile. Describes their job only and grants no permissions (those come from
 * CompanyRole). The first four reuse the ContactRole options; values must match BUSINESS_ROLES in src/utils/siteProfile.js.
 */
public enum BusinessRole {
    MANAGING_DIRECTOR,
    BIOBANK_REPRESENTATIVE,
    QA_REPRESENTATIVE,
    ACCOUNT_MANAGER,
    SALES,
    FINANCE
}
