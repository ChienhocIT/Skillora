package com.example.skillora_platform.commerce.service;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.skillora_platform.commerce.entity.Order;
import com.example.skillora_platform.commerce.entity.PaymentTransaction;
import com.example.skillora_platform.commerce.entity.TxStatus;
import com.example.skillora_platform.commerce.repository.PaymentTransactionRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/** Records a gateway's verified verdict exactly once, however it reached us: IPN, browser return or our own query. */
@Service
@RequiredArgsConstructor
@Slf4j
public class PaymentSettlementService {

    public enum Status {
        PAID,
        /** Money arrived that the order cannot accept, so it is owed back. */
        REVIEW,
        FAILED,
        /** Nothing recorded: the gateway has not decided, so the reconciliation job asks again. */
        WAITING,
        AMOUNT_MISMATCH
    }

    public record Settlement(Long orderId, Status status) {
    }

    private final PaymentTransactionRepository paymentTransactionRepository;
    private final OrderService orderService;
    private final ObjectMapper objectMapper;
    private final EntityManager entityManager;

    @Transactional
    public Settlement settle(Long paymentTransactionId, GatewayResult result) {
        PaymentTransaction tx = paymentTransactionRepository.findById(paymentTransactionId).orElseThrow();
        Order order = lockForSettlement(tx);
        if (!result.decided()) {
            boolean settled = tx.getStatus() == TxStatus.SUCCESS;
            return new Settlement(order.getId(), settled ? capturedStatus(order) : Status.WAITING);
        }
        if (result.amount() == null || result.amount().compareTo(order.getTotalAmount()) != 0) {
            record(tx, TxStatus.FAILED, result, tx.getGateway() + " amount mismatch");
            return new Settlement(order.getId(), Status.AMOUNT_MISMATCH);
        }
        if (alreadySettled(tx, order, result.captured())) {
            return new Settlement(order.getId(), capturedStatus(order));
        }
        if (result.captured()) {
            record(tx, TxStatus.SUCCESS, result, result.message());
            orderService.settleFromGateway(
                    order.getId(), tx.getGateway(), result.gatewayTransactionId(), tx.getId());
            return new Settlement(order.getId(), capturedStatus(order));
        }
        record(tx, TxStatus.FAILED, result, result.message());
        orderService.markFailedFromGateway(order.getId(), tx.getId(), result.message());
        return new Settlement(order.getId(), Status.FAILED);
    }

    /** Locks the order first, then reloads the transaction so a concurrent callback's result is visible. */
    private Order lockForSettlement(PaymentTransaction tx) {
        Order order = orderService.lockOrder(tx.getOrder().getId());
        entityManager.refresh(tx, LockModeType.PESSIMISTIC_WRITE);
        return order;
    }

    /** A capture by another transaction of a paid order is not settled yet: that is a second charge to record. */
    private boolean alreadySettled(PaymentTransaction tx, Order order, boolean captured) {
        return tx.getStatus() == TxStatus.SUCCESS || (order.getStatus().wasPaid() && !captured);
    }

    private Status capturedStatus(Order order) {
        return order.getStatus().wasPaid() ? Status.PAID : Status.REVIEW;
    }

    private void record(PaymentTransaction tx, TxStatus status, GatewayResult result, String message) {
        tx.setStatus(status);
        tx.setResultCode(result.code());
        tx.setMessage(message);
        tx.setGatewayTransactionId(result.gatewayTransactionId());
        tx.setPayType(result.payType());
        tx.setResponseTime(result.responseTime());
        tx.setRawResponse(toJson(result.raw()));
        paymentTransactionRepository.save(tx);
    }

    private String toJson(Object value) {
        try {
            return value == null ? null : objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException ex) {
            log.warn("Unable to serialize payment payload", ex);
            return null;
        }
    }
}
