package com.example.demo.entity;

/**
 * Whether the platform has checked a bank account. New and materially changed accounts start as PENDING_VERIFICATION;
 * only platform staff move them on, never the company itself.
 */
public enum BankAccountStatus {
    PENDING_VERIFICATION,
    VERIFIED,
    REJECTED
}
