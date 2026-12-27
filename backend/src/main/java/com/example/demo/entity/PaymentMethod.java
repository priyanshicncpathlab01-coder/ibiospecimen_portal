package com.example.demo.entity;

/** How a company prefers to receive payments. Must match PAYMENT_METHODS in src/utils/banking.js. */
public enum PaymentMethod {
    BANK_TRANSFER,
    INTERNATIONAL_WIRE,
    ACH,
    SEPA
}
