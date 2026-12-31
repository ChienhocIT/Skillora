package com.example.skillora_platform.commerce.entity;

/** Why captured money on an order needs a manual decision. */
public enum PaymentReviewReason {
    /** The gateway captured money after the order was cancelled, expired or otherwise closed. */
    PAID_AFTER_CLOSED,
    /** A second transaction succeeded on an order that was already paid. */
    DUPLICATE_PAYMENT
}
