-- Money captured for an order that cannot accept it (closed, or already paid) must be handled by staff.
ALTER TABLE orders
    ADD COLUMN payment_review_reason VARCHAR(50) NULL COMMENT 'PAID_AFTER_CLOSED | DUPLICATE_PAYMENT',
    ADD COLUMN payment_review_at TIMESTAMP NULL,
    ADD INDEX idx_orders_payment_review (payment_review_reason, payment_review_at);
