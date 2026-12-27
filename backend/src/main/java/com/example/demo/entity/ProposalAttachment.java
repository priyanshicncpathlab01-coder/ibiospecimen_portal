package com.example.demo.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * A supplemental file of a proposal, stored in PostgreSQL (bytea) so it is covered by the same database access
 * controls and backups as the proposal, and only served through the organization-checked download endpoint.
 * List queries use ProposalAttachmentRepository projections so the file content is not loaded with them.
 */
@Entity
@Table(name = "proposal_attachments", indexes = @Index(name = "idx_proposal_attachments_proposal", columnList = "proposal_id"))
@Getter
@Setter
@NoArgsConstructor
public class ProposalAttachment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "proposal_id", nullable = false)
    private Proposal proposal;

    // Sanitized original name, for display and the download's file name only
    @Column(nullable = false, length = 200)
    private String fileName;

    // Decided by the server from the checked file type, never the browser's claim
    @Column(nullable = false, length = 120)
    private String contentType;

    @Column(nullable = false)
    private long sizeBytes;

    // Marked by the supplier as an Informed Consent Form template (questionnaire question 2)
    @Column(nullable = false)
    private boolean icfTemplate;

    @Basic(fetch = FetchType.LAZY)
    @Column(nullable = false)
    private byte[] data;

    @Column(nullable = false, length = 254)
    private String uploadedByEmail;

    @Column(nullable = false, updatable = false)
    private LocalDateTime uploadedAt;

    @PrePersist
    public void onCreate() {
        this.uploadedAt = LocalDateTime.now();
    }
}
