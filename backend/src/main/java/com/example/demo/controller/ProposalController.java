package com.example.demo.controller;

import com.example.demo.dto.ProposalRequest;
import com.example.demo.entity.Organization;
import com.example.demo.entity.ProposalAttachment;
import com.example.demo.service.OrganizationService;
import com.example.demo.service.ProposalAttachmentService;
import com.example.demo.service.ProposalService;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;

/**
 * Proposals of the signed-in organization (Proposal tab). The organization always comes from the session, so no
 * endpoint can reach another company's proposals or files (they answer 404). Any company user may read; changes need
 * Company Admin, Manager or Request Manager, enforced by CompanyRoleInterceptor for /api/proposals/**.
 */
@RestController
@RequestMapping("/api/proposals")
public class ProposalController {

    private final OrganizationService organizationService;
    private final ProposalService proposalService;
    private final ProposalAttachmentService attachmentService;

    public ProposalController(OrganizationService organizationService, ProposalService proposalService,
                              ProposalAttachmentService attachmentService) {
        this.organizationService = organizationService;
        this.proposalService = proposalService;
        this.attachmentService = attachmentService;
    }

    /** GET /api/proposals → summaries, most recently changed first. */
    @GetMapping
    public ResponseEntity<?> list(Authentication auth) {
        return withOrg(auth, org -> ResponseEntity.ok(proposalService.list(org.getId())));
    }

    /** GET /api/proposals/options → currencies, fee, tax categories, shipping addresses, legal entities, file rules. */
    @GetMapping("/options")
    public ResponseEntity<?> options(Authentication auth) {
        return withOrg(auth, org -> ResponseEntity.ok(proposalService.options(org)));
    }

    /** POST /api/proposals → 201 with a new DRAFT. */
    @PostMapping
    public ResponseEntity<?> create(@Valid @RequestBody ProposalRequest body, Authentication auth) {
        return withOrg(auth, org -> ResponseEntity.status(HttpStatus.CREATED)
                .body(proposalService.createDraft(org, body, auth.getName())));
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> get(@PathVariable Long id, Authentication auth) {
        return withOrg(auth, org -> ResponseEntity.ok(proposalService.get(org.getId(), id)));
    }

    /** PUT /api/proposals/{id} → saves the DRAFT; 409 once submitted. */
    @PutMapping("/{id}")
    public ResponseEntity<?> update(@PathVariable Long id, @Valid @RequestBody ProposalRequest body, Authentication auth) {
        return withOrg(auth, org -> ResponseEntity.ok(proposalService.updateDraft(org.getId(), id, body, auth.getName())));
    }

    /** POST /api/proposals/{id}/submit → saves, checks every mandatory field and submits; 409 if already submitted. */
    @PostMapping("/{id}/submit")
    public ResponseEntity<?> submit(@PathVariable Long id, @Valid @RequestBody ProposalRequest body, Authentication auth) {
        return withOrg(auth, org -> ResponseEntity.ok(proposalService.submit(org.getId(), id, body, auth.getName())));
    }

    /** POST /api/proposals/{id}/attachments (multipart: file, icfTemplate, confirmNoIdentifiableData) → 201. */
    @PostMapping(path = "/{id}/attachments", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> upload(@PathVariable Long id,
                                    @RequestParam("file") MultipartFile file,
                                    @RequestParam(name = "icfTemplate", defaultValue = "false") boolean icfTemplate,
                                    @RequestParam(name = "confirmNoIdentifiableData", defaultValue = "false") boolean confirmed,
                                    Authentication auth) {
        return withOrg(auth, org -> ResponseEntity.status(HttpStatus.CREATED)
                .body(attachmentService.upload(org.getId(), id, file, icfTemplate, confirmed, auth.getName())));
    }

    /** PATCH /api/proposals/{id}/attachments/{fileId} { icfTemplate } → the updated file details. */
    @PatchMapping("/{id}/attachments/{fileId}")
    public ResponseEntity<?> markIcf(@PathVariable Long id, @PathVariable Long fileId,
                                     @RequestBody Map<String, Boolean> body, Authentication auth) {
        boolean icf = Boolean.TRUE.equals(body.get("icfTemplate"));
        return withOrg(auth, org -> ResponseEntity.ok(attachmentService.setIcfTemplate(org.getId(), id, fileId, icf)));
    }

    @DeleteMapping("/{id}/attachments/{fileId}")
    public ResponseEntity<?> deleteAttachment(@PathVariable Long id, @PathVariable Long fileId, Authentication auth) {
        return withOrg(auth, org -> {
            attachmentService.delete(org.getId(), id, fileId);
            return ResponseEntity.noContent().build();
        });
    }

    /** Always a download (never shown inline), never cached, never content-sniffed. */
    @GetMapping("/{id}/attachments/{fileId}")
    public ResponseEntity<?> download(@PathVariable Long id, @PathVariable Long fileId, Authentication auth) {
        return withOrg(auth, org -> {
            ProposalAttachment file = attachmentService.download(org.getId(), id, fileId);
            return ResponseEntity.ok()
                    .contentType(MediaType.parseMediaType(file.getContentType()))
                    .contentLength(file.getSizeBytes())
                    .cacheControl(CacheControl.noStore())
                    .header("X-Content-Type-Options", "nosniff")
                    .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                            .filename(file.getFileName(), StandardCharsets.UTF_8).build().toString())
                    .body(file.getData());
        });
    }

    private ResponseEntity<?> withOrg(Authentication auth, Function<Organization, ResponseEntity<?>> action) {
        Optional<Organization> org = organizationService.findVerifiedAccount(auth.getName());
        if (org.isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Not authenticated"));
        }
        return action.apply(org.get());
    }
}
