package com.example.skillora_platform.admin.controller;

import java.util.List;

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

import com.example.skillora_platform.common.ApiResponse;
import com.example.skillora_platform.common.Constants;
import com.example.skillora_platform.common.PageResponse;
import com.example.skillora_platform.payout.dto.AdminPayoutResponse;
import com.example.skillora_platform.payout.dto.PayoutReferenceRequest;
import com.example.skillora_platform.payout.dto.PayoutReportResponse;
import com.example.skillora_platform.payout.dto.PayoutReturnRequest;
import com.example.skillora_platform.payout.dto.RevenueEntryResponse;
import com.example.skillora_platform.payout.entity.PayoutStatus;
import com.example.skillora_platform.payout.service.PayoutService;

import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping(Constants.ADMIN_API_PREFIX + "/payouts")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminPayoutController {

    private final PayoutService payoutService;

    @GetMapping
    public ApiResponse<PageResponse<AdminPayoutResponse>> list(
            @RequestParam(name = "status", defaultValue = "PENDING") PayoutStatus status,
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "" + Constants.DEFAULT_PAGE_SIZE) int size) {
        return ApiResponse.success(payoutService.list(status, page, size));
    }

    @GetMapping("/report")
    public ApiResponse<List<PayoutReportResponse>> report() {
        return ApiResponse.success(payoutService.report());
    }

    /** The ledger lines a payout is made of. */
    @GetMapping("/{id}/entries")
    public ApiResponse<PageResponse<RevenueEntryResponse>> entries(
            @PathVariable("id") Long id,
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "" + Constants.DEFAULT_PAGE_SIZE) int size) {
        return ApiResponse.success(payoutService.entries(id, page, size));
    }

    @PatchMapping("/{id}/approve")
    public ApiResponse<AdminPayoutResponse> approve(
            @PathVariable("id") Long id,
            @AuthenticationPrincipal Jwt jwt,
            HttpServletRequest httpRequest) {
        return ApiResponse.success("Payout approved",
                payoutService.approve(id, jwt.getSubject(), httpRequest.getRemoteAddr()));
    }

    @PatchMapping("/{id}/return")
    public ApiResponse<AdminPayoutResponse> returnToPending(
            @PathVariable("id") Long id,
            @Valid @RequestBody PayoutReturnRequest request,
            @AuthenticationPrincipal Jwt jwt,
            HttpServletRequest httpRequest) {
        return ApiResponse.success("Payout returned to review",
                payoutService.returnToPending(id, request.getReason(), jwt.getSubject(), httpRequest.getRemoteAddr()));
    }

    @PatchMapping("/{id}/complete")
    public ApiResponse<AdminPayoutResponse> complete(
            @PathVariable("id") Long id,
            @Valid @RequestBody PayoutReferenceRequest request,
            @AuthenticationPrincipal Jwt jwt,
            HttpServletRequest httpRequest) {
        return ApiResponse.success("Payout recorded as paid",
                payoutService.complete(id, request.getReference(), jwt.getSubject(), httpRequest.getRemoteAddr()));
    }
}
