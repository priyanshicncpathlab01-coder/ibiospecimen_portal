package com.example.demo.exception;

import java.util.Map;

/** Every problem found in a proposal at once, keyed by form field path (e.g. "lineItems.0.title"). Answered with 400. */
public class ProposalValidationException extends RuntimeException {

    private final Map<String, String> errors;

    public ProposalValidationException(String message, Map<String, String> errors) {
        super(message);
        this.errors = Map.copyOf(errors);
    }

    public Map<String, String> getErrors() {
        return errors;
    }
}
