package com.example.skillora_platform.commerce.service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.example.skillora_platform.commerce.dto.RefundResponse;
import com.example.skillora_platform.commerce.entity.Order;
import com.example.skillora_platform.commerce.entity.OrderItem;
import com.example.skillora_platform.commerce.entity.PaymentTransaction;
import com.example.skillora_platform.commerce.entity.Refund;
import com.example.skillora_platform.commerce.entity.RefundReason;
import com.example.skillora_platform.commerce.entity.RefundStatus;
import com.example.skillora_platform.commerce.repository.RefundRepository;
import com.example.skillora_platform.notification.event.RefundUpdatedEvent;
import com.example.skillora_platform.payout.service.RevenueLedger;

import lombok.RequiredArgsConstructor;

/** Opens refund records. The caller must hold the order lock. No money moves here: an admin sends it. */
@Service
@RequiredArgsConstructor
public class RefundLedger {

    private final RefundRepository refundRepository;
    private final RevenueLedger revenueLedger;
    private final ApplicationEventPublisher eventPublisher;

    /** Policy always returns money the order could not accept, so no decision is left: it is owed at once. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void oweSurplus(Order order, PaymentTransaction transaction, RefundReason reason) {
        open(Refund.builder()
                .order(order)
                .paymentTransaction(transaction)
                .reason(reason)
                .status(RefundStatus.APPROVED)
                .decidedAt(LocalDateTime.now())
                .amount(transaction.getAmount())
                .activeKey(Refund.keyFor(transaction))
                .build());
    }

    /** The order was accepted, but the customer already owns this course from another purchase. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void oweDuplicateItem(OrderItem item, PaymentTransaction transaction) {
        if (item.getFinalPrice().compareTo(BigDecimal.ZERO) <= 0) {
            return;
        }
        open(forItem(item, transaction, RefundReason.DUPLICATE_PAYMENT, RefundStatus.APPROVED)
                .decidedAt(LocalDateTime.now())
                .build());
        revenueLedger.recordRefund(item);
    }

    Refund.RefundBuilder forItem(
            OrderItem item, PaymentTransaction transaction, RefundReason reason, RefundStatus status) {
        return Refund.builder()
                .order(item.getOrder())
                .orderItem(item)
                .paymentTransaction(transaction)
                .reason(reason)
                .status(status)
                .amount(item.getFinalPrice())
                .activeKey(Refund.keyFor(item));
    }

    Refund open(Refund refund) {
        refund.setCurrency(refund.getOrder().getCurrency());
        Refund saved = refundRepository.saveAndFlush(refund);
        eventPublisher.publishEvent(new RefundUpdatedEvent(saved.getId()));
        return saved;
    }

    @Transactional(readOnly = true)
    public List<RefundResponse> forOrder(Long orderId) {
        return refundRepository.findByOrderIdOrderById(orderId).stream().map(this::toResponse).toList();
    }

    RefundResponse toResponse(Refund refund) {
        OrderItem item = refund.getOrderItem();
        return RefundResponse.builder()
                .id(refund.getId())
                .orderId(refund.getOrder().getId())
                .orderItemId(item == null ? null : item.getId())
                .courseTitle(item == null ? null : item.getCourseTitleSnapshot())
                .reason(refund.getReason())
                .status(refund.getStatus())
                .amount(refund.getAmount())
                .currency(refund.getCurrency())
                .customerNote(refund.getCustomerNote())
                .adminNote(refund.getAdminNote())
                .gatewayRefundReference(refund.getGatewayRefundReference())
                .createdAt(refund.getCreatedAt())
                .decidedAt(refund.getDecidedAt())
                .completedAt(refund.getCompletedAt())
                .build();
    }
}
