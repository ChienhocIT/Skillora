package com.example.skillora_platform.payout.dto;

import java.time.LocalDateTime;

import com.example.skillora_platform.user.entity.InstructorReviewStatus;
import com.example.skillora_platform.user.entity.UserStatus;

/**
 * The payee is the instructor's current account while the payout is PENDING, and the account fixed by the approval
 * afterwards. It is null until the instructor has entered all of it.
 */
public record AdminPayoutResponse(
        PayoutResponse payout,
        Long instructorId,
        String instructorName,
        String instructorEmail,
        UserStatus accountStatus,
        InstructorReviewStatus reviewStatus,
        Payee payee,
        LocalDateTime payeeUpdatedAt
) {

    public record Payee(String bankName, String accountNumber, String accountHolder) {
    }
}
