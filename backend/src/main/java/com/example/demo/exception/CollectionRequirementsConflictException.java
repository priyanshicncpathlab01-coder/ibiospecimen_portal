package com.example.demo.exception;

/** 409: requirements already exist (on create) or were changed by someone else since they were loaded (on update). */
public class CollectionRequirementsConflictException extends RuntimeException {

    public CollectionRequirementsConflictException(String message) {
        super(message);
    }
}
