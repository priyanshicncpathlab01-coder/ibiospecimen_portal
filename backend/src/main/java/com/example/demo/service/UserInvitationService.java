package com.example.demo.service;

import com.example.demo.dto.AcceptInvitationRequest;
import com.example.demo.dto.InvitationPreviewResponse;
import com.example.demo.dto.InvitationResponse;
import com.example.demo.dto.InviteUserRequest;
import com.example.demo.entity.CompanyRole;
import com.example.demo.entity.CompanyUser;
import com.example.demo.entity.CompanyUserStatus;
import com.example.demo.entity.InvitationStatus;
import com.example.demo.entity.Organization;
import com.example.demo.entity.UserInvitation;
import com.example.demo.exception.CompanyUserException;
import com.example.demo.exception.PasswordMismatchException;
import com.example.demo.repository.CompanyUserRepository;
import com.example.demo.repository.UserInvitationRepository;
import com.example.demo.service.CompanyAccessService.CompanyPrincipal;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;

/**
 * Email invitations to join a company.
 *
 * Tokens: 32 bytes from SecureRandom (base64url in the link). Only their SHA-256 hash is stored, so a database leak
 * doesn't expose usable links. A token works once (accepting sets ACCEPTED, under a row lock) and for 72 hours.
 * Resending issues a new token, which also invalidates the previous link. Tokens are never logged.
 *
 * The email is sent inside the same transaction that saves the invitation: if sending fails, nothing is saved and the
 * admin is told, so the list never shows an invitation that was not actually delivered to the mail server.
 */
@Service
public class UserInvitationService {

    static final Duration VALIDITY = Duration.ofHours(72);
    // Minimum gap between two sends of the same invitation
    static final Duration RESEND_COOLDOWN = Duration.ofSeconds(60);
    private static final int TOKEN_BYTES = 32;

    private final SecureRandom random = new SecureRandom();
    private final UserInvitationRepository invitationRepository;
    private final CompanyUserRepository companyUserRepository;
    private final CompanyAccessService accessService;
    private final InvitationEmailService emailService;
    private final PasswordEncoder passwordEncoder;

    public UserInvitationService(UserInvitationRepository invitationRepository,
                                 CompanyUserRepository companyUserRepository,
                                 CompanyAccessService accessService,
                                 InvitationEmailService emailService,
                                 PasswordEncoder passwordEncoder) {
        this.invitationRepository = invitationRepository;
        this.companyUserRepository = companyUserRepository;
        this.accessService = accessService;
        this.emailService = emailService;
        this.passwordEncoder = passwordEncoder;
    }

    /** Invitation history of the company, newest first. */
    @Transactional(readOnly = true)
    public List<InvitationResponse> list(CompanyPrincipal principal) {
        CompanyUserService.requireCanView(principal);
        LocalDateTime now = LocalDateTime.now();
        return invitationRepository.findByOrganizationIdOrderByCreatedAtDesc(principal.organizationId()).stream()
                .map(inv -> InvitationResponse.from(inv, now))
                .toList();
    }

    @Transactional
    public InvitationResponse invite(CompanyPrincipal principal, InviteUserRequest request) {
        CompanyUserService.requireAdmin(principal);
        if (!emailService.isConfigured()) {
            throw emailService.notConfigured();
        }

        String email = CompanyAccessService.normalizeEmail(request.getEmail());
        if (accessService.isRegistered(email)) {
            throw CompanyUserException.conflict("This email address already belongs to a portal account.", "email");
        }
        LocalDateTime now = LocalDateTime.now();
        List<UserInvitation> pending = invitationRepository.findByOrganizationIdAndEmailAndStatus(
                principal.organizationId(), email, InvitationStatus.PENDING);
        if (pending.stream().anyMatch(inv -> inv.effectiveStatus(now) == InvitationStatus.PENDING)) {
            throw CompanyUserException.conflict("This email address already has a pending invitation.", "email");
        }
        if (!pending.isEmpty()) {
            throw CompanyUserException.conflict(
                    "An earlier invitation to this email address has expired. Use Resend in the users list instead.",
                    "email");
        }

        String token = newToken();
        UserInvitation invitation = new UserInvitation();
        invitation.setOrganization(principal.organization());
        invitation.setEmail(email);
        invitation.setFullName(blankToNull(request.getFullName()));
        invitation.setRole(CompanyRole.valueOf(request.getRole()));
        invitation.setPersonalMessage(blankToNull(request.getPersonalMessage()));
        invitation.setTokenHash(hash(token));
        invitation.setStatus(InvitationStatus.PENDING);
        invitation.setExpiresAt(now.plus(VALIDITY));
        invitation.setInvitedByEmail(principal.email());
        invitation.setLastSentAt(now);
        invitation.setSendCount(1);

        UserInvitation saved;
        try {
            saved = invitationRepository.saveAndFlush(invitation);
        } catch (DataIntegrityViolationException ex) {
            // Two invitations to the same email at the same moment: the partial unique index catches the second
            throw CompanyUserException.conflict("This email address already has a pending invitation.", "email");
        }
        emailService.sendInvitation(saved, token, principal.organization().getOrganizationName(), inviterName(principal));
        return InvitationResponse.from(saved, now);
    }

    /** New link and a fresh 72-hour window for a pending or expired invitation. */
    @Transactional
    public InvitationResponse resend(CompanyPrincipal principal, Long invitationId) {
        CompanyUserService.requireAdmin(principal);
        if (!emailService.isConfigured()) {
            throw emailService.notConfigured();
        }
        UserInvitation invitation = invitationRepository.findByIdAndOrganizationId(invitationId, principal.organizationId())
                .orElseThrow(() -> CompanyUserException.notFound("Invitation not found"));
        if (invitation.getStatus() == InvitationStatus.ACCEPTED) {
            throw CompanyUserException.conflict("This invitation has already been accepted.", null);
        }
        if (accessService.isRegistered(invitation.getEmail())) {
            throw CompanyUserException.conflict("This email address already belongs to a portal account.", null);
        }
        LocalDateTime now = LocalDateTime.now();
        if (invitation.getLastSentAt().plus(RESEND_COOLDOWN).isAfter(now)) {
            throw new CompanyUserException(HttpStatus.TOO_MANY_REQUESTS,
                    "This invitation was just sent. Please wait a minute before resending it.");
        }

        String token = newToken();
        invitation.setTokenHash(hash(token));
        invitation.setExpiresAt(now.plus(VALIDITY));
        invitation.setLastSentAt(now);
        invitation.setSendCount(invitation.getSendCount() + 1);
        invitation.setInvitedByEmail(principal.email());

        UserInvitation saved = invitationRepository.saveAndFlush(invitation);
        emailService.sendInvitation(saved, token, principal.organization().getOrganizationName(), inviterName(principal));
        return InvitationResponse.from(saved, now);
    }

    /** For the accept page: who is invited where. Fails for unknown, used or expired links. */
    @Transactional(readOnly = true)
    public InvitationPreviewResponse preview(String token) {
        UserInvitation invitation = invitationRepository.findByTokenHash(hash(token))
                .orElseThrow(UserInvitationService::invalidLink);
        requireUsable(invitation, LocalDateTime.now());
        return new InvitationPreviewResponse(invitation.getOrganization().getOrganizationName(), invitation.getEmail(),
                invitation.getFullName(), invitation.getRole(), invitation.getExpiresAt());
    }

    /** Creates the invitee's account in the inviting company with the invited role, and marks the invitation used. */
    @Transactional
    public String accept(AcceptInvitationRequest request) {
        if (!request.getPassword().equals(request.getConfirmPassword())) {
            throw new PasswordMismatchException("Passwords do not match");
        }
        UserInvitation invitation = invitationRepository.findWithLockByTokenHash(hash(request.getToken()))
                .orElseThrow(UserInvitationService::invalidLink);
        LocalDateTime now = LocalDateTime.now();
        requireUsable(invitation, now);
        if (accessService.isRegistered(invitation.getEmail())) {
            throw CompanyUserException.conflict(
                    "An account with this email address already exists. Sign in instead.", null);
        }

        CompanyUser user = new CompanyUser();
        user.setOrganization(invitation.getOrganization());
        user.setFullName(request.getFullName().trim());
        user.setEmail(invitation.getEmail());
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setRole(invitation.getRole());
        user.setStatus(CompanyUserStatus.ACTIVE);
        user.setJoinedAt(now);
        try {
            user = companyUserRepository.saveAndFlush(user);
        } catch (DataIntegrityViolationException ex) {
            // Same email accepted elsewhere at the same moment: the unique column catches it
            throw CompanyUserException.conflict(
                    "An account with this email address already exists. Sign in instead.", null);
        }

        invitation.setStatus(InvitationStatus.ACCEPTED);
        invitation.setAcceptedAt(now);
        invitation.setCompanyUser(user);
        invitation.setFullName(user.getFullName());
        invitationRepository.save(invitation);
        return user.getEmail();
    }

    private static void requireUsable(UserInvitation invitation, LocalDateTime now) {
        Organization org = invitation.getOrganization();
        if (!"VERIFIED".equals(org.getStatus())) {
            throw invalidLink();
        }
        switch (invitation.effectiveStatus(now)) {
            case ACCEPTED -> throw new CompanyUserException(HttpStatus.GONE,
                    "This invitation has already been used. Sign in with the email address it was sent to.");
            case EXPIRED -> throw new CompanyUserException(HttpStatus.GONE,
                    "This invitation has expired. Ask your company admin to send it again.");
            case PENDING -> { }
        }
    }

    private static CompanyUserException invalidLink() {
        return CompanyUserException.notFound(
                "This invitation link is invalid. Check that you opened the full link from the most recent invitation email.");
    }

    private String newToken() {
        byte[] bytes = new byte[TOKEN_BYTES];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    static String hash(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(token.trim().getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 not available", ex);
        }
    }

    private static String inviterName(CompanyPrincipal principal) {
        if (principal.owner()) {
            Organization org = principal.organization();
            return (org.getFirstName() + " " + org.getLastName()).trim();
        }
        return principal.member().getFullName();
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
