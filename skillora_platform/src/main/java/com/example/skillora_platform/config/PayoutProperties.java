package com.example.skillora_platform.config;

import java.math.BigDecimal;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * How a sale is shared. Each sale keeps the rates it was made with, so a change applies to later sales only.
 * The platform fee and the gateway fee are parts of the price; tax is a part of what is left after both.
 */
@ConfigurationProperties(prefix = "skillora.payout")
public record PayoutProperties(
        @DefaultValue("30") BigDecimal platformFeePercent,
        @DefaultValue("0") BigDecimal gatewayFeePercent,
        @DefaultValue("0") BigDecimal taxPercent
) {

    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

    public PayoutProperties {
        requirePercent("platform-fee-percent", platformFeePercent);
        requirePercent("gateway-fee-percent", gatewayFeePercent);
        requirePercent("tax-percent", taxPercent);
        if (platformFeePercent.add(gatewayFeePercent).compareTo(HUNDRED) > 0) {
            throw new IllegalArgumentException("skillora.payout platform and gateway fees must not exceed 100 together");
        }
    }

    /** The ledger stores rates with two decimals, so a finer one could not be reproduced from it. */
    private static void requirePercent(String name, BigDecimal value) {
        if (value.signum() < 0 || value.compareTo(HUNDRED) > 0 || value.stripTrailingZeros().scale() > 2) {
            throw new IllegalArgumentException(
                    "skillora.payout." + name + " must be between 0 and 100 with at most two decimals");
        }
    }
}
