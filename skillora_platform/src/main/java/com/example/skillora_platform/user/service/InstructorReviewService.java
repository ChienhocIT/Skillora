package com.example.skillora_platform.user.service;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

import org.springframework.cache.annotation.CacheEvict;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.skillora_platform.admin.service.AuditLogService;
import com.example.skillora_platform.common.Constants;
import com.example.skillora_platform.common.PageResponse;
import com.example.skillora_platform.exception.BusinessException;
import com.example.skillora_platform.exception.ResourceNotFoundException;
import com.example.skillora_platform.user.dto.InstructorApplicationRequest;
import com.example.skillora_platform.user.dto.InstructorApplicationResponse;
import com.example.skillora_platform.user.entity.InstructorProfile;
import com.example.skillora_platform.user.entity.InstructorReviewStatus;
import com.example.skillora_platform.user.entity.User;
import com.example.skillora_platform.user.event.InstructorReviewedEvent;
import com.example.skillora_platform.user.repository.InstructorProfileRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class InstructorReviewService {

    private final InstructorProfileRepository instructorProfileRepository;
    private final AuthService authService;
    private final AuditLogService auditLogService;
    private final ApplicationEventPublisher eventPublisher;
    private final ObjectMapper objectMapper;

    @Transactional(readOnly = true)
    public InstructorApplicationResponse getMine(String actorEmail) {
        User actor = authService.getActiveUserByEmail(actorEmail);
        return toResponse(instructorProfileRepository.findByUserId(actor.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Instructor application not found")));
    }

    /** Edits a pending application, or sends a rejected one back to the review queue. */
    @Transactional
    public InstructorApplicationResponse updateMine(InstructorApplicationRequest request, String actorEmail) {
        User actor = authService.getActiveUserByEmail(actorEmail);
        InstructorProfile profile = lockProfile(actor.getId());
        if (profile.getReviewStatus() == InstructorReviewStatus.REJECTED) {
            profile.setReviewStatus(InstructorReviewStatus.PENDING);
            profile.setSubmittedAt(LocalDateTime.now());
            profile.setReviewReason(null);
        } else if (profile.getReviewStatus() != InstructorReviewStatus.PENDING) {
            throw new BusinessException("Only PENDING or REJECTED applications can be changed, current: "
                    + profile.getReviewStatus(), HttpStatus.CONFLICT);
        }
        profile.setTitle(request.getTitle().trim());
        profile.setExpertise(request.getExpertise().trim());
        return toResponse(profile);
    }

    @Transactional(readOnly = true)
    public PageResponse<InstructorApplicationResponse> list(InstructorReviewStatus status, int page, int size) {
        int safeSize = Math.min(Math.max(size, 1), Constants.MAX_PAGE_SIZE);
        PageRequest pageable = PageRequest.of(Math.max(page, 0), safeSize, Sort.by("submittedAt", "id"));
        return PageResponse.from(instructorProfileRepository
                .findByReviewStatusAndUserDeletedAtIsNull(status, pageable)
                .map(this::toResponse));
    }

    @Transactional
    @CacheEvict(cacheNames = Constants.CACHE_COURSES_PUBLISHED, allEntries = true)
    public InstructorApplicationResponse approve(Long userId, String adminEmail, String ipAddress) {
        InstructorProfile profile = lockProfile(userId);
        if (!profile.getUser().isEmailVerified()) {
            throw new BusinessException("The instructor has not verified their email yet", HttpStatus.CONFLICT);
        }
        return decide(profile, InstructorReviewStatus.APPROVED,
                Set.of(InstructorReviewStatus.PENDING, InstructorReviewStatus.REJECTED,
                        InstructorReviewStatus.SUSPENDED),
                null, "APPROVE_INSTRUCTOR", adminEmail, ipAddress);
    }

    @Transactional
    public InstructorApplicationResponse reject(Long userId, String reason, String adminEmail, String ipAddress) {
        return decide(lockProfile(userId), InstructorReviewStatus.REJECTED,
                Set.of(InstructorReviewStatus.PENDING), reason.trim(), "REJECT_INSTRUCTOR", adminEmail, ipAddress);
    }

    @Transactional
    @CacheEvict(cacheNames = Constants.CACHE_COURSES_PUBLISHED, allEntries = true)
    public InstructorApplicationResponse suspend(Long userId, String reason, String adminEmail, String ipAddress) {
        return decide(lockProfile(userId), InstructorReviewStatus.SUSPENDED,
                Set.of(InstructorReviewStatus.APPROVED), reason.trim(), "SUSPEND_INSTRUCTOR", adminEmail, ipAddress);
    }

    private InstructorApplicationResponse decide(
            InstructorProfile profile,
            InstructorReviewStatus target,
            Set<InstructorReviewStatus> allowedFrom,
            String reason,
            String auditAction,
            String adminEmail,
            String ipAddress
    ) {
        InstructorReviewStatus previous = profile.getReviewStatus();
        if (!allowedFrom.contains(previous)) {
            throw new BusinessException("Cannot change instructor status from " + previous + " to " + target,
                    HttpStatus.CONFLICT);
        }
        User admin = authService.getActiveUserByEmail(adminEmail);
        String previousReason = profile.getReviewReason();
        profile.setReviewStatus(target);
        profile.setVerified(target == InstructorReviewStatus.APPROVED);
        profile.setReviewReason(reason);
        profile.setReviewedAt(LocalDateTime.now());
        profile.setReviewedBy(admin);

        Long userId = profile.getUser().getId();
        auditLogService.log(adminEmail, "INSTRUCTOR", userId, auditAction,
                auditJson(previous, previousReason), auditJson(target, reason), ipAddress, null);
        eventPublisher.publishEvent(new InstructorReviewedEvent(userId, target, reason));
        return toResponse(profile);
    }

    private InstructorProfile lockProfile(Long userId) {
        return instructorProfileRepository.findWithLockByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Instructor not found with id: " + userId));
    }

    private String auditJson(InstructorReviewStatus status, String reason) {
        Map<String, String> values = new LinkedHashMap<>();
        values.put("status", status.name());
        if (reason != null) {
            values.put("reason", reason);
        }
        try {
            return objectMapper.writeValueAsString(values);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Instructor audit values must be serializable", ex);
        }
    }

    private InstructorApplicationResponse toResponse(InstructorProfile profile) {
        User user = profile.getUser();
        return InstructorApplicationResponse.builder()
                .userId(user.getId())
                .fullName(user.getFullName())
                .email(user.getEmail())
                .emailVerified(user.isEmailVerified())
                .title(profile.getTitle())
                .expertise(profile.getExpertise())
                .status(profile.getReviewStatus())
                .reviewReason(profile.getReviewReason())
                .submittedAt(profile.getSubmittedAt())
                .reviewedAt(profile.getReviewedAt())
                .build();
    }
}
