package com.example.skillora_platform.notification.listener;

import java.text.NumberFormat;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.Map;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import com.example.skillora_platform.notification.entity.NotificationType;
import com.example.skillora_platform.notification.event.PayoutUpdatedEvent;
import com.example.skillora_platform.notification.service.NotificationService;
import com.example.skillora_platform.payout.entity.InstructorPayout;
import com.example.skillora_platform.payout.repository.InstructorPayoutRepository;

import lombok.RequiredArgsConstructor;

@Component
@RequiredArgsConstructor
public class PayoutNotificationListener {

    private static final Locale VIETNAMESE = Locale.forLanguageTag("vi-VN");
    private static final DateTimeFormatter MONTH = DateTimeFormatter.ofPattern("MM/yyyy");

    private final InstructorPayoutRepository payoutRepository;
    private final NotificationService notificationService;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onPayoutUpdated(PayoutUpdatedEvent event) {
        InstructorPayout payout = payoutRepository.findById(event.payoutId()).orElse(null);
        if (payout == null) {
            return;
        }
        String month = "tháng " + MONTH.format(payout.getPeriodStart());
        String money = NumberFormat.getInstance(VIETNAMESE).format(payout.getAmount()) + " " + payout.getCurrency();
        switch (payout.getStatus()) {
            case PENDING -> {
                if (payout.getReturnedReason() == null) {
                    notify(payout, NotificationType.PAYOUT_CREATED, "Đã chốt thu nhập " + month,
                            "Bạn có " + money + " đang chờ duyệt chi. Hãy kiểm tra tài khoản nhận tiền.");
                } else {
                    notify(payout, NotificationType.PAYOUT_RETURNED, "Chưa chuyển được thu nhập " + month,
                            "Hãy kiểm tra tài khoản nhận tiền. Lý do: " + payout.getReturnedReason());
                }
            }
            // Nothing for the instructor to do until the money has been sent.
            case APPROVED -> { }
            case PAID -> notify(payout, NotificationType.PAYOUT_PAID, "Đã chuyển thu nhập " + month,
                    "Skillora đã chuyển " + money + ". Mã giao dịch: " + payout.getTransferReference());
        }
    }

    private void notify(InstructorPayout payout, NotificationType type, String title, String content) {
        notificationService.createNotification(payout.getInstructor().getId(), type, title, content,
                Map.of("payoutId", payout.getId()));
    }
}
