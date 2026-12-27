package com.example.demo.dto;

import java.util.List;

/**
 * GET /api/billing/bank-accounts. `configured` is false while the server has no encryption key,
 * in which case accounts can be listed but not added or changed.
 */
public record BankingOverviewResponse(boolean configured, List<BankAccountResponse> accounts) {
}
