package com.example.skillora_platform.commerce.service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import com.example.skillora_platform.admin.dto.AdminRefundResponse;
import com.example.skillora_platform.admin.service.AuditLogService;
import com.example.skillora_platform.commerce.dto.RefundResponse;
import com.example.skillora_platform.commerce.entity.Order;
import com.example.skillora_platform.commerce.entity.OrderItem;
import com.example.skillora_platform.commerce.entity.OrderStatus;
import com.example.skillora_platform.commerce.entity.PaymentTransaction;
import com.example.skillora_platform.commerce.entity.Refund;
import com.example.skillora_platform.commerce.entity.RefundReason;
import com.example.skillora_platform.commerce.entity.RefundStatus;
import com.example.skillora_platform.commerce.repository.OrderItemRepository;
import com.example.skillora_platform.commerce.repository.PaymentTransactionRepository;
import com.example.skillora_platform.commerce.repository.RefundRepository;
import com.example.skillora_platform.common.Constants;
import com.example.skillora_platform.common.PageResponse;
import com.example.skillora_platform.course.service.CoursePermissionService;
import com.example.skillora_platform.enrollment.service.EnrollmentAccessService;
import com.example.skillora_platform.exception.BusinessException;
import com.example.skillora_platform.exception.ResourceNotFoundException;
import com.example.skillora_platform.notification.event.RefundUpdatedEvent;
import com.example.skillora_platform.payout.service.RevenueLedger;
import com.example.skillora_platform.user.entity.User;

import lombok.RequiredArgsConstructor;

/**
 * Refund requests and decisions. Every write locks the order first and runs READ_COMMITTED, so checks made after
 * the lock see what the previous holder committed. Money is sent by an admin at the gateway, never from here.
 */
@Service
@RequiredArgsConstructor
public class RefundService {

    private final RefundRepository refundRepository;
    private final OrderItemRepository orderItemRepository;
    private final PaymentTransactionRepository paymentTransactionRepository;
    private final OrderService orderService;
    private final RefundLedger refundLedger;
    private final RefundPolicyService refundPolicyService;
    private final EnrollmentAccessService enrollmentAccessService;
    private final RevenueLedger revenueLedger;
    private final CoursePermissionService permissionService;
    private final AuditLogService auditLogService;
    private final ApplicationEventPublisher eventPublisher;
    private final EntityManager entityManager;
    private final ObjectMapper objectMapper;

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public RefundResponse request(Long orderId, Long orderItemId, String note, String actorEmail) {
        User actor = permissionService.requireActor(actorEmail);
        Order order = orderService.lockOrder(orderId);
        if (!order.getUser().getId().equals(actor.getId())) {
            throw new BusinessException("You do not own this order", HttpStatus.FORBIDDEN);
        }
        OrderItem item = findItem(order, orderItemId);
        RefundPolicyService.Assessment assessment = refundPolicyService.assess(order, item, LocalDateTime.now());
        if (!assessment.eligible()) {
            throw new BusinessException(assessment.blocker(), HttpStatus.CONFLICT);
        }
        return refundLedger.toResponse(refundLedger.open(refundLedger
                .forItem(item, settlingTransaction(order), assessment.reason(), RefundStatus.REQUESTED)
                .customerNote(note.trim())
                .openedLessons(assessment.opened().opened())
                .totalLessons(assessment.opened().total())
                .build()));
    }

    @Transactional(readOnly = true)
    public PageResponse<AdminRefundResponse> list(RefundStatus status, int page, int size) {
        int safeSize = Math.min(Math.max(size, 1), Constants.MAX_PAGE_SIZE);
        boolean open = status == RefundStatus.REQUESTED || status == RefundStatus.APPROVED;
        // Open work is a queue, so the longest wait comes first; history shows the latest first.
        Sort sort = Sort.by(open ? Sort.Direction.ASC : Sort.Direction.DESC, "id");
        return PageResponse.from(refundRepository
                .findByStatus(status, PageRequest.of(Math.max(page, 0), safeSize, sort))
                .map(this::toAdminResponse));
    }

    /** Refunds a course that was taken down or is faulty, whatever the time and progress. */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public AdminRefundResponse createForFaultyCourse(
            Long orderItemId, String note, String adminEmail, String ipAddress) {
        User admin = permissionService.requireActor(adminEmail);
        Long orderId = orderItemRepository.findById(orderItemId)
                .orElseThrow(() -> new ResourceNotFoundException("Order item not found with id: " + orderItemId))
                .getOrder().getId();
        Order order = orderService.lockOrder(orderId);
        OrderItem item = findItem(order, orderItemId);
        if (!refundPolicyService.canRefund(order, item)) {
            throw new BusinessException("There is nothing to refund for this course", HttpStatus.CONFLICT);
        }
        if (refundRepository.existsByActiveKey(Refund.keyFor(item))) {
            throw new BusinessException("A refund for this course already exists", HttpStatus.CONFLICT);
        }
        Refund refund = refundLedger.open(refundLedger
                .forItem(item, settlingTransaction(order), RefundReason.COURSE_REMOVED, RefundStatus.APPROVED)
                .adminNote(note.trim())
                .decidedBy(admin)
                .decidedAt(LocalDateTime.now())
                .build());
        enrollmentAccessService.revokeForRefund(order.getUser().getId(), item);
        revenueLedger.recordRefund(item);
        audit(refund, "CREATE_REFUND", null, adminEmail, ipAddress);
        return toAdminResponse(refund);
    }

    /** Learning access ends here, not when the money is sent, so the course cannot be finished in between. */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public AdminRefundResponse approve(Long refundId, String adminEmail, String ipAddress) {
        Refund refund = lockRefund(refundId, RefundStatus.REQUESTED);
        refund.setStatus(RefundStatus.APPROVED);
        recordDecision(refund, adminEmail);
        enrollmentAccessService.revokeForRefund(refund.getOrder().getUser().getId(), refund.getOrderItem());
        revenueLedger.recordRefund(refund.getOrderItem());
        return finish(refund, "APPROVE_REFUND", RefundStatus.REQUESTED, adminEmail, ipAddress);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public AdminRefundResponse reject(Long refundId, String note, String adminEmail, String ipAddress) {
        Refund refund = lockRefund(refundId, RefundStatus.REQUESTED);
        refund.setStatus(RefundStatus.REJECTED);
        refund.setAdminNote(note.trim());
        refund.setActiveKey(null);
        recordDecision(refund, adminEmail);
        return finish(refund, "REJECT_REFUND", RefundStatus.REQUESTED, adminEmail, ipAddress);
    }

    /** Records that an admin sent the money back through the gateway. */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public AdminRefundResponse complete(Long refundId, String reference, String adminEmail, String ipAddress) {
        Refund refund = lockRefund(refundId, RefundStatus.APPROVED);
        refund.setStatus(RefundStatus.COMPLETED);
        refund.setGatewayRefundReference(reference.trim());
        refund.setCompletedAt(LocalDateTime.now());
        refundRepository.saveAndFlush(refund);
        if (refund.getOrderItem() != null) {
            updateOrderStatus(refund.getOrder());
        }
        return finish(refund, "COMPLETE_REFUND", RefundStatus.APPROVED, adminEmail, ipAddress);
    }

    private void updateOrderStatus(Order order) {
        List<Long> refundedItemIds = refundRepository.findByOrderIdOrderById(order.getId()).stream()
                .filter(refund -> refund.getStatus() == RefundStatus.COMPLETED && refund.getOrderItem() != null)
                .map(refund -> refund.getOrderItem().getId())
                .toList();
        boolean everythingRefunded = order.getItems().stream()
                .filter(item -> item.getFinalPrice().compareTo(BigDecimal.ZERO) > 0)
                .allMatch(item -> refundedItemIds.contains(item.getId()));
        order.setStatus(everythingRefunded ? OrderStatus.REFUNDED : OrderStatus.PARTIALLY_REFUNDED);
    }

    private Refund lockRefund(Long refundId, RefundStatus expected) {
        Refund refund = refundRepository.findById(refundId)
                .orElseThrow(() -> new ResourceNotFoundException("Refund not found with id: " + refundId));
        orderService.lockOrder(refund.getOrder().getId());
        entityManager.refresh(refund, LockModeType.PESSIMISTIC_WRITE);
        if (refund.getStatus() != expected) {
            throw new BusinessException("This refund must be " + expected + ", current: " + refund.getStatus(),
                    HttpStatus.CONFLICT);
        }
        return refund;
    }

    private void recordDecision(Refund refund, String adminEmail) {
        refund.setDecidedBy(permissionService.requireActor(adminEmail));
        refund.setDecidedAt(LocalDateTime.now());
    }

    private AdminRefundResponse finish(
            Refund refund, String action, RefundStatus previous, String adminEmail, String ipAddress) {
        audit(refund, action, previous, adminEmail, ipAddress);
        eventPublisher.publishEvent(new RefundUpdatedEvent(refund.getId()));
        return toAdminResponse(refund);
    }

    private void audit(Refund refund, String action, RefundStatus previous, String adminEmail, String ipAddress) {
        Map<String, Object> values = new LinkedHashMap<>();
        values.put("status", refund.getStatus());
        values.put("orderId", refund.getOrder().getId());
        values.put("amount", refund.getAmount());
        values.put("note", refund.getAdminNote());
        values.put("reference", refund.getGatewayRefundReference());
        values.values().removeIf(Objects::isNull);
        auditLogService.log(adminEmail, "REFUND", refund.getId(), action,
                previous == null ? null : toJson(Map.of("status", previous)), toJson(values), ipAddress, null);
    }

    private String toJson(Map<String, ?> values) {
        try {
            return objectMapper.writeValueAsString(values);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Refund audit values must be serializable", ex);
        }
    }

    private OrderItem findItem(Order order, Long orderItemId) {
        return order.getItems().stream()
                .filter(item -> item.getId().equals(orderItemId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Order item not found with id: " + orderItemId));
    }

    private PaymentTransaction settlingTransaction(Order order) {
        if (order.getGatewayTransactionId() == null) {
            return null;
        }
        return paymentTransactionRepository
                .findByGatewayAndGatewayTransactionId(order.getPaymentGateway(), order.getGatewayTransactionId())
                .orElse(null);
    }

    private AdminRefundResponse toAdminResponse(Refund refund) {
        Order order = refund.getOrder();
        PaymentTransaction transaction = refund.getPaymentTransaction();
        // The course stays open until approval, so the admin must see lessons opened after the request.
        RefundPolicyService.Progress progress = refund.getStatus() == RefundStatus.REQUESTED
                && refund.getReason() == RefundReason.CHANGE_OF_MIND
                ? refundPolicyService.currentProgress(order, refund.getOrderItem()) : null;
        return AdminRefundResponse.builder()
                .refund(refundLedger.toResponse(refund))
                .customerName(order.getUser().getFullName())
                .customerEmail(order.getUser().getEmail())
                .orderStatus(order.getStatus())
                .paidAt(order.getPaidAt())
                .gateway(transaction == null ? order.getPaymentGateway() : transaction.getGateway())
                .gatewayTransactionId(transaction == null
                        ? order.getGatewayTransactionId() : transaction.getGatewayTransactionId())
                .openedLessons(refund.getOpenedLessons())
                .totalLessons(refund.getTotalLessons())
                .currentOpenedLessons(progress == null ? null : progress.openedLessons())
                .allowedLessons(progress == null ? null : progress.allowedLessons())
                .build();
    }
}
