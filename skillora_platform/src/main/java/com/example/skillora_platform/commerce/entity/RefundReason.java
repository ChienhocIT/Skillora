package com.example.skillora_platform.commerce.entity;

public enum RefundReason {
    /** The learner changed their mind; limited by time and progress. */
    CHANGE_OF_MIND,
    /** The course was taken down or is faulty. */
    COURSE_REMOVED,
    /** Money arrived after the order was cancelled or expired. */
    PAID_AFTER_CLOSED,
    /** The customer paid twice, for the same order or for a course they already own. */
    DUPLICATE_PAYMENT
}
