package com.example.demo.exception;

/** The organization already has a bank account with this number (answered with 409 on the accountNumber field). */
public class DuplicateBankAccountException extends RuntimeException {

    public DuplicateBankAccountException() {
        super("This bank account is already saved for your company.");
    }
}
