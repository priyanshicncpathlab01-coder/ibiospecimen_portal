package com.example.demo.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * One line of the Request › Collection Requirements form: product type and description. Quantity, unit price and line
 * total are empty for lines saved since suppliers quote them in proposals (ProposalLineItem); lines saved earlier keep
 * the values they were saved with. Every line of a save belongs to the same specimen request (and so the same Request ID).
 * Line numbers run 1, 2, 3… within a request with no gaps; (request, line number) is unique.
 * Schema with CHECK constraints: backend/sql/2026-12-14_collection_line_items.sql.
 */
@Entity
@Table(
        name = "collection_line_items",
        indexes = @Index(name = "idx_collection_line_items_request", columnList = "specimen_request_id"),
        uniqueConstraints = @UniqueConstraint(name = "uk_collection_line_items_request_line",
                columnNames = {"specimen_request_id", "line_number"}))
@Getter
@Setter
@NoArgsConstructor
public class CollectionLineItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "specimen_request_id", nullable = false, updatable = false)
    private SpecimenRequest request;

    @Column(name = "line_number", nullable = false, updatable = false)
    private Integer lineNumber;

    @Column(name = "product_type", nullable = false, length = 200)
    private String productType;

    @Column(columnDefinition = "TEXT")
    private String description;

    // Null since quantities come from supplier proposals (CollectionLineItemSchema made the column nullable)
    private Integer quantity;

    @Column(name = "unit_price", precision = 12, scale = 2)
    private BigDecimal unitPrice;

    // quantity × unit price of lines saved with prices; null otherwise
    @Column(name = "line_total", precision = 19, scale = 2)
    private BigDecimal lineTotal;

    @Column(name = "created_by_email", nullable = false, length = 254)
    private String createdByEmail;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void onCreate() {
        this.createdAt = LocalDateTime.now();
    }
}
