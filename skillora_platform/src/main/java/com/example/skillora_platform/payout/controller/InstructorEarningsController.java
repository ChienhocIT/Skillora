package com.example.skillora_platform.payout.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.example.skillora_platform.common.ApiResponse;
import com.example.skillora_platform.common.Constants;
import com.example.skillora_platform.common.PageResponse;
import com.example.skillora_platform.payout.dto.EarningsResponse;
import com.example.skillora_platform.payout.dto.PayoutAccountRequest;
import com.example.skillora_platform.payout.dto.PayoutAccountResponse;
import com.example.skillora_platform.payout.dto.PayoutResponse;
import com.example.skillora_platform.payout.dto.RevenueEntryResponse;
import com.example.skillora_platform.payout.service.InstructorEarningsService;

import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping(Constants.INSTRUCTOR_API_PREFIX + "/me")
@PreAuthorize("hasRole('INSTRUCTOR')")
@RequiredArgsConstructor
public class InstructorEarningsController {

    private final InstructorEarningsService earningsService;

    @GetMapping("/earnings")
    public ApiResponse<EarningsResponse> summary(@AuthenticationPrincipal Jwt jwt) {
        return ApiResponse.success(earningsService.summary(jwt.getSubject()));
    }

    @GetMapping("/earnings/entries")
    public ApiResponse<PageResponse<RevenueEntryResponse>> entries(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "" + Constants.DEFAULT_PAGE_SIZE) int size) {
        return ApiResponse.success(earningsService.entries(jwt.getSubject(), page, size));
    }

    @GetMapping("/payouts")
    public ApiResponse<PageResponse<PayoutResponse>> payouts(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "" + Constants.DEFAULT_PAGE_SIZE) int size) {
        return ApiResponse.success(earningsService.payouts(jwt.getSubject(), page, size));
    }

    @PutMapping("/payout-account")
    public ApiResponse<PayoutAccountResponse> updateAccount(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody PayoutAccountRequest request,
            HttpServletRequest httpRequest) {
        return ApiResponse.success("Payout account saved",
                earningsService.updateAccount(request, jwt.getSubject(), httpRequest.getRemoteAddr()));
    }
}
