ALTER TABLE instructor_profiles
    MODIFY COLUMN payout_method VARCHAR(100) NULL COMMENT 'Bank or wallet name',
    ADD COLUMN payout_account_holder VARCHAR(150) NULL AFTER payout_account,
    ADD COLUMN payout_account_updated_at DATETIME(6) NULL AFTER payout_account_holder;

CREATE TABLE instructor_payouts (
    id BIGINT NOT NULL AUTO_INCREMENT,
    instructor_id BIGINT NOT NULL,
    period_start DATE NOT NULL COMMENT 'First day of the closed month',
    amount DECIMAL(15,2) NOT NULL,
    currency VARCHAR(3) NOT NULL,
    status VARCHAR(30) NOT NULL COMMENT 'PENDING | APPROVED | PAID',
    payee_bank VARCHAR(100) NULL COMMENT 'Payee columns are copied from the profile on approval',
    payee_account VARCHAR(255) NULL,
    payee_holder VARCHAR(150) NULL,
    approved_by_id BIGINT NULL,
    approved_at DATETIME(6) NULL,
    returned_reason VARCHAR(1000) NULL,
    transfer_reference VARCHAR(150) NULL,
    paid_by_id BIGINT NULL,
    paid_at DATETIME(6) NULL,
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_instructor_payouts_period UNIQUE (instructor_id, period_start, currency),
    CONSTRAINT chk_instructor_payouts_amount CHECK (amount > 0),
    CONSTRAINT fk_instructor_payouts_instructor FOREIGN KEY (instructor_id) REFERENCES users(id) ON DELETE RESTRICT,
    CONSTRAINT fk_instructor_payouts_approved_by FOREIGN KEY (approved_by_id) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_instructor_payouts_paid_by FOREIGN KEY (paid_by_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_instructor_payouts_status (status, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One SALE per paid order item and at most one REFUND that mirrors it. Orders paid before this version are added by
-- the payout job, which knows the configured rates.
CREATE TABLE revenue_entries (
    id BIGINT NOT NULL AUTO_INCREMENT,
    instructor_id BIGINT NOT NULL,
    order_item_id BIGINT NOT NULL,
    type VARCHAR(30) NOT NULL COMMENT 'SALE | REFUND',
    currency VARCHAR(3) NOT NULL,
    gross_amount DECIMAL(15,2) NOT NULL COMMENT 'Negative on a REFUND, like the four shares below',
    platform_fee DECIMAL(15,2) NOT NULL,
    gateway_fee DECIMAL(15,2) NOT NULL,
    tax_amount DECIMAL(15,2) NOT NULL,
    net_amount DECIMAL(15,2) NOT NULL COMMENT 'What the instructor earns',
    platform_fee_percent DECIMAL(5,2) NOT NULL,
    gateway_fee_percent DECIMAL(5,2) NOT NULL,
    tax_percent DECIMAL(5,2) NOT NULL,
    available_at DATETIME(6) NOT NULL COMMENT 'Payable from this moment, when the refund window has ended',
    payout_id BIGINT NULL,
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uq_revenue_entries_item_type UNIQUE (order_item_id, type),
    CONSTRAINT chk_revenue_entries_balance
        CHECK (gross_amount = platform_fee + gateway_fee + tax_amount + net_amount),
    CONSTRAINT fk_revenue_entries_instructor FOREIGN KEY (instructor_id) REFERENCES users(id) ON DELETE RESTRICT,
    CONSTRAINT fk_revenue_entries_order_item FOREIGN KEY (order_item_id) REFERENCES order_items(id) ON DELETE RESTRICT,
    CONSTRAINT fk_revenue_entries_payout FOREIGN KEY (payout_id) REFERENCES instructor_payouts(id) ON DELETE RESTRICT,
    INDEX idx_revenue_entries_unpaid (payout_id, available_at),
    INDEX idx_revenue_entries_instructor (instructor_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
