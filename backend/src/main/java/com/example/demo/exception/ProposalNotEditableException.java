package com.example.demo.exception;

/** The proposal was already submitted, so it can no longer be changed (also stops a double submit). Answered with 409. */
public class ProposalNotEditableException extends RuntimeException {

    public ProposalNotEditableException() {
        super("This proposal has already been submitted and can no longer be changed.");
    }
}
