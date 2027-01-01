package com.example.skillora_platform.payout.entity;

public enum PayoutStatus {
    /** The month is closed; waiting for an admin. */
    PENDING,
    /** The payee is fixed and an admin has to send the money. */
    APPROVED,
    /** An admin recorded the reference of the transfer. */
    PAID
}
