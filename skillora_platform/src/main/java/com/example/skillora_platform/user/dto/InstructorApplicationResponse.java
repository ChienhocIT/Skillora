package com.example.skillora_platform.user.dto;

import java.time.LocalDateTime;

import com.example.skillora_platform.user.entity.InstructorReviewStatus;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class InstructorApplicationResponse {

    private Long userId;
    private String fullName;
    private String email;
    private boolean emailVerified;
    private String title;
    private String expertise;
    private InstructorReviewStatus status;
    private String reviewReason;
    private LocalDateTime submittedAt;
    private LocalDateTime reviewedAt;
}
