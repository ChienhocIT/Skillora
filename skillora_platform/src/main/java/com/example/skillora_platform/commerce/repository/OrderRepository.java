package com.example.skillora_platform.commerce.repository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.example.skillora_platform.commerce.entity.Order;
import com.example.skillora_platform.commerce.entity.OrderStatus;

public interface OrderRepository extends JpaRepository<Order, Long> {

    @EntityGraph(attributePaths = {"coupon", "items", "items.course"})
    Page<Order> findDistinctByUserIdOrderByCreatedAtDesc(Long userId, Pageable pageable);

    @EntityGraph(attributePaths = {"user", "coupon", "items", "items.course"})
    @Query("SELECT o FROM CommerceOrder o WHERE o.id = :id")
    Optional<Order> findDetailedById(@Param("id") Long id);

    /**
     * A recent payment attempt keeps the order open, because the customer may still be at the gateway. An older one
     * keeps it open while the gateway has not said whether money was taken, up to {@code undecidedSince}.
     */
    @Query("""
            SELECT o.id FROM CommerceOrder o
            WHERE o.status = com.example.skillora_platform.commerce.entity.OrderStatus.PENDING
              AND o.createdAt < :cutoff
              AND NOT EXISTS (
                  SELECT 1 FROM PaymentTransaction t WHERE t.order = o
                    AND (t.createdAt >= :cutoff
                      OR (t.status = com.example.skillora_platform.commerce.entity.TxStatus.PENDING
                        AND t.createdAt >= :undecidedSince)))
            ORDER BY o.createdAt
            """)
    List<Long> findExpirablePendingOrderIds(
            @Param("cutoff") LocalDateTime cutoff,
            @Param("undecidedSince") LocalDateTime undecidedSince,
            Pageable pageable);

    long countByStatus(OrderStatus status);

    long countByStatusIn(Collection<OrderStatus> statuses);

    long countByUserIdAndCouponIdAndStatusIn(Long userId, Long couponId, Collection<OrderStatus> statuses);

    @Query("SELECT COALESCE(SUM(o.totalAmount), 0) FROM CommerceOrder o WHERE o.status IN :statuses")
    BigDecimal sumTotalAmountByStatusIn(@Param("statuses") Collection<OrderStatus> statuses);
}
