package com.example.skillora_platform.commerce.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import com.example.skillora_platform.commerce.dto.CheckoutRequest;
import com.example.skillora_platform.commerce.dto.OrderItemResponse;
import com.example.skillora_platform.commerce.dto.OrderResponse;
import com.example.skillora_platform.commerce.dto.RefundEligibilityResponse;
import com.example.skillora_platform.commerce.entity.Cart;
import com.example.skillora_platform.commerce.entity.CartItem;
import com.example.skillora_platform.commerce.entity.Coupon;
import com.example.skillora_platform.commerce.entity.Order;
import com.example.skillora_platform.commerce.entity.OrderItem;
import com.example.skillora_platform.commerce.entity.OrderStatus;
import com.example.skillora_platform.commerce.entity.PaymentGateway;
import com.example.skillora_platform.commerce.entity.PaymentReviewReason;
import com.example.skillora_platform.commerce.entity.PaymentTransaction;
import com.example.skillora_platform.commerce.entity.RefundReason;
import com.example.skillora_platform.commerce.repository.CartItemRepository;
import com.example.skillora_platform.commerce.repository.OrderRepository;
import com.example.skillora_platform.commerce.repository.PaymentTransactionRepository;
import com.example.skillora_platform.common.Constants;
import com.example.skillora_platform.common.PageResponse;
import com.example.skillora_platform.course.entity.Course;
import com.example.skillora_platform.course.entity.CourseStatus;
import com.example.skillora_platform.course.service.CoursePermissionService;
import com.example.skillora_platform.enrollment.entity.EnrollmentStatus;
import com.example.skillora_platform.enrollment.repository.EnrollmentRepository;
import com.example.skillora_platform.enrollment.service.EnrollmentAccessService;
import com.example.skillora_platform.exception.BusinessException;
import com.example.skillora_platform.exception.ResourceNotFoundException;
import com.example.skillora_platform.notification.event.OrderCancelledEvent;
import com.example.skillora_platform.notification.event.OrderCreatedEvent;
import com.example.skillora_platform.notification.event.OrderPaidEvent;
import com.example.skillora_platform.notification.event.PaymentFailedEvent;
import com.example.skillora_platform.notification.event.PaymentPaidEvent;
import com.example.skillora_platform.payout.service.RevenueLedger;
import com.example.skillora_platform.user.entity.User;
import com.example.skillora_platform.user.service.InstructorAccessService;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Service
@RequiredArgsConstructor
@Slf4j
public class OrderService {

    private static final int MONEY_SCALE = 2;

    private final OrderRepository orderRepository;
    private final EntityManager entityManager;
    private final CartItemRepository cartItemRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final CoursePermissionService permissionService;
    private final CartService cartService;
    private final CouponService couponService;
    private final ApplicationEventPublisher eventPublisher;
    private final InstructorAccessService instructorAccessService;
    private final EnrollmentAccessService enrollmentAccessService;
    private final PaymentTransactionRepository paymentTransactionRepository;
    private final RefundLedger refundLedger;
    private final RefundPolicyService refundPolicyService;
    private final RevenueLedger revenueLedger;

    /** READ_COMMITTED so the per-user coupon count is current once the coupon row lock is acquired. */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public OrderResponse checkout(CheckoutRequest request, String actorEmail) {
        User actor = permissionService.requireActor(actorEmail);
        Cart cart = cartService.findCartWithItems(actor);
        List<CartItem> cartItems = cartService.sortedItems(cart);
        if (cart == null || cartItems.isEmpty()) {
            throw new BusinessException("Cart is empty", HttpStatus.BAD_REQUEST);
        }

        validateCart(actor, cart);
        BigDecimal subtotal = scale(cartService.subtotal(cart));
        String currency = cartService.currencyOrDefault(cart);
        LocalDateTime now = LocalDateTime.now();
        AppliedCoupon appliedCoupon = couponService.reserveCoupon(
                request.getCouponCode(), subtotal, currency, actor, now);
        boolean freeCheckout = appliedCoupon.totalAmount().compareTo(BigDecimal.ZERO) == 0;

        Order order = Order.builder()
                .user(actor)
                .coupon(appliedCoupon.coupon())
                .subtotalAmount(subtotal)
                .discountAmount(appliedCoupon.discountAmount())
                .totalAmount(appliedCoupon.totalAmount())
                .currency(currency)
                .status(freeCheckout ? OrderStatus.PAID : OrderStatus.PENDING)
                .paymentGateway(freeCheckout ? PaymentGateway.FREE : null)
                .paidAt(freeCheckout ? now : null)
                .build();
        attachOrderItems(order, cartItems, appliedCoupon.discountAmount(), subtotal);

        Order saved = orderRepository.saveAndFlush(order);
        if (freeCheckout) {
            createEnrollments(saved, null);
        }
        cartItemRepository.deleteByCartId(cart.getId());
        eventPublisher.publishEvent(new OrderCreatedEvent(saved.getId()));
        if (freeCheckout) {
            eventPublisher.publishEvent(new OrderPaidEvent(saved.getId()));
        }

        log.info("User {} checked out order {} with status {}", actor.getId(), saved.getId(), saved.getStatus());
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<OrderResponse> myOrders(String actorEmail, int page, int size) {
        User actor = permissionService.requireActor(actorEmail);
        int safeSize = Math.min(Math.max(size, 1), Constants.MAX_PAGE_SIZE);
        Pageable pageable = PageRequest.of(Math.max(page, 0), safeSize);
        Page<OrderResponse> orders = orderRepository
                .findDistinctByUserIdOrderByCreatedAtDesc(actor.getId(), pageable)
                .map(this::toResponse);
        return PageResponse.from(orders);
    }

    @Transactional(readOnly = true)
    public OrderResponse getOrderById(Long orderId, String actorEmail) {
        User actor = permissionService.requireActor(actorEmail);
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));
        if (!order.getUser().getId().equals(actor.getId())) {
            throw new BusinessException("You do not own this order", HttpStatus.FORBIDDEN);
        }
        return toDetailedResponse(order);
    }

    @Transactional(readOnly = true)
    public OrderResponse getOrderForAdmin(Long orderId) {
        return toDetailedResponse(orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId)));
    }

    private OrderResponse toDetailedResponse(Order order) {
        OrderResponse response = toResponse(order);
        response.setRefunds(refundLedger.forOrder(order.getId()));
        if (order.getStatus().wasPaid()) {
            LocalDateTime now = LocalDateTime.now();
            for (int i = 0; i < order.getItems().size(); i++) {
                response.getItems().get(i).setRefundEligibility(
                        toEligibility(refundPolicyService.assess(order, order.getItems().get(i), now)));
            }
        }
        return response;
    }

    private RefundEligibilityResponse toEligibility(RefundPolicyService.Assessment assessment) {
        return RefundEligibilityResponse.builder()
                .eligible(assessment.eligible())
                .message(assessment.blocker())
                .deadline(assessment.reason() == RefundReason.CHANGE_OF_MIND ? assessment.deadline() : null)
                .openedLessons(assessment.opened().opened())
                .allowedLessons(assessment.allowedLessons())
                .build();
    }

    @Transactional
    public OrderResponse cancelOrder(Long orderId, String actorEmail) {
        User actor = permissionService.requireActor(actorEmail);
        Order order = lockOrder(orderId);
        if (!order.getUser().getId().equals(actor.getId())) {
            throw new BusinessException("You do not own this order", HttpStatus.FORBIDDEN);
        }
        if (order.getStatus() != OrderStatus.PENDING) {
            throw new BusinessException("Only PENDING orders can be cancelled", HttpStatus.CONFLICT);
        }
        closeUnpaidOrder(order, order.getFailureReason());
        log.info("User {} cancelled order {}", actor.getId(), order.getId());
        return toResponse(order);
    }

    /** Returns false when the order was paid or closed before this call obtained the lock. */
    @Transactional
    public boolean expirePendingOrder(Long orderId) {
        Order order = lockOrder(orderId);
        if (order.getStatus() != OrderStatus.PENDING) {
            return false;
        }
        closeUnpaidOrder(order, "Order expired without payment");
        return true;
    }

    /**
     * Single exit for orders that leave PENDING without being paid. The caller must hold the order lock
     * and have checked that the order is still PENDING.
     */
    private void closeUnpaidOrder(Order order, String reason) {
        order.setStatus(OrderStatus.CANCELLED);
        order.setFailureReason(reason);
        couponService.releaseReservation(order.getCoupon());
        orderRepository.save(order);
        eventPublisher.publishEvent(new OrderCancelledEvent(order.getId()));
    }

    /**
     * Applies a newly captured gateway transaction. Must be called once per transaction. Money that the order
     * cannot accept is recorded as owed to the customer, so the captured transaction is never rolled back.
     */
    @Transactional
    public void settleFromGateway(
            Long orderId,
            PaymentGateway gateway,
            String gatewayTransactionId,
            Long paymentTransactionId
    ) {
        Order order = lockOrder(orderId);
        if (order.getStatus() != OrderStatus.PENDING) {
            oweSurplusPayment(order, paymentTransactionId);
            return;
        }

        LocalDateTime now = LocalDateTime.now();
        order.setStatus(OrderStatus.PAID);
        order.setPaymentGateway(gateway);
        order.setGatewayTransactionId(gatewayTransactionId);
        order.setPaidAt(now);
        order.setFailureReason(null);
        createEnrollments(order, paymentTransactionRepository.getReferenceById(paymentTransactionId));
        orderRepository.save(order);
        eventPublisher.publishEvent(new OrderPaidEvent(order.getId()));
        eventPublisher.publishEvent(new PaymentPaidEvent(order.getId(), paymentTransactionId));

        log.info("Order {} marked as paid by {}", order.getId(), gateway);
    }

    private void oweSurplusPayment(Order order, Long paymentTransactionId) {
        boolean duplicate = order.getStatus().wasPaid();
        log.warn("Payment transaction {} captured money for order {} in status {}, refund owed",
                paymentTransactionId, order.getId(), order.getStatus());
        if (order.getPaymentReviewReason() == null) {
            order.setPaymentReviewReason(duplicate
                    ? PaymentReviewReason.DUPLICATE_PAYMENT : PaymentReviewReason.PAID_AFTER_CLOSED);
            order.setPaymentReviewAt(LocalDateTime.now());
            orderRepository.save(order);
        }
        PaymentTransaction transaction = paymentTransactionRepository.findById(paymentTransactionId).orElseThrow();
        refundLedger.oweSurplus(order, transaction,
                duplicate ? RefundReason.DUPLICATE_PAYMENT : RefundReason.PAID_AFTER_CLOSED);
    }

    @Transactional
    public void markFailedFromGateway(Long orderId, Long paymentTransactionId, String reason) {
        Order order = lockOrder(orderId);
        if (order.getStatus() != OrderStatus.PENDING) {
            return;
        }
        order.setFailureReason(reason);
        orderRepository.save(order);
        eventPublisher.publishEvent(new PaymentFailedEvent(order.getId(), paymentTransactionId, reason));

        log.info("Payment attempt failed for order {}, keeping order pending: {}", order.getId(), reason);
    }

    @Transactional
    public Order lockOrder(Long orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));
        // Refresh under the lock: a callback may already hold an older managed Order instance.
        entityManager.refresh(order, LockModeType.PESSIMISTIC_WRITE);
        return order;
    }

    private void validateCart(User actor, Cart cart) {
        cartService.requireSingleCurrency(cart);
        for (CartItem item : cartService.sortedItems(cart)) {
            Course course = item.getCourse();
            if (course.getDeletedAt() != null || course.getStatus() != CourseStatus.PUBLISHED
                    || !instructorAccessService.canSell(course.getInstructor())) {
                throw new BusinessException("Course is no longer available: " + course.getTitle(),
                        HttpStatus.BAD_REQUEST);
            }
            if (enrollmentRepository.existsByUserIdAndCourseIdAndStatusNot(
                    actor.getId(), course.getId(), EnrollmentStatus.REFUNDED)) {
                throw new BusinessException("Already enrolled in course: " + course.getTitle(), HttpStatus.CONFLICT);
            }
        }
    }

    private void attachOrderItems(
            Order order,
            List<CartItem> cartItems,
            BigDecimal totalDiscount,
            BigDecimal subtotal
    ) {
        BigDecimal allocatedDiscount = BigDecimal.ZERO;
        List<CartItem> items = new ArrayList<>(cartItems);
        for (int i = 0; i < items.size(); i++) {
            Course course = items.get(i).getCourse();
            BigDecimal price = scale(cartService.effectivePrice(course));
            BigDecimal itemDiscount = i == items.size() - 1
                    ? totalDiscount.subtract(allocatedDiscount)
                    : proportionalDiscount(price, subtotal, totalDiscount, order.getCurrency());
            itemDiscount = scale(itemDiscount.min(price).max(BigDecimal.ZERO));
            allocatedDiscount = allocatedDiscount.add(itemDiscount);

            OrderItem orderItem = OrderItem.builder()
                    .order(order)
                    .course(course)
                    .price(price)
                    .discountAmount(itemDiscount)
                    .finalPrice(scale(price.subtract(itemDiscount).max(BigDecimal.ZERO)))
                    .courseTitleSnapshot(course.getTitle())
                    .build();
            order.getItems().add(orderItem);
        }
    }

    /** VND has no smaller unit, and a refund returns exactly one item's price, so each share stays a whole amount. */
    private BigDecimal proportionalDiscount(
            BigDecimal price, BigDecimal subtotal, BigDecimal totalDiscount, String currency) {
        if (subtotal.compareTo(BigDecimal.ZERO) <= 0 || totalDiscount.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO;
        }
        return price.multiply(totalDiscount).divide(
                subtotal, "VND".equalsIgnoreCase(currency) ? 0 : MONEY_SCALE, RoundingMode.HALF_UP);
    }

    /** {@code transaction} is null for free orders. */
    private void createEnrollments(Order order, PaymentTransaction transaction) {
        for (OrderItem item : order.getItems()) {
            revenueLedger.recordSale(item);
            boolean granted = enrollmentAccessService
                    .grant(order.getUser(), item.getCourse(), item.getId(), item.getFinalPrice())
                    .isPresent();
            if (!granted) {
                log.warn("Order {} paid for course {}, which user {} already owns, refund owed",
                        order.getId(), item.getCourse().getId(), order.getUser().getId());
                refundLedger.oweDuplicateItem(item, transaction);
            }
        }
    }

    private OrderResponse toResponse(Order order) {
        Coupon coupon = order.getCoupon();
        List<OrderItemResponse> items = order.getItems().stream()
                .map(this::toItemResponse)
                .toList();
        return OrderResponse.builder()
                .id(order.getId())
                .status(order.getStatus())
                .subtotalAmount(order.getSubtotalAmount())
                .discountAmount(order.getDiscountAmount())
                .totalAmount(order.getTotalAmount())
                .currency(order.getCurrency())
                .paymentGateway(order.getPaymentGateway())
                .gatewayTransactionId(order.getGatewayTransactionId())
                .paidAt(order.getPaidAt())
                .failureReason(order.getFailureReason())
                .couponId(coupon == null ? null : coupon.getId())
                .couponCode(coupon == null ? null : coupon.getCode())
                .items(items)
                .createdAt(order.getCreatedAt())
                .updatedAt(order.getUpdatedAt())
                .build();
    }

    private OrderItemResponse toItemResponse(OrderItem item) {
        return OrderItemResponse.builder()
                .id(item.getId())
                .courseId(item.getCourse().getId())
                .courseTitleSnapshot(item.getCourseTitleSnapshot())
                .price(item.getPrice())
                .discountAmount(item.getDiscountAmount())
                .finalPrice(item.getFinalPrice())
                .createdAt(item.getCreatedAt())
                .build();
    }

    private BigDecimal scale(BigDecimal value) {
        return value.setScale(MONEY_SCALE, RoundingMode.HALF_UP);
    }
}
