package com.example.skillora_platform.assignment.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.example.skillora_platform.assignment.entity.Assignment;
import com.example.skillora_platform.course.repository.LessonAssessment;

public interface AssignmentRepository extends JpaRepository<Assignment, Long> {

    boolean existsByLessonId(Long lessonId);

    Optional<Assignment> findByLessonId(Long lessonId);

    @Query("SELECT a.lesson.id AS lessonId, a.id AS assessmentId FROM Assignment a WHERE a.lesson.id IN :lessonIds")
    List<LessonAssessment> findIdsByLessonIds(@Param("lessonIds") Collection<Long> lessonIds);

    @Query("""
            SELECT a FROM Assignment a
            JOIN FETCH a.lesson l
            JOIN FETCH l.section s
            JOIN FETCH s.course c
            JOIN FETCH c.instructor
            WHERE a.id = :id
            """)
    Optional<Assignment> findByIdWithLesson(@Param("id") Long id);
}
