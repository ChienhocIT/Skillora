package com.example.skillora_platform.enrollment.service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Optional;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.example.skillora_platform.commerce.entity.OrderItem;
import com.example.skillora_platform.course.entity.Course;
import com.example.skillora_platform.course.repository.CourseRepository;
import com.example.skillora_platform.enrollment.entity.Enrollment;
import com.example.skillora_platform.enrollment.entity.EnrollmentStatus;
import com.example.skillora_platform.enrollment.repository.CourseCertificateRepository;
import com.example.skillora_platform.enrollment.repository.EnrollmentRepository;
import com.example.skillora_platform.notification.event.CourseEnrolledEvent;
import com.example.skillora_platform.user.entity.User;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/** Gives and takes back access to a course. A learner has one enrollment per course, reused after a refund. */
@Service
@RequiredArgsConstructor
@Slf4j
public class EnrollmentAccessService {

    private final EnrollmentRepository enrollmentRepository;
    private final CourseRepository courseRepository;
    private final CourseCertificateRepository courseCertificateRepository;
    private final LearningProgressService learningProgressService;
    private final ApplicationEventPublisher eventPublisher;
    private final EntityManager entityManager;

    /** Returns empty when the learner already has the course. */
    @Transactional(propagation = Propagation.MANDATORY)
    public Optional<Enrollment> grant(User user, Course course, Long orderItemId, BigDecimal amountPaid) {
        Enrollment enrollment = enrollmentRepository.findByUserIdAndCourseId(user.getId(), course.getId())
                .orElse(null);
        boolean returning = enrollment != null;
        if (returning) {
            entityManager.refresh(enrollment, LockModeType.PESSIMISTIC_WRITE);
            if (enrollment.getStatus() != EnrollmentStatus.REFUNDED) {
                return Optional.empty();
            }
        } else {
            enrollment = Enrollment.builder().user(user).course(course).progressPercent(BigDecimal.ZERO).build();
        }
        enrollment.setStatus(EnrollmentStatus.ACTIVE);
        enrollment.setOrderItemId(orderItemId);
        enrollment.setAmountPaid(amountPaid);
        enrollment.setEnrolledAt(LocalDateTime.now());
        Enrollment saved = enrollmentRepository.save(enrollment);
        course.setTotalEnrollments(course.getTotalEnrollments() + 1);
        courseRepository.save(course);
        eventPublisher.publishEvent(new CourseEnrolledEvent(saved.getId()));
        if (returning) {
            // Earlier progress is kept, so a course that was already finished is complete again at once.
            learningProgressService.recalculateEnrollmentProgress(saved);
        }
        return Optional.of(saved);
    }

    /** Does nothing when the learner's access comes from another purchase of the same course. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void revokeForRefund(Long userId, OrderItem item) {
        Course course = item.getCourse();
        Enrollment enrollment = enrollmentRepository.findByUserIdAndCourseId(userId, course.getId()).orElse(null);
        if (enrollment == null) {
            return;
        }
        entityManager.refresh(enrollment, LockModeType.PESSIMISTIC_WRITE);
        if (!item.getId().equals(enrollment.getOrderItemId())
                || enrollment.getStatus() == EnrollmentStatus.REFUNDED) {
            return;
        }
        enrollment.setStatus(EnrollmentStatus.REFUNDED);
        enrollment.setCompletedAt(null);
        courseCertificateRepository.findByEnrollmentId(enrollment.getId())
                .filter(certificate -> certificate.getRevokedAt() == null)
                .ifPresent(certificate -> certificate.setRevokedAt(LocalDateTime.now()));
        course.setTotalEnrollments(Math.max(0, course.getTotalEnrollments() - 1));
        log.info("Enrollment {} lost access because order item {} is refunded", enrollment.getId(), item.getId());
    }
}
