package com.example.demo.exception;

/** 404: the request doesn't exist, belongs to another organization, or has nothing saved yet for the asked resource. */
public class SpecimenRequestNotFoundException extends RuntimeException {

    public SpecimenRequestNotFoundException(String message) {
        super(message);
    }
}
