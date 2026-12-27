package com.example.demo.exception;

/** The organization already has the maximum number of bank accounts (answered with 409). */
public class BankAccountLimitException extends RuntimeException {

    public BankAccountLimitException(String message) {
        super(message);
    }
}
