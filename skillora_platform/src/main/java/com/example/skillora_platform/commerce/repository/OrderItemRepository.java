package com.example.skillora_platform.commerce.repository;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.example.skillora_platform.commerce.entity.OrderItem;
import com.example.skillora_platform.commerce.entity.OrderStatus;

public interface OrderItemRepository extends JpaRepository<OrderItem, Long> {

    record CurrencyTotal(String currency, BigDecimal amount) {
    }

    @Query("""
            SELECT new com.example.skillora_platform.commerce.repository.OrderItemRepository$CurrencyTotal(
                i.order.currency, SUM(i.finalPrice))
            FROM CommerceOrderItem i
            WHERE i.order.status IN :statuses
            GROUP BY i.order.currency
            """)
    List<CurrencyTotal> sumFinalPriceByCurrency(@Param("statuses") Collection<OrderStatus> statuses);
}
