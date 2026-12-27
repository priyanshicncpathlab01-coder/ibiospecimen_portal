package com.example.demo.entity;

/**
 * Role of a person inside their company (Billing › Manage Users). Values must match COMPANY_ROLES in
 * src/utils/companyUsers.js. The account that registered the company is always a COMPANY_ADMIN (the owner).
 */
public enum CompanyRole {
    COMPANY_ADMIN,
    MANAGER,
    REQUEST_MANAGER,
    BILLING_MANAGER,
    VIEWER
}
