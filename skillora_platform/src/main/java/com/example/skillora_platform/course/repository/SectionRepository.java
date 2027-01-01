package com.example.skillora_platform.course.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.example.skillora_platform.course.entity.Section;

public interface SectionRepository extends JpaRepository<Section, Long> {

    Optional<Section> findByIdAndDeletedAtIsNull(Long id);

    List<Section> findByCourseIdAndDeletedAtIsNullOrderByOrderIndexAscIdAsc(Long courseId);

    /** Deleted sections keep their place, because the unique constraint still counts them. */
    @Query("SELECT COALESCE(MAX(s.orderIndex), -1) + 1 FROM Section s WHERE s.course.id = :courseId")
    int nextOrderIndex(@Param("courseId") Long courseId);

    boolean existsByCourseIdAndOrderIndex(Long courseId, int orderIndex);

    boolean existsByCourseIdAndOrderIndexAndIdNot(Long courseId, int orderIndex, Long id);
}
