package com.example.demo.entity;

/** INACTIVE users keep their record but can't sign in, and any session they hold stops working on its next request. */
public enum CompanyUserStatus {
    ACTIVE,
    INACTIVE
}
