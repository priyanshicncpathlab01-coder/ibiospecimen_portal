package com.example.demo.controller;

import com.example.demo.dto.AcceptInvitationRequest;
import com.example.demo.dto.InvitationTokenRequest;
import com.example.demo.dto.InviteUserRequest;
import com.example.demo.service.CompanyAccessService;
import com.example.demo.service.CompanyAccessService.CompanyPrincipal;
import com.example.demo.service.UserInvitationService;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.Optional;
import java.util.function.Function;

/**
 * Email invitations (Billing › Manage Users). Sending, listing and resending need a session and act on the
 * session's company only. /preview and /accept are public (SecurityConfig): the invitee has no account yet, and the
 * unguessable single-use token in the body is what authorizes them.
 */
@RestController
@RequestMapping("/api/company/invitations")
public class UserInvitationController {

    private final CompanyAccessService accessService;
    private final UserInvitationService invitationService;

    public UserInvitationController(CompanyAccessService accessService, UserInvitationService invitationService) {
        this.accessService = accessService;
        this.invitationService = invitationService;
    }

    /** GET /api/company/invitations → invitation history, newest first. */
    @GetMapping
    public ResponseEntity<?> list(Authentication authentication) {
        return withPrincipal(authentication, p -> ResponseEntity.ok(invitationService.list(p)));
    }

    /** POST /api/company/invitations → 201 with the invitation, once the email has been handed to the mail server. */
    @PostMapping
    public ResponseEntity<?> invite(@Valid @RequestBody InviteUserRequest body, Authentication authentication) {
        return withPrincipal(authentication, p ->
                ResponseEntity.status(HttpStatus.CREATED).body(invitationService.invite(p, body)));
    }

    /** POST /api/company/invitations/{id}/resend → the invitation with a new link and expiry. */
    @PostMapping("/{id}/resend")
    public ResponseEntity<?> resend(@PathVariable Long id, Authentication authentication) {
        return withPrincipal(authentication, p -> ResponseEntity.ok(invitationService.resend(p, id)));
    }

    /** POST /api/company/invitations/preview { token } → company, email and role of a usable invitation. */
    @PostMapping("/preview")
    public ResponseEntity<?> preview(@Valid @RequestBody InvitationTokenRequest body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(invitationService.preview(body.getToken()));
    }

    /** POST /api/company/invitations/accept { token, fullName, password, confirmPassword } → 201; the invitee then signs in. */
    @PostMapping("/accept")
    public ResponseEntity<?> accept(@Valid @RequestBody AcceptInvitationRequest body) {
        String email = invitationService.accept(body);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(Map.of("message", "Invitation accepted. You can now sign in.", "email", email));
    }

    private ResponseEntity<?> withPrincipal(Authentication authentication,
                                            Function<CompanyPrincipal, ResponseEntity<?>> action) {
        Optional<CompanyPrincipal> principal = accessService.resolve(authentication == null ? null : authentication.getName());
        return principal.<ResponseEntity<?>>map(action)
                .orElseGet(() -> ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("message", "Not authenticated")));
    }
}
