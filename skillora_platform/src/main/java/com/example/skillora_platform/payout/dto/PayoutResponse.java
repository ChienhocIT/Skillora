package com.example.skillora_platform.payout.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

import com.example.skillora_platform.payout.entity.InstructorPayout;
import com.example.skillora_platform.payout.entity.PayoutStatus;

public record PayoutResponse(
        Long id,
        LocalDate periodStart,
        BigDecimal amount,
        String currency,
        PayoutStatus status,
        String returnedReason,
        String transferReference,
        LocalDateTime createdAt,
        LocalDateTime approvedAt,
        LocalDateTime paidAt
) {

    public static PayoutResponse from(InstructorPayout payout) {
        return new PayoutResponse(payout.getId(), payout.getPeriodStart(), payout.getAmount(), payout.getCurrency(),
                payout.getStatus(), payout.getReturnedReason(), payout.getTransferReference(), payout.getCreatedAt(),
                payout.getApprovedAt(), payout.getPaidAt());
    }
}
