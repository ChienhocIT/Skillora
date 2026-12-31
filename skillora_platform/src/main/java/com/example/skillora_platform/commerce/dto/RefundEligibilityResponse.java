package com.example.skillora_platform.commerce.dto;

import java.time.LocalDateTime;

import lombok.Builder;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Builder
public class RefundEligibilityResponse {

    private boolean eligible;
    /** Why the learner cannot request a refund; null when eligible. */
    private String message;
    private LocalDateTime deadline;
    private int openedLessons;
    private int allowedLessons;
}
