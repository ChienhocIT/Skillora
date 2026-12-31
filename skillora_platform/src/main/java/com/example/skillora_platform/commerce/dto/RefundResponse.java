package com.example.skillora_platform.commerce.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import com.example.skillora_platform.commerce.entity.RefundReason;
import com.example.skillora_platform.commerce.entity.RefundStatus;

import lombok.Builder;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Builder
public class RefundResponse {

    private Long id;
    private Long orderId;
    /** Null when a whole surplus transaction is refunded. */
    private Long orderItemId;
    private String courseTitle;
    private RefundReason reason;
    private RefundStatus status;
    private BigDecimal amount;
    private String currency;
    private String customerNote;
    private String adminNote;
    private String gatewayRefundReference;
    private LocalDateTime createdAt;
    private LocalDateTime decidedAt;
    private LocalDateTime completedAt;
}
