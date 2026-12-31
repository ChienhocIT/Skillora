package com.example.skillora_platform.user.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import com.example.skillora_platform.exception.BusinessException;
import com.example.skillora_platform.user.entity.InstructorReviewStatus;
import com.example.skillora_platform.user.entity.RoleName;
import com.example.skillora_platform.user.entity.User;
import com.example.skillora_platform.user.repository.InstructorProfileRepository;

import lombok.RequiredArgsConstructor;

/** Decides what a course owner may do based on email verification and admin review. */
@Service
@RequiredArgsConstructor
public class InstructorAccessService {

    private final InstructorProfileRepository instructorProfileRepository;

    /** New enrollments and purchases. Learners who already enrolled are not affected. */
    public boolean canSell(User owner) {
        return isAdmin(owner)
                || instructorProfileRepository.existsByUserIdAndReviewStatus(
                        owner.getId(), InstructorReviewStatus.APPROVED);
    }

    public void requireCanPublish(User owner) {
        if (isAdmin(owner)) {
            return;
        }
        if (!owner.isEmailVerified()) {
            throw new BusinessException("The instructor must verify their email before publishing courses",
                    HttpStatus.FORBIDDEN);
        }
        if (!canSell(owner)) {
            throw new BusinessException("The instructor must be approved by an admin before publishing courses",
                    HttpStatus.FORBIDDEN);
        }
    }

    private boolean isAdmin(User user) {
        return user.getRoles().stream().anyMatch(role -> role.getName() == RoleName.ADMIN);
    }
}
