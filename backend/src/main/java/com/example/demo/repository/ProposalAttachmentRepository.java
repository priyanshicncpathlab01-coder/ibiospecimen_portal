package com.example.demo.repository;

import com.example.demo.entity.ProposalAttachment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface ProposalAttachmentRepository extends JpaRepository<ProposalAttachment, Long> {

    /** File details without the content. */
    record AttachmentInfo(Long id, String fileName, String contentType, long sizeBytes, boolean icfTemplate,
                          LocalDateTime uploadedAt) {
    }

    @Query("select new com.example.demo.repository.ProposalAttachmentRepository$AttachmentInfo("
            + "a.id, a.fileName, a.contentType, a.sizeBytes, a.icfTemplate, a.uploadedAt) "
            + "from ProposalAttachment a where a.proposal.id = :proposalId order by a.uploadedAt asc, a.id asc")
    List<AttachmentInfo> findInfoByProposalId(@Param("proposalId") Long proposalId);

    @Query("select new com.example.demo.repository.ProposalAttachmentRepository$AttachmentInfo("
            + "a.id, a.fileName, a.contentType, a.sizeBytes, a.icfTemplate, a.uploadedAt) "
            + "from ProposalAttachment a where a.id = :id and a.proposal.id = :proposalId")
    Optional<AttachmentInfo> findInfo(@Param("id") Long id, @Param("proposalId") Long proposalId);

    long countByProposalId(Long proposalId);

    boolean existsByProposalIdAndIcfTemplateTrue(Long proposalId);

    Optional<ProposalAttachment> findByIdAndProposalId(Long id, Long proposalId);

    @Modifying
    @Query("update ProposalAttachment a set a.icfTemplate = :icf where a.id = :id and a.proposal.id = :proposalId")
    int setIcfTemplate(@Param("id") Long id, @Param("proposalId") Long proposalId, @Param("icf") boolean icf);

    @Modifying
    @Query("delete from ProposalAttachment a where a.id = :id and a.proposal.id = :proposalId")
    int deleteByIdAndProposalId(@Param("id") Long id, @Param("proposalId") Long proposalId);
}
