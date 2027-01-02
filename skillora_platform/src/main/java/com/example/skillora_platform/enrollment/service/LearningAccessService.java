package com.example.skillora_platform.enrollment.service;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.skillora_platform.course.entity.Course;
import com.example.skillora_platform.course.entity.CourseStatus;
import com.example.skillora_platform.enrollment.entity.Enrollment;
import com.example.skillora_platform.enrollment.entity.EnrollmentStatus;
import com.example.skillora_platform.enrollment.repository.EnrollmentRepository;
import com.example.skillora_platform.user.entity.User;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class LearningAccessService {

    private final EnrollmentRepository enrollmentRepository;

    @Transactional(readOnly = true)
    public boolean hasActiveEnrollment(Long userId, Long courseId) {
        return enrollmentRepository.findByUserIdAndCourseIdAndStatus(
                userId, courseId, EnrollmentStatus.ACTIVE
        ).isPresent() || enrollmentRepository.findByUserIdAndCourseIdAndStatus(
                userId, courseId, EnrollmentStatus.COMPLETED
        ).isPresent();
    }

    /** Archiving only stops new sales: learners who already have the course keep it. */
    @Transactional(readOnly = true)
    public boolean keepsArchivedCourse(User learner, Course course) {
        return course.getStatus() == CourseStatus.ARCHIVED && hasActiveEnrollment(learner.getId(), course.getId());
    }

    @Transactional(readOnly = true)
    public boolean hasLearners(Long courseId) {
        return enrollmentRepository.existsByCourseIdAndStatusIn(
                courseId, List.of(EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED));
    }

    @Transactional(readOnly = true)
    public Enrollment getActiveEnrollment(Long userId, Long courseId) {
        return enrollmentRepository.findByUserIdAndCourseId(userId, courseId)
                .filter(e -> e.getStatus() == EnrollmentStatus.ACTIVE
                        || e.getStatus() == EnrollmentStatus.COMPLETED)
                .orElse(null);
    }
}
