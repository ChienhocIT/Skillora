package com.example.skillora_platform.commerce.service;

import java.math.BigDecimal;

/** What a gateway says about one of our transactions, whether it called us or we asked. */
public record GatewayResult(
        State state,
        BigDecimal amount,
        String code,
        String message,
        String gatewayTransactionId,
        String payType,
        Long responseTime,
        Object raw
) {

    public enum State {
        CAPTURED,
        DECLINED,
        /** Nobody has paid yet, but the pay page may still be open. */
        NOT_PAID_YET,
        /** The gateway is processing, unreachable, or gave an answer we must not read as "no money taken". */
        UNDECIDED
    }

    static GatewayResult undecided(String message) {
        return new GatewayResult(State.UNDECIDED, null, null, message, null, null, null, null);
    }

    boolean decided() {
        return state == State.CAPTURED || state == State.DECLINED;
    }

    boolean captured() {
        return state == State.CAPTURED;
    }
}
