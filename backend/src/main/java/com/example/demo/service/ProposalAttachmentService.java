package com.example.demo.service;

import com.example.demo.dto.ProposalResponse;
import com.example.demo.entity.Proposal;
import com.example.demo.entity.ProposalAttachment;
import com.example.demo.exception.ProposalNotFoundException;
import com.example.demo.exception.ProposalValidationException;
import com.example.demo.repository.ProposalAttachmentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Arrays;
import java.util.Locale;
import java.util.Map;

/**
 * Supplemental files of a proposal. Only drafts accept changes. A file is accepted only when its extension is allowed
 * AND its content starts like that type, and the uploader must confirm it holds no identifiable patient or donor
 * information. The stored content type comes from that check, never from the browser. File names and contents are
 * never logged.
 */
@Service
public class ProposalAttachmentService {

    private static final byte[] PDF = {'%', 'P', 'D', 'F', '-'};
    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A};
    private static final byte[] JPEG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF};
    private static final byte[] ZIP = {'P', 'K', 0x03, 0x04};
    private static final byte[] OLE = {(byte) 0xD0, (byte) 0xCF, 0x11, (byte) 0xE0, (byte) 0xA1, (byte) 0xB1, 0x1A, (byte) 0xE1};
    private static final int TEXT_SNIFF_BYTES = 8192;

    private final ProposalService proposalService;
    private final ProposalAttachmentRepository attachmentRepository;

    public ProposalAttachmentService(ProposalService proposalService, ProposalAttachmentRepository attachmentRepository) {
        this.proposalService = proposalService;
        this.attachmentRepository = attachmentRepository;
    }

    @Transactional
    public ProposalResponse.Attachment upload(Long organizationId, Long proposalId, MultipartFile file, boolean icfTemplate,
                                              boolean confirmedNoIdentifiableData, String email) {
        Proposal proposal = proposalService.findDraft(organizationId, proposalId);
        if (!confirmedNoIdentifiableData) {
            throw invalid("confirmNoIdentifiableData",
                    "Confirm the files contain no identifiable patient or donor information");
        }
        if (attachmentRepository.countByProposalId(proposalId) >= ProposalOptions.MAX_ATTACHMENTS) {
            throw invalid("file", "A proposal can have up to " + ProposalOptions.MAX_ATTACHMENTS + " files");
        }
        if (file == null || file.isEmpty()) {
            throw invalid("file", "The file is empty");
        }
        if (file.getSize() > ProposalOptions.MAX_ATTACHMENT_BYTES) {
            throw invalid("file", "Files can be up to 10 MB each");
        }
        String name = cleanFileName(file.getOriginalFilename());
        String extension = extension(name);
        String contentType = ProposalOptions.ATTACHMENT_TYPES.get(extension);
        if (contentType == null) {
            throw invalid("file", "Allowed file types: PDF, Word, Excel, CSV, TXT, PNG and JPG");
        }
        byte[] data;
        try {
            data = file.getBytes();
        } catch (IOException e) {
            throw invalid("file", "The file could not be read. Please try again.");
        }
        if (!contentMatches(extension, data)) {
            throw invalid("file", "The file's content doesn't match its ." + extension + " extension");
        }

        ProposalAttachment attachment = new ProposalAttachment();
        attachment.setProposal(proposal);
        attachment.setFileName(name);
        attachment.setContentType(contentType);
        attachment.setSizeBytes(data.length);
        attachment.setIcfTemplate(icfTemplate);
        attachment.setData(data);
        attachment.setUploadedByEmail(email);
        ProposalAttachment saved = attachmentRepository.saveAndFlush(attachment);
        return new ProposalResponse.Attachment(saved.getId(), saved.getFileName(), saved.getContentType(),
                saved.getSizeBytes(), saved.isIcfTemplate(), saved.getUploadedAt());
    }

    @Transactional
    public ProposalResponse.Attachment setIcfTemplate(Long organizationId, Long proposalId, Long attachmentId, boolean icf) {
        proposalService.findDraft(organizationId, proposalId);
        if (attachmentRepository.setIcfTemplate(attachmentId, proposalId, icf) == 0) {
            throw new ProposalNotFoundException();
        }
        return attachmentRepository.findInfo(attachmentId, proposalId)
                .map(a -> new ProposalResponse.Attachment(a.id(), a.fileName(), a.contentType(), a.sizeBytes(),
                        a.icfTemplate(), a.uploadedAt()))
                .orElseThrow(ProposalNotFoundException::new);
    }

    @Transactional
    public void delete(Long organizationId, Long proposalId, Long attachmentId) {
        proposalService.findDraft(organizationId, proposalId);
        if (attachmentRepository.deleteByIdAndProposalId(attachmentId, proposalId) == 0) {
            throw new ProposalNotFoundException();
        }
    }

    /** For the organization that owns the proposal only (any status). */
    @Transactional(readOnly = true)
    public ProposalAttachment download(Long organizationId, Long proposalId, Long attachmentId) {
        proposalService.find(organizationId, proposalId);
        return attachmentRepository.findByIdAndProposalId(attachmentId, proposalId)
                .orElseThrow(ProposalNotFoundException::new);
    }

    /** Last path segment only, no control or quote characters, at most 200 characters with the extension kept. */
    static String cleanFileName(String original) {
        String name = original == null ? "" : original;
        name = name.substring(Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\')) + 1);
        name = name.replaceAll("[\\p{Cntrl}\"<>|:*?]", "").trim();
        if (name.isEmpty() || name.equals(".") || name.equals("..")) {
            name = "file";
        }
        if (name.length() > 200) {
            String ext = extension(name);
            int keep = 200 - (ext.isEmpty() ? 0 : ext.length() + 1);
            name = name.substring(0, keep) + (ext.isEmpty() ? "" : "." + ext);
        }
        return name;
    }

    static String extension(String name) {
        int dot = name.lastIndexOf('.');
        return dot < 0 ? "" : name.substring(dot + 1).toLowerCase(Locale.ROOT);
    }

    static boolean contentMatches(String extension, byte[] data) {
        return switch (extension) {
            case "pdf" -> startsWith(data, PDF);
            case "png" -> startsWith(data, PNG);
            case "jpg", "jpeg" -> startsWith(data, JPEG);
            case "docx", "xlsx" -> startsWith(data, ZIP);
            case "doc", "xls" -> startsWith(data, OLE);
            case "csv", "txt" -> isText(data);
            default -> false;
        };
    }

    private static boolean startsWith(byte[] data, byte[] prefix) {
        return data.length >= prefix.length && Arrays.equals(data, 0, prefix.length, prefix, 0, prefix.length);
    }

    /** Text files never contain NUL bytes; executables and other binaries almost always do near the start. */
    private static boolean isText(byte[] data) {
        int n = Math.min(data.length, TEXT_SNIFF_BYTES);
        for (int i = 0; i < n; i++) {
            if (data[i] == 0) {
                return false;
            }
        }
        return true;
    }

    private static ProposalValidationException invalid(String field, String message) {
        return new ProposalValidationException(message, Map.of(field, message));
    }
}
