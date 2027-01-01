package com.example.skillora_platform.commerce.service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import com.example.skillora_platform.commerce.entity.PaymentTransaction;
import com.example.skillora_platform.commerce.entity.TxStatus;
import com.example.skillora_platform.commerce.repository.PaymentTransactionRepository;
import com.example.skillora_platform.config.OrderExpiryProperties;
import com.example.skillora_platform.config.PaymentReconcileProperties;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * Finds payments whose callback never arrived. It looks at waiting transactions of any order, also cancelled ones,
 * because money for a cancelled order must be refunded.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class PaymentReconciliationJob {

    private final PaymentTransactionRepository paymentTransactionRepository;
    private final PaymentGatewayQueryService gatewayQueryService;
    private final PaymentSettlementService settlementService;
    private final PaymentReconcileProperties properties;
    private final OrderExpiryProperties orderExpiryProperties;

    @Scheduled(initialDelayString = "${skillora.payment.reconcile.interval:PT5M}",
            fixedDelayString = "${skillora.payment.reconcile.interval:PT5M}")
    public void reconcileWaitingPayments() {
        LocalDateTime now = LocalDateTime.now();
        List<PaymentTransaction> waiting = paymentTransactionRepository.findWaitingForGateway(
                now.minus(properties.giveUpAfter()), now.minus(properties.checkAfter()),
                PageRequest.of(0, properties.batchSize()));
        for (PaymentTransaction tx : waiting) {
            try {
                reconcile(tx);
            } catch (RuntimeException ex) {
                log.error("Unable to reconcile payment transaction {}", tx.getId(), ex);
            }
        }
    }

    private void reconcile(PaymentTransaction tx) {
        GatewayResult result = gatewayQueryService.query(tx);
        switch (result.state()) {
            case CAPTURED -> settleCaptured(tx, result);
            case DECLINED -> {
                // A declined payment may carry no amount, and nothing was charged that could differ.
                settlementService.settle(tx.getId(), withAmount(result, tx.getAmount()));
                // An order paid by another attempt ignores this one, so close it here.
                close(tx, result.message());
            }
            case NOT_PAID_YET -> {
                if (tx.getCreatedAt().isBefore(LocalDateTime.now().minus(orderExpiryProperties.pendingTtl()))) {
                    close(tx, "Nobody paid before the order expired");
                } else {
                    checkAgainLater(tx);
                }
            }
            case UNDECIDED -> {
                log.warn("Payment transaction {} for order {} is still undecided at {}: code={}, {}",
                        tx.getId(), tx.getOrder().getId(), tx.getGateway(), result.code(), result.message());
                checkAgainLater(tx);
            }
        }
    }

    private void settleCaptured(PaymentTransaction tx, GatewayResult result) {
        if (result.amount() == null || result.amount().compareTo(tx.getAmount()) != 0) {
            log.error("{} captured {} for payment transaction {}, expected {}. Check it by hand",
                    tx.getGateway(), result.amount(), tx.getId(), tx.getAmount());
            checkAgainLater(tx);
            return;
        }
        PaymentSettlementService.Settlement settlement = settlementService.settle(tx.getId(), result);
        log.warn("Recovered payment transaction {} of order {} without a callback: {}",
                tx.getId(), settlement.orderId(), settlement.status());
    }

    private void close(PaymentTransaction tx, String message) {
        paymentTransactionRepository.closeWaiting(tx.getId(), TxStatus.FAILED, message, LocalDateTime.now());
    }

    private void checkAgainLater(PaymentTransaction tx) {
        paymentTransactionRepository.markChecked(tx.getId(), LocalDateTime.now());
    }

    private GatewayResult withAmount(GatewayResult result, BigDecimal amount) {
        return new GatewayResult(result.state(), amount, result.code(), result.message(),
                result.gatewayTransactionId(), result.payType(), result.responseTime(), result.raw());
    }
}
