CREATE TABLE refunds (
    id BIGINT NOT NULL AUTO_INCREMENT,
    order_id BIGINT NOT NULL,
    order_item_id BIGINT NULL COMMENT 'NULL when a whole surplus transaction is refunded',
    payment_transaction_id BIGINT NULL,
    reason VARCHAR(30) NOT NULL COMMENT 'CHANGE_OF_MIND | COURSE_REMOVED | PAID_AFTER_CLOSED | DUPLICATE_PAYMENT',
    status VARCHAR(30) NOT NULL COMMENT 'REQUESTED | APPROVED | REJECTED | COMPLETED',
    amount DECIMAL(15,2) NOT NULL,
    currency VARCHAR(3) NOT NULL,
    customer_note VARCHAR(1000) NULL,
    admin_note VARCHAR(1000) NULL,
    opened_lessons INT NULL,
    total_lessons INT NULL,
    decided_by_id BIGINT NULL,
    decided_at DATETIME(6) NULL,
    gateway_refund_reference VARCHAR(150) NULL,
    completed_at DATETIME(6) NULL,
    active_key VARCHAR(50) NULL COMMENT 'ITEM-id or TX-id; NULL once rejected, so nothing is refunded twice',
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_refunds_active_key UNIQUE (active_key),
    CONSTRAINT chk_refunds_amount CHECK (amount > 0),
    CONSTRAINT fk_refunds_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE RESTRICT,
    CONSTRAINT fk_refunds_order_item FOREIGN KEY (order_item_id) REFERENCES order_items(id) ON DELETE RESTRICT,
    CONSTRAINT fk_refunds_transaction FOREIGN KEY (payment_transaction_id)
        REFERENCES payment_transactions(id) ON DELETE RESTRICT,
    CONSTRAINT fk_refunds_decided_by FOREIGN KEY (decided_by_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_refunds_status (status, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Orders flagged since V8 hold money that must go back: every captured transaction except the one that paid the order.
INSERT INTO refunds (order_id, payment_transaction_id, reason, status, amount, currency, decided_at, active_key,
                     created_at, updated_at)
SELECT o.id, t.id, IF(o.status = 'PAID', 'DUPLICATE_PAYMENT', 'PAID_AFTER_CLOSED'), 'APPROVED', t.amount, t.currency,
       CURRENT_TIMESTAMP(6), CONCAT('TX-', t.id), CURRENT_TIMESTAMP(6), CURRENT_TIMESTAMP(6)
FROM payment_transactions t
JOIN orders o ON o.id = t.order_id
WHERE t.status = 'SUCCESS'
  AND o.payment_review_reason IS NOT NULL
  AND NOT (o.status = 'PAID'
           AND t.gateway <=> o.payment_gateway
           AND t.gateway_transaction_id <=> o.gateway_transaction_id);
