package com.example.demo.exception;

/** Thrown when a company tries to cancel a request that is no longer PENDING. */
public class RequestNotCancellableException extends RuntimeException {

    public RequestNotCancellableException(String message) {
        super(message);
    }
}
