package com.example.skillora_platform.payout.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record EarningsResponse(
        List<Balance> balances,
        BigDecimal platformFeePercent,
        BigDecimal gatewayFeePercent,
        BigDecimal taxPercent,
        long refundWindowDays,
        LocalDate nextClosingDate,
        PayoutAccountResponse payoutAccount
) {

    /**
     * @param inRefundWindow sales a learner can still give back
     * @param ready          waits for the next monthly closing; negative after a refund of money already paid out
     * @param beingPaid      closed months that an admin has not sent yet
     */
    public record Balance(
            String currency, BigDecimal inRefundWindow, BigDecimal ready, BigDecimal beingPaid, BigDecimal paid) {
    }
}
