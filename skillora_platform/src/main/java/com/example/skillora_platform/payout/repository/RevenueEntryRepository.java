package com.example.skillora_platform.payout.repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.example.skillora_platform.commerce.entity.OrderStatus;
import com.example.skillora_platform.payout.entity.InstructorPayout;
import com.example.skillora_platform.payout.entity.RevenueEntry;
import com.example.skillora_platform.payout.entity.RevenueEntryType;

public interface RevenueEntryRepository extends JpaRepository<RevenueEntry, Long> {

    record Earner(Long instructorId, String currency) {
    }

    record PayableLine(Long id, BigDecimal netAmount) {
    }

    record Unpaid(String currency, BigDecimal inRefundWindow, BigDecimal ready) {
    }

    record Shares(String currency, BigDecimal gross, BigDecimal platformFee, BigDecimal gatewayFee, BigDecimal tax,
            BigDecimal net, BigDecimal netInPayouts) {
    }

    Optional<RevenueEntry> findByOrderItemIdAndType(Long orderItemId, RevenueEntryType type);

    boolean existsByOrderItemIdAndType(Long orderItemId, RevenueEntryType type);

    @EntityGraph(attributePaths = {"orderItem", "payout"})
    Page<RevenueEntry> findByInstructorIdOrderByIdDesc(Long instructorId, Pageable pageable);

    @EntityGraph(attributePaths = {"orderItem", "payout"})
    Page<RevenueEntry> findByPayoutIdOrderByIdAsc(Long payoutId, Pageable pageable);

    /** Instructors with lines to pay for a month that has no payout yet. */
    @Query("""
            SELECT DISTINCT new com.example.skillora_platform.payout.repository.RevenueEntryRepository$Earner(
                e.instructor.id, e.currency)
            FROM RevenueEntry e
            WHERE e.payout IS NULL AND e.availableAt < :cutoff
              AND NOT EXISTS (SELECT 1 FROM InstructorPayout p
                  WHERE p.instructor = e.instructor AND p.currency = e.currency AND p.periodStart = :periodStart)
            """)
    List<Earner> findEarnersToClose(
            @Param("periodStart") LocalDate periodStart, @Param("cutoff") LocalDateTime cutoff);

    /** A sale waits while an admin still has to decide on its refund. */
    @Query("""
            SELECT new com.example.skillora_platform.payout.repository.RevenueEntryRepository$PayableLine(e.id, e.netAmount)
            FROM RevenueEntry e
            WHERE e.instructor.id = :instructorId AND e.currency = :currency
              AND e.payout IS NULL AND e.availableAt < :cutoff
              AND NOT EXISTS (SELECT 1 FROM Refund r WHERE r.orderItem = e.orderItem
                  AND r.status = com.example.skillora_platform.commerce.entity.RefundStatus.REQUESTED)
            """)
    List<PayableLine> findPayable(
            @Param("instructorId") Long instructorId,
            @Param("currency") String currency,
            @Param("cutoff") LocalDateTime cutoff);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE RevenueEntry e SET e.payout = :payout WHERE e.payout IS NULL AND e.id IN :ids")
    int linkToPayout(@Param("payout") InstructorPayout payout, @Param("ids") Collection<Long> ids);

    @Query("SELECT COALESCE(SUM(e.netAmount), 0) FROM RevenueEntry e WHERE e.payout.id = :payoutId")
    BigDecimal sumNetByPayoutId(@Param("payoutId") Long payoutId);

    @Query("""
            SELECT new com.example.skillora_platform.payout.repository.RevenueEntryRepository$Unpaid(
                e.currency,
                SUM(CASE WHEN e.availableAt >= :now THEN e.netAmount ELSE 0 END),
                SUM(CASE WHEN e.availableAt < :now THEN e.netAmount ELSE 0 END))
            FROM RevenueEntry e
            WHERE e.instructor.id = :instructorId AND e.payout IS NULL
            GROUP BY e.currency
            """)
    List<Unpaid> sumUnpaid(@Param("instructorId") Long instructorId, @Param("now") LocalDateTime now);

    @Query("""
            SELECT new com.example.skillora_platform.payout.repository.RevenueEntryRepository$Shares(
                e.currency, SUM(e.grossAmount), SUM(e.platformFee), SUM(e.gatewayFee), SUM(e.taxAmount),
                SUM(e.netAmount), SUM(CASE WHEN e.payout IS NOT NULL THEN e.netAmount ELSE 0 END))
            FROM RevenueEntry e
            GROUP BY e.currency
            """)
    List<Shares> sumShares();

    /** Sold courses without a ledger line: orders paid before the ledger existed. */
    @Query("""
            SELECT i.id FROM CommerceOrderItem i
            WHERE i.finalPrice > 0 AND i.order.status IN :paidStatuses AND i.id > :afterId
              AND NOT EXISTS (SELECT 1 FROM RevenueEntry e WHERE e.orderItem = i
                  AND e.type = com.example.skillora_platform.payout.entity.RevenueEntryType.SALE)
            ORDER BY i.id
            """)
    List<Long> findUnrecordedSales(
            @Param("paidStatuses") Collection<OrderStatus> paidStatuses,
            @Param("afterId") Long afterId,
            Pageable pageable);
}
