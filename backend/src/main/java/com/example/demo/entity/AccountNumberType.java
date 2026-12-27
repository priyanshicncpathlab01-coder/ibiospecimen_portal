package com.example.demo.entity;

/** Whether a stored account identifier is a domestic account number or an IBAN. Must match src/utils/banking.js. */
public enum AccountNumberType {
    ACCOUNT_NUMBER,
    IBAN
}
