package com.example.demo.exception;

import org.springframework.http.HttpStatus;

/**
 * Manage Users / invitation failures that map straight to an HTTP status (see GlobalExceptionHandler).
 * `field`, when set, is the form field the message belongs to.
 */
public class CompanyUserException extends RuntimeException {

    private final HttpStatus status;
    private final String field;

    public CompanyUserException(HttpStatus status, String message) {
        this(status, message, null);
    }

    public CompanyUserException(HttpStatus status, String message, String field) {
        super(message);
        this.status = status;
        this.field = field;
    }

    public HttpStatus getStatus() {
        return status;
    }

    public String getField() {
        return field;
    }

    public static CompanyUserException forbidden(String message) {
        return new CompanyUserException(HttpStatus.FORBIDDEN, message);
    }

    public static CompanyUserException notFound(String message) {
        return new CompanyUserException(HttpStatus.NOT_FOUND, message);
    }

    public static CompanyUserException conflict(String message, String field) {
        return new CompanyUserException(HttpStatus.CONFLICT, message, field);
    }
}
