package com.example.skillora_platform.notification.listener;

import java.util.Map;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import com.example.skillora_platform.notification.entity.NotificationType;
import com.example.skillora_platform.notification.service.NotificationService;
import com.example.skillora_platform.user.event.InstructorReviewedEvent;

import lombok.RequiredArgsConstructor;

@Component
@RequiredArgsConstructor
public class InstructorNotificationListener {

    private final NotificationService notificationService;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onInstructorReviewed(InstructorReviewedEvent event) {
        Map<String, Object> data = Map.of("status", event.status().name());
        switch (event.status()) {
            case APPROVED -> notificationService.createNotification(event.userId(),
                    NotificationType.INSTRUCTOR_APPROVED, "Hồ sơ giảng viên đã được duyệt",
                    "Bạn có thể gửi khóa học để xét duyệt và mở bán.", data);
            case REJECTED -> notificationService.createNotification(event.userId(),
                    NotificationType.INSTRUCTOR_REJECTED, "Hồ sơ giảng viên chưa được duyệt",
                    "Bạn có thể cập nhật hồ sơ và gửi lại. Lý do: " + event.reason(), data);
            case SUSPENDED -> notificationService.createNotification(event.userId(),
                    NotificationType.INSTRUCTOR_SUSPENDED, "Quyền giảng viên đã bị tạm ngưng",
                    "Khóa học của bạn tạm ngừng bán; học viên hiện có vẫn học tiếp. Lý do: " + event.reason(),
                    data);
            default -> { }
        }
    }
}
