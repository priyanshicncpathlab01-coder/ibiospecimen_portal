package com.example.demo.exception;

import lombok.Getter;

/**
 * A single-field validation failure that can't be expressed with a plain annotation
 * (e.g. organization.typeOther is required only when organization.type is OTHER).
 */
@Getter
public class InvalidFieldException extends RuntimeException {

    private final String field;

    public InvalidFieldException(String field, String message) {
        super(message);
        this.field = field;
    }
}
