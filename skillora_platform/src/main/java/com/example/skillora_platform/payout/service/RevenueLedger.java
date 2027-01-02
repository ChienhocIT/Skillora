package com.example.skillora_platform.payout.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.example.skillora_platform.commerce.entity.Order;
import com.example.skillora_platform.commerce.entity.OrderItem;
import com.example.skillora_platform.config.PayoutProperties;
import com.example.skillora_platform.config.RefundProperties;
import com.example.skillora_platform.payout.entity.RevenueEntry;
import com.example.skillora_platform.payout.entity.RevenueEntryType;
import com.example.skillora_platform.payout.repository.RevenueEntryRepository;
import com.example.skillora_platform.user.entity.RoleName;
import com.example.skillora_platform.user.entity.User;

import lombok.RequiredArgsConstructor;

/**
 * Writes the instructor ledger in the same transaction as the sale or refund it records, so neither exists without
 * the other. The caller must hold the order lock.
 */
@Service
@RequiredArgsConstructor
public class RevenueLedger {

    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

    private final RevenueEntryRepository revenueEntryRepository;
    private final PayoutProperties payoutProperties;
    private final RefundProperties refundProperties;

    @Transactional(propagation = Propagation.MANDATORY)
    public void recordSale(OrderItem item) {
        if (item.getFinalPrice().signum() <= 0
                || revenueEntryRepository.existsByOrderItemIdAndType(item.getId(), RevenueEntryType.SALE)) {
            return;
        }
        saveSale(item);
    }

    /** Takes the instructor's share back. After a payout this leaves a debt that the next month settles. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void recordRefund(OrderItem item) {
        if (item.getFinalPrice().signum() <= 0
                || revenueEntryRepository.existsByOrderItemIdAndType(item.getId(), RevenueEntryType.REFUND)) {
            return;
        }
        RevenueEntry sale = revenueEntryRepository.findByOrderItemIdAndType(item.getId(), RevenueEntryType.SALE)
                .orElseGet(() -> saveSale(item));
        revenueEntryRepository.save(sale.reversal(LocalDateTime.now()));
    }

    private RevenueEntry saveSale(OrderItem item) {
        Order order = item.getOrder();
        User instructor = item.getCourse().getInstructor();
        // An admin's own courses belong to the platform, so nobody is owed a share of them.
        boolean platformCourse = !hasRole(instructor, RoleName.INSTRUCTOR) && hasRole(instructor, RoleName.ADMIN);
        BigDecimal platformRate = platformCourse ? HUNDRED : payoutProperties.platformFeePercent();
        BigDecimal gatewayRate = platformCourse ? BigDecimal.ZERO : payoutProperties.gatewayFeePercent();
        BigDecimal taxRate = platformCourse ? BigDecimal.ZERO : payoutProperties.taxPercent();

        BigDecimal gross = item.getFinalPrice();
        BigDecimal platformFee = percentOf(gross, platformRate, order.getCurrency());
        // Two rounded fees can add up to more than the price.
        BigDecimal gatewayFee = percentOf(gross, gatewayRate, order.getCurrency()).min(gross.subtract(platformFee));
        BigDecimal share = gross.subtract(platformFee).subtract(gatewayFee);
        BigDecimal tax = percentOf(share, taxRate, order.getCurrency());
        LocalDateTime paidAt = order.getPaidAt() == null ? order.getCreatedAt() : order.getPaidAt();
        return revenueEntryRepository.save(RevenueEntry.builder()
                .instructor(instructor)
                .orderItem(item)
                .type(RevenueEntryType.SALE)
                .currency(order.getCurrency())
                .grossAmount(gross)
                .platformFee(platformFee)
                .gatewayFee(gatewayFee)
                .taxAmount(tax)
                .netAmount(share.subtract(tax))
                .platformFeePercent(platformRate)
                .gatewayFeePercent(gatewayRate)
                .taxPercent(taxRate)
                .availableAt(paidAt.plus(refundProperties.window()))
                .createdAt(LocalDateTime.now())
                .build());
    }

    private BigDecimal percentOf(BigDecimal amount, BigDecimal percent, String currency) {
        return amount.multiply(percent)
                .divide(HUNDRED, "VND".equalsIgnoreCase(currency) ? 0 : 2, RoundingMode.HALF_UP);
    }

    private boolean hasRole(User user, RoleName name) {
        return user.getRoles().stream().anyMatch(role -> role.getName() == name);
    }
}
