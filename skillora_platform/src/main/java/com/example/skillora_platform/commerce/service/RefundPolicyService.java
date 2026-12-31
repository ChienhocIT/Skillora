package com.example.skillora_platform.commerce.service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.skillora_platform.commerce.entity.Order;
import com.example.skillora_platform.commerce.entity.OrderItem;
import com.example.skillora_platform.commerce.entity.OrderStatus;
import com.example.skillora_platform.commerce.entity.Refund;
import com.example.skillora_platform.commerce.entity.RefundReason;
import com.example.skillora_platform.commerce.entity.RefundStatus;
import com.example.skillora_platform.commerce.repository.RefundRepository;
import com.example.skillora_platform.config.RefundProperties;
import com.example.skillora_platform.course.entity.Course;
import com.example.skillora_platform.course.entity.CourseStatus;
import com.example.skillora_platform.enrollment.entity.Enrollment;
import com.example.skillora_platform.enrollment.entity.EnrollmentStatus;
import com.example.skillora_platform.enrollment.repository.EnrollmentRepository;
import com.example.skillora_platform.enrollment.service.LearningProgressService;
import com.example.skillora_platform.enrollment.service.LearningProgressService.OpenedLessons;

import lombok.RequiredArgsConstructor;

/** Decides whether a learner may ask for the price of a course back. */
@Service
@RequiredArgsConstructor
public class RefundPolicyService {

    private static final Set<RefundStatus> REFUNDED = Set.of(RefundStatus.APPROVED, RefundStatus.COMPLETED);

    private final RefundRepository refundRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final LearningProgressService learningProgressService;
    private final RefundProperties refundProperties;

    /** Null blocker means the learner may request a refund for {@code reason}. */
    public record Assessment(
            RefundReason reason, String blocker, LocalDateTime deadline, OpenedLessons opened, int allowedLessons) {

        public boolean eligible() {
            return blocker == null;
        }
    }

    public record Progress(int openedLessons, int allowedLessons) {
    }

    @Transactional(readOnly = true)
    public Assessment assess(Order order, OrderItem item, LocalDateTime now) {
        Course course = item.getCourse();
        Enrollment enrollment = findAccess(order, item);
        OpenedLessons opened = countOpened(enrollment);
        int allowed = allowedLessons(opened);
        LocalDateTime deadline = order.getPaidAt() == null ? null : order.getPaidAt().plus(refundProperties.window());
        boolean removed = course.getDeletedAt() != null || course.getStatus() == CourseStatus.ARCHIVED;
        RefundReason reason = removed ? RefundReason.COURSE_REMOVED : RefundReason.CHANGE_OF_MIND;

        String blocker = null;
        if (!canRefund(order, item)) {
            blocker = "There is nothing to refund for this course";
        } else if (refundRepository.existsByActiveKey(Refund.keyFor(item))) {
            blocker = "A refund for this course already exists";
        } else if (enrollment == null) {
            blocker = "This order does not give you access to the course";
        } else if (!removed) {
            blocker = changeOfMindBlocker(order, course, opened, allowed, deadline, now);
        }
        return new Assessment(reason, blocker, deadline, opened, allowed);
    }

    /** Progress now, which can be past the limit if the learner went on after asking for the refund. */
    @Transactional(readOnly = true)
    public Progress currentProgress(Order order, OrderItem item) {
        OpenedLessons opened = countOpened(findAccess(order, item));
        return new Progress(opened.opened(), allowedLessons(opened));
    }

    /** The enrollment this order item paid for, or null when it gives no access. */
    private Enrollment findAccess(Order order, OrderItem item) {
        return enrollmentRepository
                .findByUserIdAndCourseId(order.getUser().getId(), item.getCourse().getId())
                .filter(found -> item.getId().equals(found.getOrderItemId()))
                .filter(found -> found.getStatus() == EnrollmentStatus.ACTIVE
                        || found.getStatus() == EnrollmentStatus.COMPLETED)
                .orElse(null);
    }

    private OpenedLessons countOpened(Enrollment enrollment) {
        return enrollment == null
                ? new OpenedLessons(0, 0) : learningProgressService.countOpenedLessons(enrollment);
    }

    /** A short course always allows one lesson, which alone may exceed the percentage. */
    private int allowedLessons(OpenedLessons opened) {
        return Math.max(1, opened.total() * refundProperties.maxProgressPercent() / 100);
    }

    public boolean canRefund(Order order, OrderItem item) {
        return List.of(OrderStatus.PAID, OrderStatus.PARTIALLY_REFUNDED).contains(order.getStatus())
                && item.getFinalPrice().compareTo(BigDecimal.ZERO) > 0;
    }

    private String changeOfMindBlocker(Order order, Course course, OpenedLessons opened, int allowed,
            LocalDateTime deadline, LocalDateTime now) {
        if (deadline == null || now.isAfter(deadline)) {
            return "The " + refundProperties.window().toDays() + "-day refund period has ended";
        }
        if (opened.opened() > allowed) {
            return "You have opened " + opened.opened() + " lessons; refunds allow at most " + allowed;
        }
        if (refundRepository.existsForCourse(order.getUser().getId(), course.getId(), REFUNDED)) {
            return "This course was already refunded to you once";
        }
        return null;
    }
}
