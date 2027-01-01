package com.example.skillora_platform.course.repository;

/** Which quiz or assignment belongs to a lesson. */
public interface LessonAssessment {

    Long getLessonId();

    Long getAssessmentId();
}
