package com.example.skillora_platform.commerce.service;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import com.example.skillora_platform.commerce.repository.OrderRepository;
import com.example.skillora_platform.config.OrderExpiryProperties;
import com.example.skillora_platform.config.PaymentReconcileProperties;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Component
@RequiredArgsConstructor
@Slf4j
public class OrderExpiryJob {

    private final OrderRepository orderRepository;
    private final OrderService orderService;
    private final OrderExpiryProperties properties;
    private final PaymentReconcileProperties reconcileProperties;

    /** Each order is closed in its own transaction so one failure does not hold back the rest. */
    @Scheduled(initialDelayString = "${skillora.order-expiry.interval:PT5M}",
            fixedDelayString = "${skillora.order-expiry.interval:PT5M}")
    public int expireStaleOrders() {
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime cutoff = now.minus(properties.pendingTtl());
        List<Long> orderIds = orderRepository.findExpirablePendingOrderIds(
                cutoff, now.minus(reconcileProperties.giveUpAfter()), PageRequest.of(0, properties.batchSize()));
        int expired = 0;
        for (Long orderId : orderIds) {
            try {
                if (orderService.expirePendingOrder(orderId)) {
                    expired++;
                }
            } catch (RuntimeException ex) {
                log.error("Unable to expire pending order {}", orderId, ex);
            }
        }
        if (expired > 0) {
            log.info("Expired {} pending orders idle since before {}", expired, cutoff);
        }
        return expired;
    }
}
