package com.example.skillora_platform.admin.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.example.skillora_platform.admin.dto.AdminInstructorActionRequest;
import com.example.skillora_platform.common.ApiResponse;
import com.example.skillora_platform.common.Constants;
import com.example.skillora_platform.common.PageResponse;
import com.example.skillora_platform.user.dto.InstructorApplicationResponse;
import com.example.skillora_platform.user.entity.InstructorReviewStatus;
import com.example.skillora_platform.user.service.InstructorReviewService;

import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping(Constants.ADMIN_API_PREFIX + "/instructors")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminInstructorController {

    private final InstructorReviewService instructorReviewService;

    @GetMapping
    public ApiResponse<PageResponse<InstructorApplicationResponse>> list(
            @RequestParam(name = "status", defaultValue = "PENDING") InstructorReviewStatus status,
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "" + Constants.DEFAULT_PAGE_SIZE) int size) {
        return ApiResponse.success(instructorReviewService.list(status, page, size));
    }

    @PatchMapping("/{userId}/approve")
    public ApiResponse<InstructorApplicationResponse> approve(
            @PathVariable("userId") Long userId,
            @AuthenticationPrincipal Jwt jwt,
            HttpServletRequest httpRequest) {
        return ApiResponse.success("Instructor approved",
                instructorReviewService.approve(userId, jwt.getSubject(), httpRequest.getRemoteAddr()));
    }

    @PatchMapping("/{userId}/reject")
    public ApiResponse<InstructorApplicationResponse> reject(
            @PathVariable("userId") Long userId,
            @Valid @RequestBody AdminInstructorActionRequest request,
            @AuthenticationPrincipal Jwt jwt,
            HttpServletRequest httpRequest) {
        return ApiResponse.success("Instructor rejected", instructorReviewService.reject(
                userId, request.getReason(), jwt.getSubject(), httpRequest.getRemoteAddr()));
    }

    @PatchMapping("/{userId}/suspend")
    public ApiResponse<InstructorApplicationResponse> suspend(
            @PathVariable("userId") Long userId,
            @Valid @RequestBody AdminInstructorActionRequest request,
            @AuthenticationPrincipal Jwt jwt,
            HttpServletRequest httpRequest) {
        return ApiResponse.success("Instructor suspended", instructorReviewService.suspend(
                userId, request.getReason(), jwt.getSubject(), httpRequest.getRemoteAddr()));
    }
}
