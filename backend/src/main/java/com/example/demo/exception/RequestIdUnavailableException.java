package com.example.demo.exception;

/** 409: no three-digit Request ID is free (all used or reserved), or none could be reserved right now. */
public class RequestIdUnavailableException extends RuntimeException {

    public RequestIdUnavailableException(String message) {
        super(message);
    }
}
