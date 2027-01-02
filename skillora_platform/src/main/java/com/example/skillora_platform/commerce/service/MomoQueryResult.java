package com.example.skillora_platform.commerce.service;

public record MomoQueryResult(
        String partnerCode,
        String requestId,
        String orderId,
        Long amount,
        Long transId,
        String payType,
        Integer resultCode,
        String message,
        Long responseTime
) {
}
