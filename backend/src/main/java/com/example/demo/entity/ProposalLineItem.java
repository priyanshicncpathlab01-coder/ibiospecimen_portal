package com.example.demo.entity;

import jakarta.persistence.*;
import lombok.Getter;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

/**
 * One payment line item of a proposal, in the order shown (position 0 = "Line Item 1"). Quantity and base price are
 * what the supplier typed (null only in drafts); net price and net subtotal are always recalculated by the server
 * (ProposalPricing), never taken from the browser.
 */
@Entity
@Table(name = "proposal_line_items",
        uniqueConstraints = @UniqueConstraint(name = "uk_proposal_line_items_position", columnNames = {"proposal_id", "position"}))
@Getter
@Setter
@NoArgsConstructor
public class ProposalLineItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "proposal_id", nullable = false)
    private Proposal proposal;

    @Column(nullable = false)
    private int position;

    @Column(length = 200)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(precision = 12, scale = 3)
    private BigDecimal quantity;

    @Column(precision = 15, scale = 2)
    private BigDecimal basePrice;

    @Column(nullable = false, precision = 15, scale = 2)
    private BigDecimal netPrice;

    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal netSubtotal;

    // The request line this line quotes (Request page › Create Proposal); null for lines not tied to a request line.
    // Its product type and description are copied onto title and description; the request line itself never changes.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "request_line_item_id")
    @OnDelete(action = OnDeleteAction.SET_NULL)
    private CollectionLineItem requestLineItem;
}
