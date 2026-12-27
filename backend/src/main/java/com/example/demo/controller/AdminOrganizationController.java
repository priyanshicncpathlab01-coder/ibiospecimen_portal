package com.example.demo.controller;

import com.example.demo.dto.AdminOrganizationResponse;
import com.example.demo.service.OrganizationService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Verification queue for platform administrators. SecurityConfig restricts /api/admin/** to ROLE_PLATFORM_ADMIN. */
@RestController
@RequestMapping("/api/admin/organizations")
public class AdminOrganizationController {

    private final OrganizationService organizationService;

    public AdminOrganizationController(OrganizationService organizationService) {
        this.organizationService = organizationService;
    }

    /** GET /api/admin/organizations?status=PENDING,UNDER_REVIEW → organizations with company details and contacts. */
    @GetMapping
    public List<AdminOrganizationResponse> list(@RequestParam(defaultValue = "PENDING") List<String> status) {
        return organizationService.listForReview(status);
    }
}
