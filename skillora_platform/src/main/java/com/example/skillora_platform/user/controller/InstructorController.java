package com.example.skillora_platform.user.controller;

import jakarta.validation.Valid;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.skillora_platform.common.ApiResponse;
import com.example.skillora_platform.common.Constants;
import com.example.skillora_platform.user.dto.InstructorApplicationRequest;
import com.example.skillora_platform.user.dto.InstructorApplicationResponse;
import com.example.skillora_platform.user.dto.InstructorProfileResponse;
import com.example.skillora_platform.user.service.InstructorProfileService;
import com.example.skillora_platform.user.service.InstructorReviewService;

import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping(Constants.INSTRUCTOR_API_PREFIX)
@RequiredArgsConstructor
public class InstructorController {

    private final InstructorProfileService instructorProfileService;
    private final InstructorReviewService instructorReviewService;

    @GetMapping("/me/application")
    @PreAuthorize("hasRole('INSTRUCTOR')")
    public ApiResponse<InstructorApplicationResponse> getMyApplication(@AuthenticationPrincipal Jwt jwt) {
        return ApiResponse.success(instructorReviewService.getMine(jwt.getSubject()));
    }

    @PutMapping("/me/application")
    @PreAuthorize("hasRole('INSTRUCTOR')")
    public ApiResponse<InstructorApplicationResponse> updateMyApplication(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody InstructorApplicationRequest request
    ) {
        return ApiResponse.success("Instructor application submitted",
                instructorReviewService.updateMine(request, jwt.getSubject()));
    }

    @GetMapping("/{id}")
    public ApiResponse<InstructorProfileResponse> getInstructor(@PathVariable("id") Long id) {
        return ApiResponse.success(instructorProfileService.getPublicInstructorProfile(id));
    }
}
