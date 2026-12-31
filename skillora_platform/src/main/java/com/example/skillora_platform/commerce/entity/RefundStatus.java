package com.example.skillora_platform.commerce.entity;

public enum RefundStatus {
    /** Waiting for an admin decision. */
    REQUESTED,
    /** The money is owed to the customer but has not been sent back yet. */
    APPROVED,
    REJECTED,
    /** An admin recorded the gateway reference of the refund. */
    COMPLETED
}
