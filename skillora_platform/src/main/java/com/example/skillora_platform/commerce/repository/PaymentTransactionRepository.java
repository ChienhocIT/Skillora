package com.example.skillora_platform.commerce.repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import com.example.skillora_platform.commerce.entity.PaymentGateway;
import com.example.skillora_platform.commerce.entity.PaymentTransaction;
import com.example.skillora_platform.commerce.entity.TxStatus;

public interface PaymentTransactionRepository extends JpaRepository<PaymentTransaction, Long> {

    List<PaymentTransaction> findByOrderIdOrderByCreatedAtDesc(Long orderId);

    Optional<PaymentTransaction> findByGatewayAndGatewayTransactionId(
            PaymentGateway gateway, String gatewayTransactionId);

    Optional<PaymentTransaction> findByGatewayAndGatewayOrderId(
            PaymentGateway gateway, String gatewayOrderId);

    boolean existsByOrderIdAndStatus(Long orderId, TxStatus status);

    /** Waiting payments last checked before {@code checkedBefore}, the longest unchecked first. */
    @Query("""
            SELECT t FROM PaymentTransaction t
            WHERE t.status = com.example.skillora_platform.commerce.entity.TxStatus.PENDING
              AND t.createdAt >= :createdAfter
              AND t.updatedAt < :checkedBefore
            ORDER BY t.updatedAt
            """)
    List<PaymentTransaction> findWaitingForGateway(
            @Param("createdAfter") LocalDateTime createdAfter,
            @Param("checkedBefore") LocalDateTime checkedBefore,
            Pageable pageable);

    /** Only touches a payment that is still waiting, so a callback that just arrived is never overwritten. */
    @Transactional
    @Modifying
    @Query("""
            UPDATE PaymentTransaction t SET t.updatedAt = :now
            WHERE t.id = :id AND t.status = com.example.skillora_platform.commerce.entity.TxStatus.PENDING
            """)
    int markChecked(@Param("id") Long id, @Param("now") LocalDateTime now);

    @Transactional
    @Modifying
    @Query("""
            UPDATE PaymentTransaction t SET t.status = :status, t.message = :message, t.updatedAt = :now
            WHERE t.id = :id AND t.status = com.example.skillora_platform.commerce.entity.TxStatus.PENDING
            """)
    int closeWaiting(@Param("id") Long id, @Param("status") TxStatus status, @Param("message") String message,
            @Param("now") LocalDateTime now);
}
