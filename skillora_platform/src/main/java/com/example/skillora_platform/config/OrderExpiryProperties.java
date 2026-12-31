package com.example.skillora_platform.config;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** Pending orders with no checkout or payment attempt for {@code pendingTtl} are closed automatically. */
@ConfigurationProperties(prefix = "skillora.order-expiry")
public record OrderExpiryProperties(
        @DefaultValue("PT24H") Duration pendingTtl,
        @DefaultValue("200") int batchSize
) {

    public OrderExpiryProperties {
        if (pendingTtl.isNegative() || pendingTtl.isZero()) {
            throw new IllegalArgumentException("skillora.order-expiry.pending-ttl must be positive");
        }
        if (batchSize < 1) {
            throw new IllegalArgumentException("skillora.order-expiry.batch-size must be at least 1");
        }
    }
}
