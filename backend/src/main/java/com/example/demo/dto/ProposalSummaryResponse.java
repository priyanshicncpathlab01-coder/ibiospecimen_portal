package com.example.demo.dto;

import com.example.demo.entity.ProposalStatus;
import com.example.demo.entity.ProposalType;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** One row of GET /api/proposals (used to reopen a draft). */
public record ProposalSummaryResponse(Long id, ProposalStatus status, ProposalType proposalType, String currency,
                                      BigDecimal totalAmount, int lineItemCount, String firstLineItemTitle,
                                      LocalDateTime updatedAt, LocalDateTime submittedAt) {
}
