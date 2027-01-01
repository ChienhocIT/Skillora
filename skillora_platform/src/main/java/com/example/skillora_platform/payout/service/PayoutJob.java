package com.example.skillora_platform.payout.service;

import java.time.LocalDate;
import java.util.List;

import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import com.example.skillora_platform.commerce.entity.OrderStatus;
import com.example.skillora_platform.payout.repository.RevenueEntryRepository;
import com.example.skillora_platform.payout.repository.RevenueEntryRepository.Earner;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * Closes the last finished month. It runs often and does nothing once a month is closed, so a server that was down on
 * the first day catches up by itself.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class PayoutJob {

    private static final int BATCH_SIZE = 200;
    private static final List<OrderStatus> PAID =
            List.of(OrderStatus.PAID, OrderStatus.PARTIALLY_REFUNDED, OrderStatus.REFUNDED);

    private final RevenueEntryRepository revenueEntryRepository;
    private final PayoutClosingService closingService;

    @Scheduled(initialDelayString = "${skillora.payout.interval:PT30M}",
            fixedDelayString = "${skillora.payout.interval:PT30M}")
    public void run() {
        recordMissingSales();
        closeMonthBefore(LocalDate.now());
    }

    private void recordMissingSales() {
        int recorded = 0;
        long lastId = 0;
        List<Long> itemIds;
        do {
            itemIds = revenueEntryRepository.findUnrecordedSales(PAID, lastId, PageRequest.of(0, BATCH_SIZE));
            for (Long itemId : itemIds) {
                lastId = itemId;
                try {
                    closingService.recordMissingSale(itemId);
                    recorded++;
                } catch (RuntimeException ex) {
                    log.error("Unable to record the sale of order item {}", itemId, ex);
                }
            }
        } while (itemIds.size() == BATCH_SIZE);
        if (recorded > 0) {
            log.info("Added {} earlier sales to the instructor ledger", recorded);
        }
    }

    public int closeMonthBefore(LocalDate today) {
        LocalDate monthEnd = today.withDayOfMonth(1);
        LocalDate periodStart = monthEnd.minusMonths(1);
        int closed = 0;
        for (Earner earner : revenueEntryRepository.findEarnersToClose(periodStart, monthEnd.atStartOfDay())) {
            try {
                if (closingService.close(earner, periodStart)) {
                    closed++;
                }
            } catch (RuntimeException ex) {
                log.error("Unable to close {} for instructor {}", periodStart, earner.instructorId(), ex);
            }
        }
        if (closed > 0) {
            log.info("Closed {} with {} instructor payouts", periodStart, closed);
        }
        return closed;
    }
}
