package com.example.demo.dto;

import java.math.BigDecimal;
import java.util.List;

/**
 * GET /api/proposals/options: everything the form chooses from, read from existing records and server configuration.
 * Lists may be empty (e.g. no tax categories configured yet); the form explains that instead of inventing values.
 */
public record ProposalOptionsResponse(
        BigDecimal transactionFeePercent,
        List<String> currencies,
        List<TaxCategoryOption> taxCategories,
        List<ShippingAddressOption> shippingAddresses,
        List<LegalEntityResponse> legalEntities,
        AttachmentRules attachmentRules) {

    public record TaxCategoryOption(Long id, String code, String name, String description) {
    }

    public record ShippingAddressOption(String key, AddressResponse address) {
    }

    public record AttachmentRules(int maxFiles, long maxFileBytes, List<String> extensions) {
    }
}
