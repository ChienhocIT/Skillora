package com.example.skillora_platform.payout.dto;

import java.time.LocalDateTime;

/** The number is never sent back whole, so a stolen session cannot read it. */
public record PayoutAccountResponse(
        String bankName, String accountEnding, String accountHolder, LocalDateTime updatedAt) {
}
