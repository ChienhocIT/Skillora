package com.example.skillora_platform.payout.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import com.example.skillora_platform.payout.entity.RevenueEntry;
import com.example.skillora_platform.payout.entity.RevenueEntryType;

/** Says nothing about who bought the course. */
public record RevenueEntryResponse(
        Long id,
        RevenueEntryType type,
        String courseTitle,
        String currency,
        BigDecimal grossAmount,
        BigDecimal platformFee,
        BigDecimal gatewayFee,
        BigDecimal taxAmount,
        BigDecimal netAmount,
        BigDecimal platformFeePercent,
        LocalDateTime availableAt,
        Long payoutId,
        LocalDateTime createdAt
) {

    public static RevenueEntryResponse from(RevenueEntry entry) {
        return new RevenueEntryResponse(entry.getId(), entry.getType(), entry.getOrderItem().getCourseTitleSnapshot(),
                entry.getCurrency(), entry.getGrossAmount(), entry.getPlatformFee(), entry.getGatewayFee(),
                entry.getTaxAmount(), entry.getNetAmount(), entry.getPlatformFeePercent(), entry.getAvailableAt(),
                entry.getPayout() == null ? null : entry.getPayout().getId(), entry.getCreatedAt());
    }
}
