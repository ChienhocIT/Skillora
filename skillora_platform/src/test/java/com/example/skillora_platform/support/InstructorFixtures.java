package com.example.skillora_platform.support;

import java.time.LocalDateTime;

import com.example.skillora_platform.user.entity.InstructorProfile;
import com.example.skillora_platform.user.entity.InstructorReviewStatus;
import com.example.skillora_platform.user.entity.RoleName;
import com.example.skillora_platform.user.entity.User;
import com.example.skillora_platform.user.repository.InstructorProfileRepository;

public final class InstructorFixtures {

    private InstructorFixtures() {
    }

    /** Gives users with the INSTRUCTOR role an approved profile so their courses can be published and sold. */
    public static User approveIfInstructor(InstructorProfileRepository repository, User user) {
        if (user.getRoles().stream().anyMatch(role -> role.getName() == RoleName.INSTRUCTOR)) {
            repository.save(InstructorProfile.builder()
                    .user(user)
                    .verified(true)
                    .reviewStatus(InstructorReviewStatus.APPROVED)
                    .submittedAt(LocalDateTime.now())
                    .reviewedAt(LocalDateTime.now())
                    .build());
        }
        return user;
    }
}
