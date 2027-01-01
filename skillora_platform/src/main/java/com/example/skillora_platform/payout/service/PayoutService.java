package com.example.skillora_platform.payout.service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.skillora_platform.admin.service.AuditLogService;
import com.example.skillora_platform.commerce.entity.OrderStatus;
import com.example.skillora_platform.commerce.entity.RefundStatus;
import com.example.skillora_platform.commerce.repository.OrderItemRepository;
import com.example.skillora_platform.commerce.repository.OrderItemRepository.CurrencyTotal;
import com.example.skillora_platform.commerce.repository.RefundRepository;
import com.example.skillora_platform.common.Constants;
import com.example.skillora_platform.common.PageResponse;
import com.example.skillora_platform.course.service.CoursePermissionService;
import com.example.skillora_platform.exception.BusinessException;
import com.example.skillora_platform.exception.ResourceNotFoundException;
import com.example.skillora_platform.notification.event.PayoutUpdatedEvent;
import com.example.skillora_platform.payout.dto.AdminPayoutResponse;
import com.example.skillora_platform.payout.dto.PayoutReportResponse;
import com.example.skillora_platform.payout.dto.PayoutResponse;
import com.example.skillora_platform.payout.dto.RevenueEntryResponse;
import com.example.skillora_platform.payout.entity.InstructorPayout;
import com.example.skillora_platform.payout.entity.PayoutStatus;
import com.example.skillora_platform.payout.repository.InstructorPayoutRepository;
import com.example.skillora_platform.payout.repository.RevenueEntryRepository;
import com.example.skillora_platform.user.entity.InstructorProfile;
import com.example.skillora_platform.user.entity.User;
import com.example.skillora_platform.user.repository.InstructorProfileRepository;

import lombok.RequiredArgsConstructor;

/** Admin decisions on closed months. An admin sends the money at the bank; this only records it. */
@Service
@RequiredArgsConstructor
public class PayoutService {

    private final InstructorPayoutRepository payoutRepository;
    private final RevenueEntryRepository revenueEntryRepository;
    private final InstructorProfileRepository instructorProfileRepository;
    private final OrderItemRepository orderItemRepository;
    private final RefundRepository refundRepository;
    private final CoursePermissionService permissionService;
    private final AuditLogService auditLogService;
    private final ApplicationEventPublisher eventPublisher;

    @Transactional(readOnly = true)
    public PageResponse<AdminPayoutResponse> list(PayoutStatus status, int page, int size) {
        // Open work is a queue, so the longest wait comes first; history shows the latest first.
        Sort sort = Sort.by(status == PayoutStatus.PAID ? Sort.Direction.DESC : Sort.Direction.ASC, "id");
        Page<InstructorPayout> payouts = payoutRepository.findByStatus(status, page(page, size, sort));
        Map<Long, InstructorProfile> profiles = instructorProfileRepository
                .findByUserIdIn(payouts.stream().map(payout -> payout.getInstructor().getId()).toList()).stream()
                .collect(Collectors.toMap(profile -> profile.getUser().getId(), Function.identity()));
        return PageResponse.from(payouts.map(payout ->
                toResponse(payout, profiles.get(payout.getInstructor().getId()))));
    }

    @Transactional(readOnly = true)
    public PageResponse<RevenueEntryResponse> entries(Long payoutId, int page, int size) {
        return PageResponse.from(revenueEntryRepository
                .findByPayoutIdOrderByIdAsc(payoutId, page(page, size, Sort.unsorted()))
                .map(RevenueEntryResponse::from));
    }

    @Transactional
    public AdminPayoutResponse approve(Long payoutId, String adminEmail, String ipAddress) {
        InstructorPayout payout = lock(payoutId, PayoutStatus.PENDING);
        InstructorProfile profile = findProfile(payout);
        AdminPayoutResponse.Payee payee = currentPayee(profile);
        if (payee == null) {
            throw new BusinessException("The instructor has not entered a payout account yet", HttpStatus.CONFLICT);
        }
        if (revenueEntryRepository.sumNetByPayoutId(payoutId).compareTo(payout.getAmount()) != 0) {
            throw new BusinessException("This payout does not match its ledger lines. Do not pay it before a check",
                    HttpStatus.CONFLICT);
        }
        payout.setStatus(PayoutStatus.APPROVED);
        payout.setPayeeBank(payee.bankName());
        payout.setPayeeAccount(payee.accountNumber());
        payout.setPayeeHolder(payee.accountHolder());
        payout.setApprovedBy(permissionService.requireActor(adminEmail));
        payout.setApprovedAt(LocalDateTime.now());
        payout.setReturnedReason(null);
        return finish(payout, profile, "APPROVE_PAYOUT", PayoutStatus.PENDING, adminEmail, ipAddress);
    }

    /** For a transfer that did not go through. The next approval takes the account the instructor has then. */
    @Transactional
    public AdminPayoutResponse returnToPending(Long payoutId, String reason, String adminEmail, String ipAddress) {
        InstructorPayout payout = lock(payoutId, PayoutStatus.APPROVED);
        payout.setStatus(PayoutStatus.PENDING);
        payout.setReturnedReason(reason.trim());
        payout.setPayeeBank(null);
        payout.setPayeeAccount(null);
        payout.setPayeeHolder(null);
        payout.setApprovedBy(null);
        payout.setApprovedAt(null);
        return finish(payout, findProfile(payout), "RETURN_PAYOUT", PayoutStatus.APPROVED, adminEmail, ipAddress);
    }

    /** Records that an admin sent the money. */
    @Transactional
    public AdminPayoutResponse complete(Long payoutId, String reference, String adminEmail, String ipAddress) {
        InstructorPayout payout = lock(payoutId, PayoutStatus.APPROVED);
        payout.setStatus(PayoutStatus.PAID);
        payout.setTransferReference(reference.trim());
        payout.setPaidBy(permissionService.requireActor(adminEmail));
        payout.setPaidAt(LocalDateTime.now());
        return finish(payout, findProfile(payout), "COMPLETE_PAYOUT", PayoutStatus.APPROVED, adminEmail, ipAddress);
    }

    /** Compares three sources that must agree: orders with their refunds, the ledger, and the payouts. */
    @Transactional(readOnly = true)
    public List<PayoutReportResponse> report() {
        Map<String, BigDecimal> kept = totals(orderItemRepository.sumFinalPriceByCurrency(
                List.of(OrderStatus.PAID, OrderStatus.PARTIALLY_REFUNDED, OrderStatus.REFUNDED)));
        totals(refundRepository.sumItemRefundsByCurrency(List.of(RefundStatus.APPROVED, RefundStatus.COMPLETED)))
                .forEach((currency, amount) -> kept.merge(currency, amount.negate(), BigDecimal::add));
        Map<String, RevenueEntryRepository.Shares> ledger = revenueEntryRepository.sumShares().stream()
                .collect(Collectors.toMap(RevenueEntryRepository.Shares::currency, Function.identity()));
        Map<String, Map<PayoutStatus, BigDecimal>> payouts = payoutTotals(payoutRepository.sumByStatus(null));

        return kept.keySet().stream().sorted().map(currency -> {
            BigDecimal zero = BigDecimal.ZERO;
            RevenueEntryRepository.Shares shares = ledger.getOrDefault(currency,
                    new RevenueEntryRepository.Shares(currency, zero, zero, zero, zero, zero, zero));
            Map<PayoutStatus, BigDecimal> byStatus = payouts.getOrDefault(currency, Map.of());
            BigDecimal closed = byStatus.values().stream().reduce(zero, BigDecimal::add);
            return new PayoutReportResponse(currency, shares.gross(), shares.platformFee(), shares.gatewayFee(),
                    shares.tax(), shares.net(), shares.net().subtract(shares.netInPayouts()),
                    byStatus.getOrDefault(PayoutStatus.PENDING, zero),
                    byStatus.getOrDefault(PayoutStatus.APPROVED, zero),
                    byStatus.getOrDefault(PayoutStatus.PAID, zero),
                    kept.get(currency).subtract(shares.gross()), closed.subtract(shares.netInPayouts()));
        }).toList();
    }

    static Map<String, Map<PayoutStatus, BigDecimal>> payoutTotals(
            List<InstructorPayoutRepository.StatusTotal> totals) {
        return totals.stream().collect(Collectors.groupingBy(InstructorPayoutRepository.StatusTotal::currency,
                Collectors.toMap(InstructorPayoutRepository.StatusTotal::status,
                        InstructorPayoutRepository.StatusTotal::amount)));
    }

    static PageRequest page(int page, int size, Sort sort) {
        return PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), Constants.MAX_PAGE_SIZE), sort);
    }

    private Map<String, BigDecimal> totals(List<CurrencyTotal> rows) {
        return rows.stream().collect(Collectors.toMap(CurrencyTotal::currency, CurrencyTotal::amount,
                BigDecimal::add, LinkedHashMap::new));
    }

    /** The lock and the status check together keep two admins from paying the same month twice. */
    private InstructorPayout lock(Long payoutId, PayoutStatus expected) {
        InstructorPayout payout = payoutRepository.findWithLockById(payoutId)
                .orElseThrow(() -> new ResourceNotFoundException("Payout not found with id: " + payoutId));
        if (payout.getStatus() != expected) {
            throw new BusinessException("This payout must be " + expected + ", current: " + payout.getStatus(),
                    HttpStatus.CONFLICT);
        }
        return payout;
    }

    private InstructorProfile findProfile(InstructorPayout payout) {
        return instructorProfileRepository.findByUserId(payout.getInstructor().getId()).orElse(null);
    }

    private AdminPayoutResponse finish(InstructorPayout payout, InstructorProfile profile, String action,
            PayoutStatus previous, String adminEmail, String ipAddress) {
        Map<String, Object> values = new LinkedHashMap<>();
        values.put("status", payout.getStatus());
        values.put("instructorId", payout.getInstructor().getId());
        values.put("period", payout.getPeriodStart().toString());
        values.put("amount", payout.getAmount());
        values.put("accountEnding", InstructorEarningsService.ending(payout.getPayeeAccount()));
        values.put("reason", payout.getReturnedReason());
        values.put("reference", payout.getTransferReference());
        values.values().removeIf(Objects::isNull);
        auditLogService.log(adminEmail, "PAYOUT", payout.getId(), action,
                auditLogService.toJson(Map.of("status", previous)), auditLogService.toJson(values), ipAddress, null);
        eventPublisher.publishEvent(new PayoutUpdatedEvent(payout.getId()));
        return toResponse(payout, profile);
    }

    private AdminPayoutResponse toResponse(InstructorPayout payout, InstructorProfile profile) {
        User instructor = payout.getInstructor();
        AdminPayoutResponse.Payee payee = payout.getStatus() == PayoutStatus.PENDING
                ? currentPayee(profile)
                : new AdminPayoutResponse.Payee(
                        payout.getPayeeBank(), payout.getPayeeAccount(), payout.getPayeeHolder());
        return new AdminPayoutResponse(PayoutResponse.from(payout), instructor.getId(), instructor.getFullName(),
                instructor.getEmail(), instructor.getStatus(), profile == null ? null : profile.getReviewStatus(),
                payee, profile == null ? null : profile.getPayoutAccountUpdatedAt());
    }

    private AdminPayoutResponse.Payee currentPayee(InstructorProfile profile) {
        if (profile == null || isBlank(profile.getPayoutMethod()) || isBlank(profile.getPayoutAccount())
                || isBlank(profile.getPayoutAccountHolder())) {
            return null;
        }
        return new AdminPayoutResponse.Payee(
                profile.getPayoutMethod(), profile.getPayoutAccount(), profile.getPayoutAccountHolder());
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
