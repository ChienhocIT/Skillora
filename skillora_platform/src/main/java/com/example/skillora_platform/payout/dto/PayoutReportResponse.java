package com.example.skillora_platform.payout.dto;

import java.math.BigDecimal;

/**
 * Totals of one currency since the start, for checking against bank statements.
 *
 * @param orderDifference  money kept from orders minus the ledger's gross; anything but zero means a missing line
 * @param payoutDifference payouts minus the ledger lines linked to them; anything but zero means a wrong payout
 */
public record PayoutReportResponse(
        String currency,
        BigDecimal gross,
        BigDecimal platformFee,
        BigDecimal gatewayFee,
        BigDecimal tax,
        BigDecimal instructorShare,
        BigDecimal notClosed,
        BigDecimal pending,
        BigDecimal approved,
        BigDecimal paid,
        BigDecimal orderDifference,
        BigDecimal payoutDifference
) {
}
