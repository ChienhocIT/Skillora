package com.example.skillora_platform.user.dto;

import java.time.LocalDateTime;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class EmailVerificationResponse {

    private boolean emailVerified;
    /** Only populated in the dev and test profiles. */
    private String verificationToken;
    private LocalDateTime expiresAt;
}
