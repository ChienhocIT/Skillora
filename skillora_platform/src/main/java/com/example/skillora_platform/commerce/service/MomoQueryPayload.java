package com.example.skillora_platform.commerce.service;

public record MomoQueryPayload(
        String partnerCode,
        String requestId,
        String orderId,
        String lang,
        String signature
) {
}
