package com.example.skillora_platform.config;

import java.time.Duration;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@ConfigurationProperties(prefix = "skillora.auth.email-verification")
@Validated
public record EmailVerificationProperties(
        @NotBlank(message = "Email verification URL is required")
        String url,
        @NotNull Duration tokenTtl,
        @NotNull Duration resendCooldown
) {
}
