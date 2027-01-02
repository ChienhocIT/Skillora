package com.example.skillora_platform.course.service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.skillora_platform.course.dto.LessonSummaryResponse;
import com.example.skillora_platform.course.dto.SectionCreateRequest;
import com.example.skillora_platform.course.dto.SectionResponse;
import com.example.skillora_platform.course.dto.SectionUpdateRequest;
import com.example.skillora_platform.course.entity.Course;
import com.example.skillora_platform.course.entity.CourseStatus;
import com.example.skillora_platform.course.entity.Lesson;
import com.example.skillora_platform.course.entity.Section;
import com.example.skillora_platform.course.repository.LessonAssessment;
import com.example.skillora_platform.course.repository.LessonRepository;
import com.example.skillora_platform.course.repository.SectionRepository;
import com.example.skillora_platform.enrollment.service.LearningAccessService;
import com.example.skillora_platform.exception.BusinessException;
import com.example.skillora_platform.exception.ResourceNotFoundException;
import com.example.skillora_platform.assignment.repository.AssignmentRepository;
import com.example.skillora_platform.quiz.repository.QuizRepository;
import com.example.skillora_platform.user.entity.User;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class SectionService {

    private final CourseService courseService;
    private final CoursePermissionService permissionService;
    private final CourseTotalsService courseTotalsService;
    private final LearningAccessService learningAccessService;
    private final SectionRepository sectionRepository;
    private final LessonRepository lessonRepository;
    private final QuizRepository quizRepository;
    private final AssignmentRepository assignmentRepository;

    @Transactional(readOnly = true)
    public List<SectionResponse> listByCourse(Long courseId, String actorEmail) {
        Course course = courseService.findActiveCourse(courseId);
        boolean manageAccess = hasManageAccess(course, actorEmail);
        if (!manageAccess && course.getStatus() != CourseStatus.PUBLISHED && !keepsArchivedCourse(course, actorEmail)) {
            throw new ResourceNotFoundException("Course not found with id: " + courseId);
        }

        List<Section> sections = sectionRepository
                .findByCourseIdAndDeletedAtIsNullOrderByOrderIndexAscIdAsc(courseId).stream()
                .filter(section -> manageAccess || section.isPublished())
                .toList();
        return toResponses(sections, manageAccess);
    }

    @Transactional
    public SectionResponse create(Long courseId, SectionCreateRequest request, String actorEmail) {
        Course course = courseService.findActiveCourse(courseId);
        User actor = permissionService.requireInstructorOrAdmin(actorEmail);
        permissionService.requireEditable(course, actor);
        int orderIndex = request.getOrderIndex() == null
                ? sectionRepository.nextOrderIndex(courseId)
                : request.getOrderIndex();
        ensureUniqueOrder(courseId, orderIndex, null);

        Section section = Section.builder()
                .course(course)
                .title(request.getTitle().trim())
                .description(trimToNull(request.getDescription()))
                .orderIndex(orderIndex)
                .published(request.getPublished() == null || request.getPublished())
                .build();
        return toResponses(List.of(sectionRepository.save(section)), true).get(0);
    }

    @Transactional
    public SectionResponse update(Long id, SectionUpdateRequest request, String actorEmail) {
        Section section = findActiveSection(id);
        User actor = permissionService.requireInstructorOrAdmin(actorEmail);
        permissionService.requireEditable(section.getCourse(), actor);
        int orderIndex = request.getOrderIndex() == null ? section.getOrderIndex() : request.getOrderIndex();
        ensureUniqueOrder(section.getCourse().getId(), orderIndex, id);

        section.setTitle(request.getTitle().trim());
        section.setDescription(trimToNull(request.getDescription()));
        section.setOrderIndex(orderIndex);
        section.setPublished(request.getPublished() == null || request.getPublished());
        return toResponses(List.of(sectionRepository.save(section)), true).get(0);
    }

    @Transactional
    public void delete(Long id, String actorEmail) {
        Section section = findActiveSection(id);
        User actor = permissionService.requireInstructorOrAdmin(actorEmail);
        permissionService.requireEditable(section.getCourse(), actor);

        LocalDateTime now = LocalDateTime.now();
        section.setDeletedAt(now);
        lessonRepository.findBySectionIdAndDeletedAtIsNullOrderByOrderIndexAscIdAsc(section.getId())
                .forEach(lesson -> lesson.setDeletedAt(now));
        sectionRepository.save(section);
        courseTotalsService.refreshTotals(section.getCourse().getId());
    }

    @Transactional(readOnly = true)
    public Section findActiveSection(Long id) {
        return sectionRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Section not found with id: " + id));
    }

    private boolean keepsArchivedCourse(Course course, String actorEmail) {
        return actorEmail != null && !actorEmail.isBlank()
                && learningAccessService.keepsArchivedCourse(permissionService.requireActor(actorEmail), course);
    }

    private boolean hasManageAccess(Course course, String actorEmail) {
        if (actorEmail == null || actorEmail.isBlank()) {
            return false;
        }
        try {
            User actor = permissionService.requireActor(actorEmail);
            return permissionService.canManage(course, actor);
        } catch (BusinessException ex) {
            return false;
        }
    }

    private void ensureUniqueOrder(Long courseId, int orderIndex, Long currentId) {
        boolean exists = currentId == null
                ? sectionRepository.existsByCourseIdAndOrderIndex(courseId, orderIndex)
                : sectionRepository.existsByCourseIdAndOrderIndexAndIdNot(courseId, orderIndex, currentId);
        if (exists) {
            throw new BusinessException("Section order index already exists in this course", HttpStatus.CONFLICT);
        }
    }

    /** Loads the lessons of all sections together, so the number of queries does not grow with the course. */
    private List<SectionResponse> toResponses(List<Section> sections, boolean includeUnpublishedLessons) {
        List<Lesson> lessons = lessonRepository
                .findActiveWithVideoBySectionIds(sections.stream().map(Section::getId).toList()).stream()
                .filter(lesson -> includeUnpublishedLessons || lesson.isPublished())
                .toList();
        List<Long> lessonIds = lessons.stream().map(Lesson::getId).toList();
        Map<Long, Long> quizIds = byLesson(quizRepository.findIdsByLessonIds(lessonIds));
        Map<Long, Long> assignmentIds = byLesson(assignmentRepository.findIdsByLessonIds(lessonIds));
        Map<Long, List<LessonSummaryResponse>> lessonsBySection = lessons.stream().collect(Collectors.groupingBy(
                lesson -> lesson.getSection().getId(),
                Collectors.mapping(lesson -> toLessonSummary(
                        lesson, quizIds.get(lesson.getId()), assignmentIds.get(lesson.getId())), Collectors.toList())));
        return sections.stream()
                .map(section -> toResponse(section, lessonsBySection.getOrDefault(section.getId(), List.of())))
                .toList();
    }

    private Map<Long, Long> byLesson(List<LessonAssessment> assessments) {
        return assessments.stream()
                .collect(Collectors.toMap(LessonAssessment::getLessonId, LessonAssessment::getAssessmentId));
    }

    private SectionResponse toResponse(Section section, List<LessonSummaryResponse> lessons) {
        return SectionResponse.builder()
                .id(section.getId())
                .courseId(section.getCourse().getId())
                .title(section.getTitle())
                .description(section.getDescription())
                .orderIndex(section.getOrderIndex())
                .published(section.isPublished())
                .lessons(lessons)
                .deletedAt(section.getDeletedAt())
                .createdAt(section.getCreatedAt())
                .updatedAt(section.getUpdatedAt())
                .build();
    }

    private LessonSummaryResponse toLessonSummary(Lesson lesson, Long quizId, Long assignmentId) {
        return LessonSummaryResponse.builder()
                .id(lesson.getId())
                .sectionId(lesson.getSection().getId())
                .quizId(quizId)
                .assignmentId(assignmentId)
                .title(lesson.getTitle())
                .slug(lesson.getSlug())
                .type(lesson.getType())
                .durationSeconds(lesson.getDurationSeconds())
                .preview(lesson.isPreview())
                .published(lesson.isPublished())
                .orderIndex(lesson.getOrderIndex())
                .hasVideo(lesson.getVideo() != null)
                .videoStatus(lesson.getVideo() == null ? null : lesson.getVideo().getStatus())
                .build();
    }

    private String trimToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}
