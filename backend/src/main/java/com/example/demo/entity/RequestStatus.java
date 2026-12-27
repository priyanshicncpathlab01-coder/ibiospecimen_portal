package com.example.demo.entity;

/** Lifecycle of a specimen request. Values must match REQUEST_STATUSES in src/utils/constants.js. */
public enum RequestStatus {
    // Every new request starts here; only PENDING requests can be cancelled by the company
    PENDING,
    // Set from PENDING when a proposal against the request is submitted (ProposalService.submit). Same transaction as
    // the proposal, so a failed submission leaves the status unchanged.
    PROPOSAL_SUBMITTED,
    UNDER_REVIEW,
    APPROVED,
    REJECTED,
    CANCELLED
}
