package com.example.skillora_platform.commerce.entity;

public enum OrderStatus {
    PENDING,
    PAID,
    FAILED,
    CANCELLED,
    REFUNDED,
    PARTIALLY_REFUNDED;

    /** True once the order accepted a payment, including when it was refunded later. */
    public boolean wasPaid() {
        return this == PAID || this == REFUNDED || this == PARTIALLY_REFUNDED;
    }
}
