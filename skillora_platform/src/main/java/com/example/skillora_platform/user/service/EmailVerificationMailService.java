package com.example.skillora_platform.user.service;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import com.example.skillora_platform.config.EmailVerificationProperties;
import com.example.skillora_platform.user.event.EmailVerificationIssuedEvent;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Service
@RequiredArgsConstructor
@Slf4j
public class EmailVerificationMailService {

    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final EmailVerificationProperties properties;

    /** Registration must survive a mail outage; the user can request another link later. */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onRegistration(EmailVerificationIssuedEvent event) {
        try {
            send(event);
        } catch (RuntimeException ex) {
            log.warn("Could not send the registration verification email: {}", ex.getClass().getSimpleName());
        }
    }

    public void send(EmailVerificationIssuedEvent event) {
        JavaMailSender mailSender = mailSenderProvider.getIfAvailable();
        if (mailSender == null) {
            throw new IllegalStateException("Mail sender is not configured");
        }

        SimpleMailMessage message = new SimpleMailMessage();
        message.setTo(event.email());
        message.setSubject("Verify your Skillora email");
        message.setText("""
                Hello %s,

                Confirm that this email address belongs to your Skillora account:
                %s

                This link expires at %s and works once.
                If you did not create a Skillora account, ignore this email and do not open the link.
                """.formatted(event.fullName(), properties.url().replace("{token}", event.rawToken()),
                event.expiresAt()));
        mailSender.send(message);
    }
}
