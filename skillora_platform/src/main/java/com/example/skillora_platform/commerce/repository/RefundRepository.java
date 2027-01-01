package com.example.skillora_platform.commerce.repository;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.example.skillora_platform.commerce.entity.Refund;
import com.example.skillora_platform.commerce.entity.RefundStatus;

public interface RefundRepository extends JpaRepository<Refund, Long> {

    @EntityGraph(attributePaths = {"order", "order.user", "orderItem", "orderItem.course", "paymentTransaction"})
    Page<Refund> findByStatus(RefundStatus status, Pageable pageable);

    List<Refund> findByOrderIdOrderById(Long orderId);

    boolean existsByActiveKey(String activeKey);

    /** A duplicate payment returned to the learner does not count: they kept the course. */
    @Query("""
            SELECT COUNT(r) > 0 FROM Refund r
            WHERE r.order.user.id = :userId
              AND r.orderItem.course.id = :courseId
              AND r.reason <> com.example.skillora_platform.commerce.entity.RefundReason.DUPLICATE_PAYMENT
              AND r.status IN :statuses
            """)
    boolean existsForCourse(
            @Param("userId") Long userId,
            @Param("courseId") Long courseId,
            @Param("statuses") Collection<RefundStatus> statuses);

    @Query("""
            SELECT new com.example.skillora_platform.commerce.repository.OrderItemRepository$CurrencyTotal(
                r.currency, SUM(r.amount))
            FROM Refund r
            WHERE r.orderItem IS NOT NULL AND r.status IN :statuses
            GROUP BY r.currency
            """)
    List<OrderItemRepository.CurrencyTotal> sumItemRefundsByCurrency(
            @Param("statuses") Collection<RefundStatus> statuses);

    /** Surplus captures were never revenue, so only refunds of order items count. */
    @Query("""
            SELECT COALESCE(SUM(r.amount), 0) FROM Refund r
            WHERE r.orderItem IS NOT NULL
              AND r.status = com.example.skillora_platform.commerce.entity.RefundStatus.COMPLETED
            """)
    BigDecimal sumCompletedItemRefunds();
}
