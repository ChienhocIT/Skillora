package com.example.skillora_platform.config;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * A payment still waiting {@code checkAfter} its last check is looked up at the gateway. One the gateway cannot
 * decide keeps its order open until {@code giveUpAfter}; after that only a person can settle it.
 */
@ConfigurationProperties(prefix = "skillora.payment.reconcile")
public record PaymentReconcileProperties(
        @DefaultValue("PT30M") Duration checkAfter,
        @DefaultValue("P7D") Duration giveUpAfter,
        @DefaultValue("50") int batchSize
) {

    public PaymentReconcileProperties {
        if (checkAfter.isNegative() || checkAfter.isZero()) {
            throw new IllegalArgumentException("skillora.payment.reconcile.check-after must be positive");
        }
        if (giveUpAfter.compareTo(checkAfter) <= 0) {
            throw new IllegalArgumentException("skillora.payment.reconcile.give-up-after must exceed check-after");
        }
        if (batchSize < 1) {
            throw new IllegalArgumentException("skillora.payment.reconcile.batch-size must be at least 1");
        }
    }
}
