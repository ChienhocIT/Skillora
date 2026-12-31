package com.example.skillora_platform.admin.service;

import java.time.LocalDateTime;
import java.util.Map;

import org.springframework.cache.annotation.CacheEvict;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.skillora_platform.admin.dto.AdminCourseResponse;
import com.example.skillora_platform.admin.dto.AdminCourseDetailResponse;
import com.example.skillora_platform.common.Constants;
import com.example.skillora_platform.common.PageResponse;
import com.example.skillora_platform.course.dto.CourseResponse;
import com.example.skillora_platform.course.dto.CourseVersionResponse;
import com.example.skillora_platform.course.entity.Course;
import com.example.skillora_platform.course.entity.CourseStatus;
import com.example.skillora_platform.course.repository.CourseRepository;
import com.example.skillora_platform.course.service.CourseService;
import com.example.skillora_platform.course.service.CoursePublishingReadinessService;
import com.example.skillora_platform.course.service.SectionService;
import com.example.skillora_platform.course.service.CourseVersionService;
import com.example.skillora_platform.exception.BusinessException;
import com.example.skillora_platform.exception.ResourceNotFoundException;
import com.example.skillora_platform.user.service.InstructorAccessService;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Service
@RequiredArgsConstructor
@Slf4j
public class AdminCourseService {

    private final CourseRepository courseRepository;
    private final CourseService courseService;
    private final SectionService sectionService;
    private final CourseVersionService courseVersionService;
    private final CoursePublishingReadinessService publishingReadinessService;
    private final AuditLogService auditLogService;
    private final InstructorAccessService instructorAccessService;

    @Transactional(readOnly = true)
    public PageResponse<AdminCourseResponse> listCourses(String status, int page, int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), Constants.MAX_PAGE_SIZE);
        CourseStatus parsedStatus = parseStatus(status);
        PageRequest pageable = PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<Course> coursePage = parsedStatus == null
                ? courseRepository.findByDeletedAtIsNull(pageable)
                : courseRepository.findByStatusAndDeletedAtIsNull(parsedStatus, pageable);
        Page<AdminCourseResponse> result = coursePage
                .map(this::toResponse);
        return PageResponse.from(result);
    }

    @Transactional(readOnly = true)
    public AdminCourseDetailResponse getCourseDetail(Long id, String adminEmail) {
        CourseResponse course = courseService.getByIdOrSlug(id.toString(), adminEmail);
        return AdminCourseDetailResponse.builder()
                .course(course)
                .sections(sectionService.listByCourse(id, adminEmail))
                .build();
    }

    @Transactional(readOnly = true)
    public PageResponse<CourseVersionResponse> listPendingVersionReviews(String adminEmail, int page, int size) {
        return courseVersionService.listPendingReviews(adminEmail, page, size);
    }

    @Transactional
    public CourseVersionResponse approveVersion(
            Long courseId,
            Long versionId,
            String adminEmail,
            String ipAddress
    ) {
        return courseVersionService.approveVersion(courseId, versionId, adminEmail, ipAddress);
    }

    @Transactional
    public CourseVersionResponse rejectVersion(
            Long courseId,
            Long versionId,
            String reason,
            String adminEmail,
            String ipAddress
    ) {
        return courseVersionService.rejectVersion(courseId, versionId, reason, adminEmail, ipAddress);
    }

    @Transactional
    @CacheEvict(cacheNames = {
            Constants.CACHE_COURSES_PUBLISHED,
            Constants.CACHE_COURSE_DETAIL
    }, allEntries = true)
    public AdminCourseResponse approveCourse(Long id, String adminEmail, String ipAddress) {
        Course course = courseRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Course not found with id: " + id));

        // Approving an archived course puts it back on sale.
        if (course.getStatus() != CourseStatus.REVIEWING && course.getStatus() != CourseStatus.ARCHIVED) {
            throw new BusinessException(
                    "Only courses in REVIEWING or ARCHIVED status can be approved, current: " + course.getStatus(),
                    HttpStatus.CONFLICT);
        }
        instructorAccessService.requireCanPublish(course.getInstructor());
        publishingReadinessService.requireReadyForReview(course.getId());

        CourseStatus oldStatus = course.getStatus();
        course.setStatus(CourseStatus.PUBLISHED);
        course.setPublishedAt(LocalDateTime.now());
        course.setRejectReason(null);
        courseRepository.save(course);

        auditLogService.log(adminEmail, "COURSE", id, "APPROVE_COURSE",
                "{\"status\":\"" + oldStatus + "\"}",
                "{\"status\":\"PUBLISHED\"}",
                ipAddress, null);

        log.info("Admin {} approved course {} (was {})", adminEmail, id, oldStatus);
        return toResponse(course);
    }

    @Transactional
    @CacheEvict(cacheNames = {
            Constants.CACHE_COURSES_PUBLISHED,
            Constants.CACHE_COURSE_DETAIL
    }, allEntries = true)
    public AdminCourseResponse rejectCourse(Long id, String reason, String adminEmail, String ipAddress) {
        Course course = courseRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Course not found with id: " + id));

        if (course.getStatus() != CourseStatus.REVIEWING) {
            throw new BusinessException(
                    "Only courses in REVIEWING status can be rejected, current: " + course.getStatus(),
                    HttpStatus.CONFLICT);
        }
        if (reason == null || reason.isBlank()) {
            throw new BusinessException("Reject reason is required", HttpStatus.BAD_REQUEST);
        }

        String cleanReason = reason.trim();
        CourseStatus oldStatus = course.getStatus();
        course.setStatus(CourseStatus.REJECTED);
        course.setRejectReason(cleanReason);
        courseRepository.save(course);

        auditLogService.log(adminEmail, "COURSE", id, "REJECT_COURSE",
                "{\"status\":\"" + oldStatus + "\"}",
                auditLogService.toJson(Map.of("status", CourseStatus.REJECTED, "rejectReason", cleanReason)),
                ipAddress, null);

        log.info("Admin {} rejected course {} with reason: {}", adminEmail, id, cleanReason);
        return toResponse(course);
    }

    private CourseStatus parseStatus(String status) {
        if (status == null || status.isBlank() || "ALL".equalsIgnoreCase(status)) {
            return null;
        }
        try {
            return CourseStatus.valueOf(status.trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw new BusinessException("Invalid course status filter: " + status, HttpStatus.BAD_REQUEST);
        }
    }

    private AdminCourseResponse toResponse(Course course) {
        return AdminCourseResponse.builder()
                .id(course.getId())
                .title(course.getTitle())
                .slug(course.getSlug())
                .status(course.getStatus().name())
                .level(course.getLevel().name())
                .price(course.getPrice())
                .currency(course.getCurrency())
                .rejectReason(course.getRejectReason())
                .totalLessons(course.getTotalLessons())
                .totalEnrollments(course.getTotalEnrollments())
                .avgRating(course.getAvgRating())
                .totalReviews(course.getTotalReviews())
                .instructorName(course.getInstructor().getFullName())
                .instructorEmail(course.getInstructor().getEmail())
                .publishedAt(course.getPublishedAt())
                .createdAt(course.getCreatedAt())
                .build();
    }
}
