package com.example.skillora_platform.admin.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.example.skillora_platform.admin.dto.AdminRefundCompleteRequest;
import com.example.skillora_platform.admin.dto.AdminRefundCreateRequest;
import com.example.skillora_platform.admin.dto.AdminRefundRejectRequest;
import com.example.skillora_platform.admin.dto.AdminRefundResponse;
import com.example.skillora_platform.commerce.dto.OrderResponse;
import com.example.skillora_platform.commerce.entity.RefundStatus;
import com.example.skillora_platform.commerce.service.OrderService;
import com.example.skillora_platform.commerce.service.RefundService;
import com.example.skillora_platform.common.ApiResponse;
import com.example.skillora_platform.common.Constants;
import com.example.skillora_platform.common.PageResponse;

import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping(Constants.ADMIN_API_PREFIX + "/refunds")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminRefundController {

    private final RefundService refundService;
    private final OrderService orderService;

    @GetMapping
    public ApiResponse<PageResponse<AdminRefundResponse>> list(
            @RequestParam(name = "status", defaultValue = "REQUESTED") RefundStatus status,
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "" + Constants.DEFAULT_PAGE_SIZE) int size) {
        return ApiResponse.success(refundService.list(status, page, size));
    }

    /** The order whose courses an admin can pick from when starting a refund. */
    @GetMapping("/orders/{orderId}")
    public ApiResponse<OrderResponse> order(@PathVariable("orderId") Long orderId) {
        return ApiResponse.success(orderService.getOrderForAdmin(orderId));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<AdminRefundResponse>> create(
            @Valid @RequestBody AdminRefundCreateRequest request,
            @AuthenticationPrincipal Jwt jwt,
            HttpServletRequest httpRequest) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success("Refund created",
                refundService.createForFaultyCourse(request.getOrderItemId(), request.getReason(),
                        jwt.getSubject(), httpRequest.getRemoteAddr())));
    }

    @PatchMapping("/{id}/approve")
    public ApiResponse<AdminRefundResponse> approve(
            @PathVariable("id") Long id,
            @AuthenticationPrincipal Jwt jwt,
            HttpServletRequest httpRequest) {
        return ApiResponse.success("Refund approved",
                refundService.approve(id, jwt.getSubject(), httpRequest.getRemoteAddr()));
    }

    @PatchMapping("/{id}/reject")
    public ApiResponse<AdminRefundResponse> reject(
            @PathVariable("id") Long id,
            @Valid @RequestBody AdminRefundRejectRequest request,
            @AuthenticationPrincipal Jwt jwt,
            HttpServletRequest httpRequest) {
        return ApiResponse.success("Refund rejected",
                refundService.reject(id, request.getReason(), jwt.getSubject(), httpRequest.getRemoteAddr()));
    }

    @PatchMapping("/{id}/complete")
    public ApiResponse<AdminRefundResponse> complete(
            @PathVariable("id") Long id,
            @Valid @RequestBody AdminRefundCompleteRequest request,
            @AuthenticationPrincipal Jwt jwt,
            HttpServletRequest httpRequest) {
        return ApiResponse.success("Refund completed",
                refundService.complete(id, request.getReference(), jwt.getSubject(), httpRequest.getRemoteAddr()));
    }
}
