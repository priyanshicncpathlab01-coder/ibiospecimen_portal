package com.example.demo.exception;

/** The proposal (or one of its files) doesn't exist or belongs to another organization. Answered with 404 either way. */
public class ProposalNotFoundException extends RuntimeException {

    public ProposalNotFoundException() {
        super("Proposal not found");
    }
}
