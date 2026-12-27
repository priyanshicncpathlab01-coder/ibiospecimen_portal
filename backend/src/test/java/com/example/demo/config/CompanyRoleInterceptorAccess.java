package com.example.demo.config;

import com.example.demo.entity.CompanyRole;

import java.util.Set;

/** Test-only bridge to the package-private rule table in CompanyRoleInterceptor. */
public final class CompanyRoleInterceptorAccess {

    private CompanyRoleInterceptorAccess() {
    }

    public static Set<CompanyRole> allowed(String method, String path) {
        return CompanyRoleInterceptor.allowedRoles(method, path);
    }
}
