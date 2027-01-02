package com.example.skillora_platform.payout.service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import com.example.skillora_platform.commerce.entity.OrderItem;
import com.example.skillora_platform.commerce.entity.Refund;
import com.example.skillora_platform.commerce.entity.RefundStatus;
import com.example.skillora_platform.commerce.repository.OrderItemRepository;
import com.example.skillora_platform.commerce.repository.RefundRepository;
import com.example.skillora_platform.commerce.service.OrderService;
import com.example.skillora_platform.notification.event.PayoutUpdatedEvent;
import com.example.skillora_platform.payout.entity.InstructorPayout;
import com.example.skillora_platform.payout.entity.PayoutStatus;
import com.example.skillora_platform.payout.repository.InstructorPayoutRepository;
import com.example.skillora_platform.payout.repository.RevenueEntryRepository;
import com.example.skillora_platform.payout.repository.RevenueEntryRepository.Earner;
import com.example.skillora_platform.payout.repository.RevenueEntryRepository.PayableLine;
import com.example.skillora_platform.user.repository.UserRepository;

import lombok.RequiredArgsConstructor;

/** The two steps of the payout job, each in a transaction of its own. */
@Service
@RequiredArgsConstructor
public class PayoutClosingService {

    private final RevenueEntryRepository revenueEntryRepository;
    private final InstructorPayoutRepository payoutRepository;
    private final OrderItemRepository orderItemRepository;
    private final RefundRepository refundRepository;
    private final UserRepository userRepository;
    private final OrderService orderService;
    private final RevenueLedger revenueLedger;
    private final ApplicationEventPublisher eventPublisher;

    /** Adds the lines of a course sold before the ledger existed, at today's rates. */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void recordMissingSale(Long orderItemId) {
        OrderItem item = orderItemRepository.findById(orderItemId).orElseThrow();
        orderService.lockOrder(item.getOrder().getId());
        revenueLedger.recordSale(item);
        boolean refunded = refundRepository.findByOrderIdOrderById(item.getOrder().getId()).stream()
                .filter(refund -> refund.getOrderItem() != null && refund.getOrderItem().getId().equals(orderItemId))
                .map(Refund::getStatus)
                .anyMatch(Set.of(RefundStatus.APPROVED, RefundStatus.COMPLETED)::contains);
        if (refunded) {
            revenueLedger.recordRefund(item);
        }
    }

    /**
     * Collects everything payable before the end of the month into one payout. Lines that together owe nothing, or
     * less than nothing, stay open for the next month. Two servers closing the same month collide on the unique
     * period, so only one payout is created.
     */
    @Transactional
    public boolean close(Earner earner, LocalDate periodStart) {
        List<PayableLine> lines = revenueEntryRepository.findPayable(
                earner.instructorId(), earner.currency(), periodStart.plusMonths(1).atStartOfDay());
        BigDecimal amount = lines.stream().map(PayableLine::netAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
        if (amount.signum() <= 0) {
            return false;
        }
        InstructorPayout payout = payoutRepository.saveAndFlush(InstructorPayout.builder()
                .instructor(userRepository.getReferenceById(earner.instructorId()))
                .periodStart(periodStart)
                .amount(amount)
                .currency(earner.currency())
                .status(PayoutStatus.PENDING)
                .build());
        int linked = revenueEntryRepository.linkToPayout(payout, lines.stream().map(PayableLine::id).toList());
        if (linked != lines.size()) {
            throw new IllegalStateException("Ledger lines of instructor " + earner.instructorId()
                    + " were paid out by someone else");
        }
        eventPublisher.publishEvent(new PayoutUpdatedEvent(payout.getId()));
        return true;
    }
}
