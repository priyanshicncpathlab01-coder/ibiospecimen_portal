package com.example.demo.service;

import com.example.demo.entity.CompanyRole;
import com.example.demo.entity.InvitationStatus;
import com.example.demo.entity.UserInvitation;
import com.example.demo.exception.CompanyUserException;
import jakarta.mail.BodyPart;
import jakarta.mail.Multipart;
import jakarta.mail.Part;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.support.StaticListableBeanFactory;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Builds the real invitation MimeMessage with InvitationEmailService; only the final SMTP hand-off is replaced, so
 * these tests check the email content and the failure mapping, not actual delivery.
 */
class InvitationEmailServiceTests {

    private static final String TOKEN = "raw-Token_123";

    /** Captures messages instead of opening an SMTP connection, or throws the given failure. */
    private static class CapturingSender extends JavaMailSenderImpl {
        final List<MimeMessage> sent = new ArrayList<>();
        RuntimeException failure;

        @Override
        protected void doSend(MimeMessage[] mimeMessages, Object[] originalMessages) {
            if (failure != null) throw failure;
            sent.addAll(List.of(mimeMessages));
        }
    }

    private static InvitationEmailService service(CapturingSender sender, String host) {
        var provider = new StaticListableBeanFactory(Map.of("mailSender", sender)).getBeanProvider(JavaMailSender.class);
        return new InvitationEmailService(provider, host, "no-reply@example.com", "https://portal.example.com/", "Test Portal");
    }

    private static UserInvitation invitation() {
        UserInvitation inv = new UserInvitation();
        inv.setEmail("invitee@example.com");
        inv.setFullName("Ann <b>Lee</b>");
        inv.setRole(CompanyRole.BILLING_MANAGER);
        inv.setPersonalMessage("Welcome! <script>alert(1)</script>");
        inv.setStatus(InvitationStatus.PENDING);
        inv.setExpiresAt(LocalDateTime.now().plus(UserInvitationService.VALIDITY));
        return inv;
    }

    private static String part(Part part, String type) throws Exception {
        Object content = part.getContent();
        if (content instanceof Multipart multipart) {
            for (int i = 0; i < multipart.getCount(); i++) {
                BodyPart child = multipart.getBodyPart(i);
                String found = part(child, type);
                if (found != null) return found;
            }
            return null;
        }
        return part.isMimeType(type) ? (String) content : null;
    }

    @Test
    void sendsEscapedHtmlInvitationWithSecureLink() throws Exception {
        CapturingSender sender = new CapturingSender();
        service(sender, "smtp.example.com").sendInvitation(invitation(), TOKEN, "Acme Labs", "Sam Admin");

        assertEquals(1, sender.sent.size());
        MimeMessage message = sender.sent.get(0);
        message.saveChanges(); // sets part content types, as a real send does
        assertEquals("You're Invited to Join Acme Labs", message.getSubject());
        assertEquals("invitee@example.com", message.getAllRecipients()[0].toString());
        assertEquals("no-reply@example.com", message.getFrom()[0].toString());

        String html = part(message, "text/html");
        String text = part(message, "text/plain");
        String link = "https://portal.example.com/accept-invitation#token=" + TOKEN;
        assertTrue(html.contains("href=\"" + link + "\""));
        assertTrue(html.contains("Accept Invitation"));
        assertTrue(html.contains("Billing Manager"));
        assertTrue(html.contains("Acme Labs"));
        assertTrue(html.contains("valid for 72 hours"));
        assertTrue(html.contains("can only be used once"));
        // User-provided values are escaped
        assertTrue(html.contains("Ann &lt;b&gt;Lee&lt;/b&gt;"));
        assertTrue(html.contains("&lt;script&gt;alert(1)&lt;/script&gt;"));
        assertFalse(html.contains("<script>"));
        assertTrue(text.contains(link));
        assertTrue(text.contains("valid for 72 hours"));
    }

    @Test
    void smtpLoginFailureIsA502WithoutCredentials() {
        CapturingSender sender = new CapturingSender();
        sender.failure = new MailAuthenticationException("535 bad password for secret-user");
        CompanyUserException ex = assertThrows(CompanyUserException.class,
                () -> service(sender, "smtp.example.com").sendInvitation(invitation(), TOKEN, "Acme Labs", "Sam Admin"));
        assertEquals(HttpStatus.BAD_GATEWAY, ex.getStatus());
        assertTrue(ex.getMessage().contains("login was rejected"));
        assertFalse(ex.getMessage().contains("secret-user"));
        assertFalse(ex.getMessage().contains(TOKEN));
    }

    @Test
    void deliveryFailureIsA502() {
        CapturingSender sender = new CapturingSender();
        sender.failure = new MailSendException("550 mailbox unavailable");
        CompanyUserException ex = assertThrows(CompanyUserException.class,
                () -> service(sender, "smtp.example.com").sendInvitation(invitation(), TOKEN, "Acme Labs", "Sam Admin"));
        assertEquals(HttpStatus.BAD_GATEWAY, ex.getStatus());
        assertFalse(ex.getMessage().contains(TOKEN));
    }

    @Test
    void missingSmtpHostMeansNotConfigured() {
        CapturingSender sender = new CapturingSender();
        InvitationEmailService service = service(sender, "");
        assertFalse(service.isConfigured());
        CompanyUserException ex = assertThrows(CompanyUserException.class,
                () -> service.sendInvitation(invitation(), TOKEN, "Acme Labs", "Sam Admin"));
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, ex.getStatus());
        assertTrue(sender.sent.isEmpty());
    }
}
