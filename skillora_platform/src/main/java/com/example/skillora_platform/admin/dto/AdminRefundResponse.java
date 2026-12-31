package com.example.skillora_platform.admin.dto;

import java.time.LocalDateTime;

import com.example.skillora_platform.commerce.dto.RefundResponse;
import com.example.skillora_platform.commerce.entity.OrderStatus;
import com.example.skillora_platform.commerce.entity.PaymentGateway;

import lombok.Builder;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Builder
public class AdminRefundResponse {

    private RefundResponse refund;
    private String customerName;
    private String customerEmail;
    private OrderStatus orderStatus;
    private LocalDateTime paidAt;
    private PaymentGateway gateway;
    private String gatewayTransactionId;
    private Integer openedLessons;
    private Integer totalLessons;
    /** Set only while a change-of-mind request waits for a decision. */
    private Integer currentOpenedLessons;
    private Integer allowedLessons;
}
