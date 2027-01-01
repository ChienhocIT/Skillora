package com.example.skillora_platform.payout.service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.skillora_platform.admin.service.AuditLogService;
import com.example.skillora_platform.common.PageResponse;
import com.example.skillora_platform.config.PayoutProperties;
import com.example.skillora_platform.config.RefundProperties;
import com.example.skillora_platform.course.service.CoursePermissionService;
import com.example.skillora_platform.exception.ResourceNotFoundException;
import com.example.skillora_platform.notification.entity.NotificationType;
import com.example.skillora_platform.notification.service.NotificationService;
import com.example.skillora_platform.payout.dto.EarningsResponse;
import com.example.skillora_platform.payout.dto.PayoutAccountRequest;
import com.example.skillora_platform.payout.dto.PayoutAccountResponse;
import com.example.skillora_platform.payout.dto.PayoutResponse;
import com.example.skillora_platform.payout.dto.RevenueEntryResponse;
import com.example.skillora_platform.payout.entity.PayoutStatus;
import com.example.skillora_platform.payout.repository.InstructorPayoutRepository;
import com.example.skillora_platform.payout.repository.RevenueEntryRepository;
import com.example.skillora_platform.payout.repository.RevenueEntryRepository.Unpaid;
import com.example.skillora_platform.user.entity.InstructorProfile;
import com.example.skillora_platform.user.entity.User;
import com.example.skillora_platform.user.repository.InstructorProfileRepository;

import lombok.RequiredArgsConstructor;

/** What an instructor sees and changes. Every query is limited to the signed-in instructor. */
@Service
@RequiredArgsConstructor
public class InstructorEarningsService {

    private final RevenueEntryRepository revenueEntryRepository;
    private final InstructorPayoutRepository payoutRepository;
    private final InstructorProfileRepository instructorProfileRepository;
    private final CoursePermissionService permissionService;
    private final AuditLogService auditLogService;
    private final NotificationService notificationService;
    private final PayoutProperties payoutProperties;
    private final RefundProperties refundProperties;

    @Transactional(readOnly = true)
    public EarningsResponse summary(String actorEmail) {
        Long instructorId = permissionService.requireActor(actorEmail).getId();
        Map<String, Unpaid> unpaid = revenueEntryRepository.sumUnpaid(instructorId, LocalDateTime.now()).stream()
                .collect(Collectors.toMap(Unpaid::currency, Function.identity()));
        Map<String, Map<PayoutStatus, BigDecimal>> payouts =
                PayoutService.payoutTotals(payoutRepository.sumByStatus(instructorId));
        TreeSet<String> currencies = new TreeSet<>(unpaid.keySet());
        currencies.addAll(payouts.keySet());
        List<EarningsResponse.Balance> balances = currencies.stream()
                .map(currency -> toBalance(currency, unpaid.get(currency), payouts.getOrDefault(currency, Map.of())))
                .toList();
        return new EarningsResponse(balances, payoutProperties.platformFeePercent(),
                payoutProperties.gatewayFeePercent(), payoutProperties.taxPercent(),
                refundProperties.window().toDays(), LocalDate.now().withDayOfMonth(1).plusMonths(1),
                instructorProfileRepository.findByUserId(instructorId).map(this::toAccount).orElse(null));
    }

    @Transactional(readOnly = true)
    public PageResponse<RevenueEntryResponse> entries(String actorEmail, int page, int size) {
        Long instructorId = permissionService.requireActor(actorEmail).getId();
        return PageResponse.from(revenueEntryRepository
                .findByInstructorIdOrderByIdDesc(instructorId, PayoutService.page(page, size, Sort.unsorted()))
                .map(RevenueEntryResponse::from));
    }

    @Transactional(readOnly = true)
    public PageResponse<PayoutResponse> payouts(String actorEmail, int page, int size) {
        Long instructorId = permissionService.requireActor(actorEmail).getId();
        return PageResponse.from(payoutRepository
                .findByInstructorIdOrderByIdDesc(instructorId, PayoutService.page(page, size, Sort.unsorted()))
                .map(PayoutResponse::from));
    }

    /** Money follows this account, so the change is logged and the instructor is told about it. */
    @Transactional
    public PayoutAccountResponse updateAccount(PayoutAccountRequest request, String actorEmail, String ipAddress) {
        User actor = permissionService.requireActor(actorEmail);
        InstructorProfile profile = instructorProfileRepository.findWithLockByUserId(actor.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Instructor application not found"));
        String previousEnding = ending(profile.getPayoutAccount());
        profile.setPayoutMethod(request.getBankName().trim());
        profile.setPayoutAccount(request.getAccountNumber().replaceAll("\\s", ""));
        profile.setPayoutAccountHolder(request.getAccountHolder().trim());
        profile.setPayoutAccountUpdatedAt(LocalDateTime.now());

        String ending = ending(profile.getPayoutAccount());
        auditLogService.log(actorEmail, "INSTRUCTOR", actor.getId(), "UPDATE_PAYOUT_ACCOUNT",
                previousEnding == null ? null : auditLogService.toJson(Map.of("accountEnding", previousEnding)),
                auditLogService.toJson(Map.of("accountEnding", ending)), ipAddress, null);
        notificationService.createNotification(actor.getId(), NotificationType.PAYOUT_ACCOUNT_CHANGED,
                "Tài khoản nhận tiền đã thay đổi",
                "Thu nhập của bạn sẽ được chuyển tới tài khoản có số cuối " + ending
                        + ". Nếu không phải bạn thay đổi, hãy đổi mật khẩu và báo cho Skillora ngay.",
                Map.of("accountEnding", ending));
        return toAccount(profile);
    }

    static String ending(String accountNumber) {
        return accountNumber == null ? null : accountNumber.substring(Math.max(0, accountNumber.length() - 4));
    }

    private EarningsResponse.Balance toBalance(
            String currency, Unpaid unpaid, Map<PayoutStatus, BigDecimal> payouts) {
        BigDecimal zero = BigDecimal.ZERO;
        return new EarningsResponse.Balance(currency,
                unpaid == null ? zero : unpaid.inRefundWindow(),
                unpaid == null ? zero : unpaid.ready(),
                payouts.getOrDefault(PayoutStatus.PENDING, zero)
                        .add(payouts.getOrDefault(PayoutStatus.APPROVED, zero)),
                payouts.getOrDefault(PayoutStatus.PAID, zero));
    }

    private PayoutAccountResponse toAccount(InstructorProfile profile) {
        return profile.getPayoutAccount() == null ? null : new PayoutAccountResponse(profile.getPayoutMethod(),
                ending(profile.getPayoutAccount()), profile.getPayoutAccountHolder(),
                profile.getPayoutAccountUpdatedAt());
    }
}
