package com.example.skillora_platform.payout.entity;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import com.example.skillora_platform.commerce.entity.OrderItem;
import com.example.skillora_platform.user.entity.User;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * One line of the instructor ledger. Lines are only added, never changed, except that closing a month links them to
 * a payout. On every line gross = platform fee + gateway fee + tax + net.
 */
@Entity
@Table(name = "revenue_entries", uniqueConstraints = @UniqueConstraint(
        name = "uq_revenue_entries_item_type", columnNames = {"order_item_id", "type"}))
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Builder
public class RevenueEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Who owned the course when it was sold. */
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "instructor_id", nullable = false, updatable = false)
    private User instructor;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_item_id", nullable = false, updatable = false)
    private OrderItem orderItem;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "type", nullable = false, updatable = false, length = 30)
    private RevenueEntryType type;

    @Column(name = "currency", nullable = false, updatable = false, length = 3)
    private String currency;

    @Column(name = "gross_amount", nullable = false, updatable = false, precision = 15, scale = 2)
    private BigDecimal grossAmount;

    @Column(name = "platform_fee", nullable = false, updatable = false, precision = 15, scale = 2)
    private BigDecimal platformFee;

    @Column(name = "gateway_fee", nullable = false, updatable = false, precision = 15, scale = 2)
    private BigDecimal gatewayFee;

    @Column(name = "tax_amount", nullable = false, updatable = false, precision = 15, scale = 2)
    private BigDecimal taxAmount;

    @Column(name = "net_amount", nullable = false, updatable = false, precision = 15, scale = 2)
    private BigDecimal netAmount;

    @Column(name = "platform_fee_percent", nullable = false, updatable = false, precision = 5, scale = 2)
    private BigDecimal platformFeePercent;

    @Column(name = "gateway_fee_percent", nullable = false, updatable = false, precision = 5, scale = 2)
    private BigDecimal gatewayFeePercent;

    @Column(name = "tax_percent", nullable = false, updatable = false, precision = 5, scale = 2)
    private BigDecimal taxPercent;

    @Column(name = "available_at", nullable = false, updatable = false)
    private LocalDateTime availableAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "payout_id")
    private InstructorPayout payout;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    public RevenueEntry reversal(LocalDateTime now) {
        return RevenueEntry.builder()
                .instructor(instructor)
                .orderItem(orderItem)
                .type(RevenueEntryType.REFUND)
                .currency(currency)
                .grossAmount(grossAmount.negate())
                .platformFee(platformFee.negate())
                .gatewayFee(gatewayFee.negate())
                .taxAmount(taxAmount.negate())
                .netAmount(netAmount.negate())
                .platformFeePercent(platformFeePercent)
                .gatewayFeePercent(gatewayFeePercent)
                .taxPercent(taxPercent)
                // Not paid out yet: both lines must land in the same month and cancel each other.
                .availableAt(payout == null ? availableAt : now)
                .createdAt(now)
                .build();
    }
}
