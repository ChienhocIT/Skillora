# P08: hoàn tiền và tiền đến sau khi đơn đóng

Bản đầu tiên, ngày 31/12/2026, theo [chính sách đã chốt](https://claude.ai/artifact/964t8k5NnUi3mzLxgmL1qL).

## Skillora không tự chuyển tiền

Hệ thống ghi nhận, duyệt và theo dõi khoản hoàn. Admin hoàn tiền trên cổng quản lý của VNPay hoặc MoMo, rồi nhập mã giao dịch hoàn vào trang `/admin/refunds`. Chưa gọi API hoàn tiền của cổng nào, vì chưa có tài khoản merchant để thử.

## Trạng thái

| Trạng thái | Ý nghĩa |
|---|---|
| `REQUESTED` | Học viên đã gửi yêu cầu, chờ admin duyệt |
| `APPROVED` | Đã nợ khách, chờ admin chuyển tiền |
| `COMPLETED` | Admin đã nhập mã giao dịch hoàn |
| `REJECTED` | Không duyệt, có lý do; học viên có thể gửi lại nếu còn đủ điều kiện |

| Lý do | Ai tạo | Bắt đầu ở |
|---|---|---|
| `CHANGE_OF_MIND` | Học viên, trong 7 ngày và mở tối đa 20% số bài | `REQUESTED` |
| `COURSE_REMOVED` | Học viên khi khóa bị xóa (khóa lưu trữ vẫn học được nên theo giới hạn thông thường); hoặc admin tạo từ mã đơn, cho mọi khóa bị lỗi | `REQUESTED`, hoặc `APPROVED` nếu admin tạo |
| `PAID_AFTER_CLOSED` | Hệ thống, khi tiền về sau khi đơn đã hủy hoặc hết hạn | `APPROVED` |
| `DUPLICATE_PAYMENT` | Hệ thống, khi một đơn bị trả hai lần, hoặc hai đơn cùng mua một khóa | `APPROVED` |

## Quy tắc

- Hoàn theo từng khóa, đúng `final_price` của dòng đơn. Phần giảm giá VND giờ được chia thành số nguyên cho từng khóa, để số tiền hoàn chuyển được.
- "Tiến độ" là số bài đã mở, không phải số bài đã hoàn thành. Trình phát video không báo thời lượng đã xem, nên người xem hết khóa mà không bấm hoàn thành vẫn là 0%. Server ghi lại khi học viên mở bài. Bài xem thử miễn phí không tính. Khóa ngắn luôn được mở 1 bài.
- Khóa vẫn mở trong lúc chờ duyệt. Nếu học viên học tiếp quá mức cho phép, trang admin báo rõ để admin quyết định.
- Các bài đã mở trước bản này không được ghi lại.
- Quyền học kết thúc và chứng chỉ bị thu hồi ngay khi duyệt, không đợi chuyển tiền xong.
- Mua lại dùng lại bản ghi đăng ký cũ và giữ tiến độ. Chứng chỉ được cấp mã mới. Lần mua lại không được hoàn vì đổi ý.
- Đơn chuyển sang `PARTIALLY_REFUNDED` hoặc `REFUNDED` khi tiền đã chuyển. Đơn đã hoàn vẫn tính là đã dùng mã giảm giá.
- Doanh thu trên trang admin đã trừ các khoản hoàn `COMPLETED`.

## Chống hoàn trùng

`refunds.active_key` là duy nhất theo dòng đơn hoặc giao dịch, chỉ bị xóa khi từ chối. Mọi thao tác khóa đơn trước rồi mới khóa khoản hoàn. Mỗi quyết định của admin có audit log, và học viên nhận thông báo ở từng bước.

## Migration V10

Tạo bảng `refunds`. Các đơn đã gắn `payment_review_reason` từ V8 được chuyển thành khoản nợ `APPROVED`: mọi giao dịch `SUCCESS`, trừ giao dịch đã thanh toán cho đơn.

## API

| Method | Đường dẫn | Quyền |
|---|---|---|
| POST | `/api/v1/orders/{id}/items/{itemId}/refund-requests` | Chủ đơn |
| GET | `/api/v1/orders/{id}` có thêm `refunds` và `items[].refundEligibility` | Chủ đơn |
| GET, POST | `/api/v1/admin/refunds` | Admin |
| GET | `/api/v1/admin/refunds/orders/{orderId}` | Admin |
| PATCH | `/api/v1/admin/refunds/{id}/approve`, `/reject`, `/complete` | Admin |

Cấu hình tùy chọn: `REFUND_WINDOW` (mặc định `P7D`), `REFUND_MAX_PROGRESS_PERCENT` (mặc định `20`).

## Còn lại

- Gọi API hoàn tiền của VNPay/MoMo và đối soát tự động, sau khi có tài khoản merchant. MoMo chỉ hoàn từ 1.000đ, hoặc 10.000đ với thẻ ATM nội địa.
- Khi gỡ một khóa có nhiều học viên, admin phải tạo hoàn tiền từng đơn, hoặc học viên tự gửi yêu cầu.
- Trang điều khoản chưa nêu chính sách hoàn tiền; cần pháp lý soát trước.
- Số dư giảng viên được trừ ngay khi duyệt hoàn, xem [P10](IMPLEMENTATION_P10.md).
