package com.example.skillora_platform.notification.event;

/** Published once for each status an instructor payout enters. */
public record PayoutUpdatedEvent(Long payoutId) {
}
