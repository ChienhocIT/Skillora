package com.example.skillora_platform.commerce.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.Set;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.example.skillora_platform.commerce.dto.CouponValidateRequest;
import com.example.skillora_platform.commerce.dto.CouponValidationResponse;
import com.example.skillora_platform.commerce.entity.Cart;
import com.example.skillora_platform.commerce.entity.Coupon;
import com.example.skillora_platform.commerce.entity.DiscountType;
import com.example.skillora_platform.commerce.entity.OrderStatus;
import com.example.skillora_platform.commerce.repository.CouponRepository;
import com.example.skillora_platform.commerce.repository.OrderRepository;
import com.example.skillora_platform.course.service.CoursePermissionService;
import com.example.skillora_platform.exception.BusinessException;
import com.example.skillora_platform.exception.ResourceNotFoundException;
import com.example.skillora_platform.user.entity.User;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class CouponService {

    private static final int MONEY_SCALE = 2;
    private static final BigDecimal ONE_HUNDRED = BigDecimal.valueOf(100);

    /** Orders in these states hold one use of their coupon. Refunds do not give the use back. */
    private static final Set<OrderStatus> COUPON_HOLDING_STATUSES = Set.of(
            OrderStatus.PENDING, OrderStatus.PAID, OrderStatus.REFUNDED, OrderStatus.PARTIALLY_REFUNDED);

    private final CouponRepository couponRepository;
    private final OrderRepository orderRepository;
    private final EntityManager entityManager;
    private final CoursePermissionService permissionService;
    private final CartService cartService;

    @Transactional(readOnly = true)
    public CouponValidationResponse validate(CouponValidateRequest request, String actorEmail) {
        User actor = permissionService.requireActor(actorEmail);
        Cart cart = cartService.findCartWithItems(actor);
        if (cart == null || cartService.sortedItems(cart).isEmpty()) {
            throw new BusinessException("Cart is empty", HttpStatus.BAD_REQUEST);
        }
        cartService.requireSingleCurrency(cart);

        BigDecimal subtotal = cartService.subtotal(cart);
        String currency = cartService.currencyOrDefault(cart);
        AppliedCoupon appliedCoupon = previewCoupon(
                request.getCode(), subtotal, currency, actor, LocalDateTime.now());
        Coupon coupon = appliedCoupon.coupon();

        return CouponValidationResponse.builder()
                .code(coupon.getCode())
                .name(coupon.getName())
                .discountType(coupon.getDiscountType())
                .discountValue(coupon.getDiscountValue())
                .subtotalAmount(subtotal)
                .discountAmount(appliedCoupon.discountAmount())
                .totalAmount(appliedCoupon.totalAmount())
                .currency(currency)
                .build();
    }

    private AppliedCoupon previewCoupon(
            String rawCode, BigDecimal subtotal, String currency, User actor, LocalDateTime now) {
        return applyCoupon(findCoupon(rawCode, subtotal), subtotal, currency, actor, now);
    }

    /**
     * Validates the coupon and takes one use for the order being created in the current transaction.
     * The row lock is held until commit, so concurrent checkouts see each other's reservations. The caller
     * must run at READ_COMMITTED: under MySQL's default REPEATABLE_READ the per-user count would come from
     * a snapshot taken before the lock was acquired.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public AppliedCoupon reserveCoupon(
            String rawCode, BigDecimal subtotal, String currency, User actor, LocalDateTime now) {
        if (rawCode == null || rawCode.isBlank()) {
            return new AppliedCoupon(null, BigDecimal.ZERO, scale(subtotal));
        }
        Coupon coupon = lockCoupon(findCoupon(rawCode, subtotal).getId());
        AppliedCoupon appliedCoupon = applyCoupon(coupon, subtotal, currency, actor, now);
        coupon.setUsedCount(coupon.getUsedCount() + 1);
        return appliedCoupon;
    }

    /**
     * Gives back the use held by an unpaid order. Call exactly once, in the transaction that moves the order
     * out of PENDING and after locking that order (lock order: order, then coupon).
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public void releaseReservation(Coupon reservedCoupon) {
        if (reservedCoupon == null) {
            return;
        }
        Coupon coupon = lockCoupon(reservedCoupon.getId());
        coupon.setUsedCount(Math.max(0, coupon.getUsedCount() - 1));
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public Coupon lockCoupon(Long couponId) {
        Coupon coupon = couponRepository.findById(couponId)
                .orElseThrow(() -> new ResourceNotFoundException("Coupon not found with id: " + couponId));
        // Refresh under the lock: the managed instance may predate another transaction's reservation.
        entityManager.refresh(coupon, LockModeType.PESSIMISTIC_WRITE);
        return coupon;
    }

    private Coupon findCoupon(String rawCode, BigDecimal subtotal) {
        if (subtotal.compareTo(BigDecimal.ZERO) <= 0) {
            throw new BusinessException("Coupon cannot be applied to a zero amount cart", HttpStatus.BAD_REQUEST);
        }

        String code = rawCode.trim().toUpperCase();
        return couponRepository.findByCodeIgnoreCase(code)
                .orElseThrow(() -> new ResourceNotFoundException("Coupon not found: " + code));
    }

    private AppliedCoupon applyCoupon(
            Coupon coupon, BigDecimal subtotal, String currency, User actor, LocalDateTime now) {
        validateCoupon(coupon, subtotal, actor, now);

        BigDecimal discountAmount = calculateDiscount(coupon, subtotal, currency);
        BigDecimal totalAmount = subtotal.subtract(discountAmount).max(BigDecimal.ZERO);
        return new AppliedCoupon(coupon, scale(discountAmount), scale(totalAmount));
    }

    private void validateCoupon(Coupon coupon, BigDecimal subtotal, User actor, LocalDateTime now) {
        if (!coupon.isActive()) {
            throw new BusinessException("Coupon is inactive", HttpStatus.BAD_REQUEST);
        }
        if (coupon.getStartsAt() != null && coupon.getStartsAt().isAfter(now)) {
            throw new BusinessException("Coupon is not active yet", HttpStatus.BAD_REQUEST);
        }
        if (coupon.getExpiresAt() != null && coupon.getExpiresAt().isBefore(now)) {
            throw new BusinessException("Coupon has expired", HttpStatus.BAD_REQUEST);
        }
        if (coupon.getMaxUses() != null && coupon.getUsedCount() >= coupon.getMaxUses()) {
            throw new BusinessException("Coupon usage limit reached", HttpStatus.BAD_REQUEST);
        }
        if (coupon.getMinOrderAmount() != null && subtotal.compareTo(coupon.getMinOrderAmount()) < 0) {
            throw new BusinessException("Order amount does not meet coupon minimum", HttpStatus.BAD_REQUEST);
        }
        if (coupon.getMaxUsesPerUser() != null && orderRepository.countByUserIdAndCouponIdAndStatusIn(
                actor.getId(), coupon.getId(), COUPON_HOLDING_STATUSES) >= coupon.getMaxUsesPerUser()) {
            throw new BusinessException("You have reached the usage limit for this coupon", HttpStatus.BAD_REQUEST);
        }
    }

    /** VND has no smaller unit, and the payment gateways reject an amount that is not a whole number. */
    private BigDecimal calculateDiscount(Coupon coupon, BigDecimal subtotal, String currency) {
        int scale = "VND".equalsIgnoreCase(currency) ? 0 : MONEY_SCALE;
        BigDecimal discount = coupon.getDiscountType() == DiscountType.PERCENT
                ? subtotal.multiply(coupon.getDiscountValue()).divide(ONE_HUNDRED, scale, RoundingMode.HALF_UP)
                : coupon.getDiscountValue().setScale(scale, RoundingMode.HALF_UP);
        return scale(discount.min(subtotal).max(BigDecimal.ZERO));
    }

    private BigDecimal scale(BigDecimal value) {
        return value.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
    }
}
