package com.example.skillora_platform.user.event;

import com.example.skillora_platform.user.entity.InstructorReviewStatus;

public record InstructorReviewedEvent(Long userId, InstructorReviewStatus status, String reason) {
}
