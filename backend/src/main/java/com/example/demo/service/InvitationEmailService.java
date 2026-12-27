package com.example.demo.service;

import com.example.demo.entity.CompanyRole;
import com.example.demo.entity.UserInvitation;
import com.example.demo.exception.CompanyUserException;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.util.HtmlUtils;

import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Sends invitation emails over SMTP (spring.mail.* in application.properties). When SMTP isn't configured,
 * isConfigured() is false and the invitation endpoints refuse with 503 instead of saving an invitation nobody receives.
 *
 * The invitation link carries the raw token, so neither the link nor the message body is ever logged.
 */
@Service
public class InvitationEmailService {

    private static final Logger log = LoggerFactory.getLogger(InvitationEmailService.class);
    private static final long VALIDITY_HOURS = UserInvitationService.VALIDITY.toHours();
    private static final DateTimeFormatter EXPIRY_FORMAT =
            DateTimeFormatter.ofPattern("d MMM yyyy, HH:mm", Locale.ENGLISH);

    private final ObjectProvider<JavaMailSender> mailSender;
    private final String host;
    private final String from;
    private final String frontendBaseUrl;
    private final String portalName;

    public InvitationEmailService(ObjectProvider<JavaMailSender> mailSender,
                                  @Value("${spring.mail.host:}") String host,
                                  @Value("${app.mail.from:}") String from,
                                  @Value("${app.frontend-base-url:}") String frontendBaseUrl,
                                  @Value("${app.portal-name:iBioSpecimen Supplier Portal}") String portalName) {
        this.mailSender = mailSender;
        this.host = host.trim();
        this.from = from.trim();
        this.frontendBaseUrl = stripTrailingSlash(frontendBaseUrl.trim());
        this.portalName = portalName.trim();
    }

    public boolean isConfigured() {
        return missingConfiguration().isEmpty() && mailSender.getIfAvailable() != null;
    }

    /** Names of the settings still needed before invitations can be sent. */
    public List<String> missingConfiguration() {
        List<String> missing = new ArrayList<>();
        if (host.isEmpty()) missing.add("MAIL_HOST (spring.mail.host)");
        if (from.isEmpty()) missing.add("MAIL_FROM (app.mail.from)");
        if (frontendBaseUrl.isEmpty()) missing.add("APP_FRONTEND_BASE_URL (app.frontend-base-url)");
        return missing;
    }

    @EventListener(ApplicationReadyEvent.class)
    void reportConfiguration() {
        List<String> missing = missingConfiguration();
        if (!missing.isEmpty()) {
            log.warn("Invitation emails are disabled: set {} (see application.properties). "
                    + "Manage Users will refuse to send invitations until then.", String.join(", ", missing));
        }
    }

    /**
     * Sends the invitation. Throws CompanyUserException (502) if the mail server rejects it, so the caller's
     * transaction rolls back and the admin is told the invitation was not sent.
     */
    public void sendInvitation(UserInvitation invitation, String rawToken, String organizationName, String inviterName) {
        JavaMailSender sender = mailSender.getIfAvailable();
        if (!isConfigured() || sender == null) {
            throw notConfigured();
        }
        // Fragment, not query string: browsers never send it to a server, so it stays out of access logs and Referer
        String link = frontendBaseUrl + "/accept-invitation#token=" + rawToken;
        String company = oneLine(organizationName);
        String inviter = oneLine(inviterName);
        String role = roleLabel(invitation.getRole());
        String expires = EXPIRY_FORMAT.format(invitation.getExpiresAt()) + " (" + ZoneId.systemDefault().getId() + ")";
        String note = invitation.getPersonalMessage();

        StringBuilder text = new StringBuilder()
                .append("Hello").append(StringUtils.hasText(invitation.getFullName()) ? " " + oneLine(invitation.getFullName()) : "")
                .append(",\n\n")
                .append(inviter).append(" has invited you to join ").append(company)
                .append(" on the ").append(portalName).append(" as ").append(role).append(".\n\n");
        if (StringUtils.hasText(note)) {
            text.append("Message from ").append(inviter).append(":\n").append(note.trim()).append("\n\n");
        }
        text.append("Accept the invitation and create your password:\n").append(link).append("\n\n")
                .append("This invitation link is valid for ").append(VALIDITY_HOURS).append(" hours (until ").append(expires)
                .append(") and can only be used once.\n")
                .append("If you were not expecting this invitation, you can safely ignore this email.\n");

        String validity = VALIDITY_HOURS + " hours";
        // Table layout + inline styles: what email clients render reliably. max-width keeps it readable on desktop,
        // width:100% lets it shrink on phones. Every user-provided value goes through esc().
        String html = "<!DOCTYPE html><html><head><meta charset=\"UTF-8\">"
                + "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"></head>"
                + "<body style=\"margin:0;padding:0;background:#f1f5f9\">"
                + "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"background:#f1f5f9\"><tr>"
                + "<td align=\"center\" style=\"padding:24px 12px\">"
                + "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"max-width:560px;"
                + "background:#ffffff;border-radius:12px;font-family:Arial,Helvetica,sans-serif;font-size:15px;"
                + "color:#0f172a;line-height:1.6\">"
                + "<tr><td style=\"padding:20px 28px;border-bottom:1px solid #e2e8f0;font-size:13px;font-weight:bold;"
                + "color:#1e3a8a\">" + esc(portalName) + "</td></tr>"
                + "<tr><td style=\"padding:28px\">"
                + "<h1 style=\"margin:0 0 16px;font-size:20px;color:#0f172a\">You're invited to join " + esc(company) + "</h1>"
                + "<p style=\"margin:0 0 12px\">Hello" + (StringUtils.hasText(invitation.getFullName())
                    ? " " + esc(oneLine(invitation.getFullName())) : "") + ",</p>"
                + "<p style=\"margin:0 0 12px\"><strong>" + esc(inviter) + "</strong> has invited you to join <strong>"
                + esc(company) + "</strong> as a <strong>" + esc(role) + "</strong>.</p>"
                + (StringUtils.hasText(note)
                    ? "<p style=\"margin:16px 0 4px;font-size:13px;color:#64748b\">Message from " + esc(inviter) + ":</p>"
                        + "<blockquote style=\"margin:0 0 16px;padding:8px 14px;border-left:3px solid #cbd5e1;color:#334155;"
                        + "white-space:pre-line\">" + esc(note.trim()) + "</blockquote>"
                    : "")
                + "<p style=\"margin:0 0 4px\">Click the button below to accept the invitation and set up your account.</p>"
                + "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" style=\"margin:24px 0\"><tr>"
                + "<td style=\"border-radius:8px;background:#1e3a8a\"><a href=\"" + esc(link) + "\" style=\"display:inline-block;"
                + "padding:12px 24px;color:#ffffff;text-decoration:none;font-weight:bold;border-radius:8px\">Accept Invitation</a>"
                + "</td></tr></table>"
                + "<p style=\"margin:0 0 4px;font-size:13px;color:#64748b\">If the button doesn't work, copy this link into your browser:</p>"
                + "<p style=\"margin:0 0 16px;font-size:13px;word-break:break-all\"><a href=\"" + esc(link)
                + "\" style=\"color:#1e3a8a\">" + esc(link) + "</a></p>"
                + "<p style=\"margin:0;font-size:13px;color:#64748b\">This invitation link is valid for " + validity
                + " (until " + esc(expires) + ") and can only be used once.</p>"
                + "</td></tr>"
                + "<tr><td style=\"padding:18px 28px;border-top:1px solid #e2e8f0;font-size:12px;color:#94a3b8\">"
                + "If you were not expecting this invitation, you can safely ignore this email.<br>"
                + "This message was sent by the " + esc(portalName) + " on behalf of " + esc(company) + ".</td></tr>"
                + "</table></td></tr></table></body></html>";

        try {
            MimeMessage message = sender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(from);
            helper.setTo(invitation.getEmail());
            helper.setSubject("You're Invited to Join " + company);
            helper.setText(text.toString(), html);
            sender.send(message);
        } catch (MailAuthenticationException ex) {
            // Credentials are never part of the log line or the response
            log.warn("Invitation email for invitation {} could not be sent: the SMTP server rejected the login "
                    + "(check MAIL_USERNAME / MAIL_PASSWORD)", invitation.getId());
            throw new CompanyUserException(HttpStatus.BAD_GATEWAY,
                    "The invitation email could not be sent because the server's email account login was rejected, "
                            + "so no invitation was created. Ask your platform administrator to check the email settings.");
        } catch (MailException | MessagingException ex) {
            // The exception names the SMTP failure only; the message (with the token) is not part of it
            log.warn("Invitation email for invitation {} could not be sent: {}", invitation.getId(), ex.getMessage());
            throw new CompanyUserException(HttpStatus.BAD_GATEWAY,
                    "The invitation email could not be sent, so no invitation was created. Please try again later.");
        }
    }

    public CompanyUserException notConfigured() {
        return new CompanyUserException(HttpStatus.SERVICE_UNAVAILABLE,
                "Email delivery isn't configured on the server yet, so invitations can't be sent. "
                        + "Ask your platform administrator to set up outgoing email.");
    }

    static String roleLabel(CompanyRole role) {
        return switch (role) {
            case COMPANY_ADMIN -> "Company Admin";
            case MANAGER -> "Manager";
            case REQUEST_MANAGER -> "Request Manager";
            case BILLING_MANAGER -> "Billing Manager";
            case VIEWER -> "Viewer";
        };
    }

    private static String esc(String value) {
        return HtmlUtils.htmlEscape(value == null ? "" : value);
    }

    // Header values (subject) must not contain line breaks
    private static String oneLine(String value) {
        return value == null ? "" : value.replaceAll("[\\r\\n]+", " ").trim();
    }

    private static String stripTrailingSlash(String url) {
        return url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
    }
}
