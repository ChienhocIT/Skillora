package com.example.skillora_platform.user.service;

import java.time.LocalDateTime;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.skillora_platform.config.EmailVerificationProperties;
import com.example.skillora_platform.exception.BusinessException;
import com.example.skillora_platform.exception.ResourceNotFoundException;
import com.example.skillora_platform.user.dto.EmailVerificationResponse;
import com.example.skillora_platform.user.entity.EmailVerificationToken;
import com.example.skillora_platform.user.entity.User;
import com.example.skillora_platform.user.entity.UserStatus;
import com.example.skillora_platform.user.event.EmailVerificationIssuedEvent;
import com.example.skillora_platform.user.repository.EmailVerificationTokenRepository;
import com.example.skillora_platform.user.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Service
@RequiredArgsConstructor
@Slf4j
public class EmailVerificationService {

    private final UserRepository userRepository;
    private final EmailVerificationTokenRepository tokenRepository;
    private final SecureTokenService secureTokenService;
    private final EmailVerificationProperties properties;
    private final EmailVerificationMailService mailService;
    private final ApplicationEventPublisher eventPublisher;
    private final Environment environment;

    /** Queues the first verification email; it is sent once the registration commits. */
    @Transactional
    public void issueForRegistration(User user) {
        eventPublisher.publishEvent(createToken(user));
    }

    @Transactional
    public EmailVerificationResponse resend(String actorEmail) {
        // The row lock keeps concurrent resend requests from bypassing the cooldown.
        User user = userRepository.findWithLockByEmailIgnoreCase(actorEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (!isActive(user)) {
            throw new BusinessException("Account is not active", HttpStatus.FORBIDDEN);
        }
        if (user.isEmailVerified()) {
            return EmailVerificationResponse.builder().emailVerified(true).build();
        }
        requireCooldownElapsed(user);

        tokenRepository.deleteByUserId(user.getId());
        EmailVerificationIssuedEvent issued = createToken(user);
        boolean exposeToken = environment.acceptsProfiles(Profiles.of("dev", "test"));
        try {
            mailService.send(issued);
        } catch (RuntimeException ex) {
            log.warn("Could not send a verification email: {}", ex.getClass().getSimpleName());
            if (!exposeToken) {
                throw new BusinessException("Verification email could not be sent. Please try again later.",
                        HttpStatus.SERVICE_UNAVAILABLE);
            }
        }
        return EmailVerificationResponse.builder()
                .emailVerified(false)
                .verificationToken(exposeToken ? issued.rawToken() : null)
                .expiresAt(issued.expiresAt())
                .build();
    }

    @Transactional
    public void verify(String rawToken) {
        EmailVerificationToken token = tokenRepository.findByTokenHash(secureTokenService.hashToken(rawToken))
                .orElseThrow(this::invalidToken);
        LocalDateTime now = LocalDateTime.now();
        User user = token.getUser();
        if (token.getUsedAt() != null || !token.getExpiresAt().isAfter(now) || !isActive(user)) {
            throw invalidToken();
        }
        token.setUsedAt(now);
        user.setEmailVerified(true);
    }

    private EmailVerificationIssuedEvent createToken(User user) {
        String rawToken = secureTokenService.generateToken();
        LocalDateTime expiresAt = LocalDateTime.now().plus(properties.tokenTtl());
        tokenRepository.save(EmailVerificationToken.builder()
                .user(user)
                .tokenHash(secureTokenService.hashToken(rawToken))
                .expiresAt(expiresAt)
                .build());
        return new EmailVerificationIssuedEvent(user.getEmail(), user.getFullName(), rawToken, expiresAt);
    }

    private void requireCooldownElapsed(User user) {
        LocalDateTime threshold = LocalDateTime.now().minus(properties.resendCooldown());
        tokenRepository.findFirstByUserIdOrderByCreatedAtDesc(user.getId())
                .filter(token -> token.getCreatedAt().isAfter(threshold))
                .ifPresent(token -> {
                    throw new BusinessException("Please wait before requesting another verification email",
                            HttpStatus.TOO_MANY_REQUESTS);
                });
    }

    private boolean isActive(User user) {
        return user.getStatus() == UserStatus.ACTIVE && user.getDeletedAt() == null;
    }

    /** One answer for unknown, used and expired tokens. Not 401: the web proxy treats 401 as a dead session. */
    private BusinessException invalidToken() {
        return new BusinessException("Invalid or expired verification link", HttpStatus.BAD_REQUEST);
    }
}
