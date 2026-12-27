package com.example.demo.dto;

import com.example.demo.entity.ProposalStatus;
import com.example.demo.entity.ProposalType;
import com.example.demo.entity.TurnaroundUnit;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/** A proposal as the form and preview read it. Every amount was calculated by the server. */
public record ProposalResponse(
        Long id,
        ProposalStatus status,
        Long requestId,
        String requestNumber,
        ProposalType proposalType,
        Long taxCategoryId,
        String taxCategoryName,
        String currency,
        List<LineItem> lineItems,
        BigDecimal netSubtotal,
        BigDecimal shippingCost,
        boolean freeShipping,
        BigDecimal taxAmount,
        BigDecimal discountPercent,
        BigDecimal totalAmount,
        BigDecimal transactionFeePercent,
        BigDecimal transactionFeeAmount,
        BigDecimal supplierPayout,
        String message,
        String shippingAddressKey,
        AddressResponse shippingAddress,
        Long legalEntityId,
        AddressResponse billingAddress,
        Boolean shipsToClient,
        Integer turnaroundMin,
        Integer turnaroundMax,
        TurnaroundUnit turnaroundUnit,
        boolean noExpiration,
        LocalDate expirationDate,
        ProposalRequest.Questionnaire questionnaire,
        List<Attachment> attachments,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        LocalDateTime submittedAt) {

    // requestLineItem: line number of the request line this line quotes, or null
    public record LineItem(String title, String description, BigDecimal quantity, BigDecimal basePrice,
                           BigDecimal netPrice, BigDecimal netSubtotal, Integer requestLineItem) {
    }

    public record Attachment(Long id, String fileName, String contentType, long sizeBytes, boolean icfTemplate,
                             LocalDateTime uploadedAt) {
    }
}
