package com.example.skillora_platform.user.event;

import java.time.LocalDateTime;

public record EmailVerificationIssuedEvent(String email, String fullName, String rawToken, LocalDateTime expiresAt) {

    @Override
    public String toString() {
        return "EmailVerificationIssuedEvent[token redacted]";
    }
}
