package com.example.skillora_platform.config;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** Limits for refunds requested because the learner changed their mind. Other refunds ignore both. */
@ConfigurationProperties(prefix = "skillora.refund")
public record RefundProperties(
        @DefaultValue("P7D") Duration window,
        @DefaultValue("20") int maxProgressPercent
) {

    public RefundProperties {
        if (window.isNegative() || window.isZero()) {
            throw new IllegalArgumentException("skillora.refund.window must be positive");
        }
        if (maxProgressPercent < 0 || maxProgressPercent > 100) {
            throw new IllegalArgumentException("skillora.refund.max-progress-percent must be between 0 and 100");
        }
    }
}
