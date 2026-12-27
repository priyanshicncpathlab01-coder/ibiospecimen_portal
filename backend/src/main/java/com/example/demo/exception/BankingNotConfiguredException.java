package com.example.demo.exception;

/** Banking details can't be saved because app.banking.encryption-key is not set (answered with 503). */
public class BankingNotConfiguredException extends RuntimeException {

    public BankingNotConfiguredException() {
        super("Banking details can't be saved yet because secure storage isn't configured on the server. "
                + "Please contact your platform administrator.");
    }
}
