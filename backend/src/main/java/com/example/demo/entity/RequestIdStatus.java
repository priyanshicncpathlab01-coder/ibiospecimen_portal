package com.example.demo.entity;

/** Life cycle of one three-digit Request ID in the request_ids pool. */
public enum RequestIdStatus {
    /** Free to hand out. */
    AVAILABLE,
    /** Handed to a user for a form that isn't saved yet; reusable by others once expires_at has passed. */
    RESERVED,
    /** Belongs to a saved specimen request. Never handed out again. */
    USED
}
