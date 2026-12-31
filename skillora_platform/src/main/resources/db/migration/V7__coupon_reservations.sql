ALTER TABLE coupons ADD COLUMN max_uses_per_user INT NULL;

-- used_count now includes uses held by PENDING orders. Orders placed before this change were not counted
-- at checkout, so count them once here; paying no longer adds a use and cancelling gives one back.
UPDATE coupons c
SET c.used_count = c.used_count + (
        SELECT COUNT(*) FROM orders o WHERE o.coupon_id = c.id AND o.status = 'PENDING'),
    c.updated_at = c.updated_at;
