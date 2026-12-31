package com.example.skillora_platform.notification.listener;

import java.text.NumberFormat;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import com.example.skillora_platform.commerce.entity.Refund;
import com.example.skillora_platform.commerce.repository.RefundRepository;
import com.example.skillora_platform.notification.entity.NotificationType;
import com.example.skillora_platform.notification.event.RefundUpdatedEvent;
import com.example.skillora_platform.notification.service.NotificationService;

import lombok.RequiredArgsConstructor;

@Component
@RequiredArgsConstructor
public class RefundNotificationListener {

    private static final Locale VIETNAMESE = Locale.forLanguageTag("vi-VN");

    private final RefundRepository refundRepository;
    private final NotificationService notificationService;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onRefundUpdated(RefundUpdatedEvent event) {
        Refund refund = refundRepository.findById(event.refundId()).orElse(null);
        if (refund == null) {
            return;
        }
        String order = "đơn hàng #" + refund.getOrder().getId();
        String money = NumberFormat.getInstance(VIETNAMESE).format(refund.getAmount()) + " " + refund.getCurrency();
        switch (refund.getStatus()) {
            case REQUESTED -> notify(refund, NotificationType.REFUND_REQUESTED, "Đã nhận yêu cầu hoàn tiền",
                    "Yêu cầu hoàn " + money + " của " + order + " đang chờ duyệt.");
            case APPROVED -> notify(refund, NotificationType.REFUND_APPROVED, "Bạn sẽ được hoàn tiền",
                    approvedMessage(refund, order, money));
            case REJECTED -> notify(refund, NotificationType.REFUND_REJECTED, "Yêu cầu hoàn tiền không được duyệt",
                    "Yêu cầu hoàn tiền của " + order + " không được duyệt. Lý do: " + refund.getAdminNote());
            case COMPLETED -> notify(refund, NotificationType.REFUND_COMPLETED, "Đã hoàn tiền",
                    "Skillora đã hoàn " + money + " của " + order + " về phương thức thanh toán ban đầu.");
        }
    }

    private String approvedMessage(Refund refund, String order, String money) {
        String ending = " Skillora sẽ hoàn " + money + " về phương thức thanh toán ban đầu.";
        return switch (refund.getReason()) {
            case PAID_AFTER_CLOSED -> "Chúng tôi nhận được tiền sau khi " + order + " đã đóng." + ending;
            case DUPLICATE_PAYMENT -> "Bạn đã thanh toán trùng ở " + order + "." + ending;
            case CHANGE_OF_MIND, COURSE_REMOVED -> "Hoàn tiền cho khóa \"" + refund.getOrderItem().getCourseTitleSnapshot()
                    + "\" ở " + order + " đã được duyệt; quyền học khóa này đã kết thúc." + ending;
        };
    }

    private void notify(Refund refund, NotificationType type, String title, String content) {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("refundId", refund.getId());
        data.put("orderId", refund.getOrder().getId());
        notificationService.createNotification(refund.getOrder().getUser().getId(), type, title, content, data);
    }
}
