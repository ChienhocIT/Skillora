package com.example.skillora_platform.user.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import com.example.skillora_platform.user.entity.InstructorProfile;
import com.example.skillora_platform.user.entity.InstructorReviewStatus;
import com.example.skillora_platform.user.entity.User;

public interface InstructorProfileRepository extends JpaRepository<InstructorProfile, Long> {

    Optional<InstructorProfile> findByUser(User user);

    Optional<InstructorProfile> findByUserId(Long userId);

    List<InstructorProfile> findByUserIdIn(Collection<Long> userIds);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<InstructorProfile> findWithLockByUserId(Long userId);

    boolean existsByUserIdAndReviewStatus(Long userId, InstructorReviewStatus reviewStatus);

    @EntityGraph(attributePaths = "user")
    Page<InstructorProfile> findByReviewStatusAndUserDeletedAtIsNull(InstructorReviewStatus reviewStatus, Pageable pageable);
}
