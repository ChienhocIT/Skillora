package com.example.skillora_platform.course.service;

import java.util.List;
import java.util.function.Predicate;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import com.example.skillora_platform.assignment.repository.AssignmentRepository;
import com.example.skillora_platform.course.entity.Lesson;
import com.example.skillora_platform.course.entity.LessonType;
import com.example.skillora_platform.course.entity.VideoStatus;
import com.example.skillora_platform.course.repository.LessonRepository;
import com.example.skillora_platform.exception.BusinessException;
import com.example.skillora_platform.quiz.repository.QuizRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class CoursePublishingReadinessService {

    private static final int MAX_TITLES_IN_ERROR = 3;
    private static final String NO_READY_VIDEO = "All published VIDEO lessons must have READY video before review: ";

    private final LessonRepository lessonRepository;
    private final QuizRepository quizRepository;
    private final AssignmentRepository assignmentRepository;

    /** A learner must be able to finish every published lesson, or the certificate can never be earned. */
    public void requireReadyForReview(Long courseId) {
        List<Lesson> lessons = lessonRepository.findPublishedLessonsByCourseId(courseId);
        if (lessons.isEmpty()) {
            throw new BusinessException("Add at least one published lesson before review", HttpStatus.CONFLICT);
        }
        requireNone(lessons, this::lacksReadyVideo, NO_READY_VIDEO);
        requireNone(lessons,
                lesson -> lesson.getType() == LessonType.QUIZ && !quizRepository.existsByLessonId(lesson.getId()),
                "Every published QUIZ lesson must have a quiz before review: ");
        requireNone(lessons,
                lesson -> lesson.getType() == LessonType.ASSIGNMENT
                        && !assignmentRepository.existsByLessonId(lesson.getId()),
                "Every published ASSIGNMENT lesson must have an assignment before review: ");
    }

    public void requirePublishedVideoLessonsReady(Long courseId) {
        requireNone(lessonRepository.findPublishedLessonsByCourseId(courseId), this::lacksReadyVideo, NO_READY_VIDEO);
    }

    private boolean lacksReadyVideo(Lesson lesson) {
        return lesson.getType() == LessonType.VIDEO
                && (lesson.getVideo() == null || lesson.getVideo().getStatus() != VideoStatus.READY);
    }

    private void requireNone(List<Lesson> lessons, Predicate<Lesson> blocked, String message) {
        List<String> titles = lessons.stream().filter(blocked).map(Lesson::getTitle).toList();
        if (titles.isEmpty()) {
            return;
        }
        String names = String.join(", ", titles.stream().limit(MAX_TITLES_IN_ERROR).toList());
        if (titles.size() > MAX_TITLES_IN_ERROR) {
            names += ", and %d more".formatted(titles.size() - MAX_TITLES_IN_ERROR);
        }
        throw new BusinessException(message + names, HttpStatus.CONFLICT);
    }
}
