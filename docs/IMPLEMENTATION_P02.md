# P02: xác minh email và duyệt giảng viên

Bản đầu tiên, ngày 31/12/2026. Phần chính sách dưới đây là giả định để chủ sản phẩm xác nhận ở P01.

## Hiện trạng trước khi sửa

- `AuthService.register` gán ngay vai trò `INSTRUCTOR` cho người tự đăng ký. Không có bước nào gửi hoặc xác nhận email.
- `users.email_verified` và `instructor_profiles.verified` chỉ được ghi và hiển thị, không chặn quyền nào. Admin vẫn phải duyệt từng khóa học, nhưng không có bước duyệt con người.

## Quyền theo trạng thái

| Trạng thái giảng viên | Soạn nháp | Gửi duyệt khóa/phiên bản | Bán và nhận học viên mới |
|---|---|---|---|
| Chưa xác minh email | Có | Không | Không, trừ người đã được duyệt từ trước V9 |
| `PENDING` | Có | Không | Không |
| `APPROVED` | Có | Có | Có |
| `REJECTED` (sửa hồ sơ và gửi lại được) | Có | Không | Không |
| `SUSPENDED` | Có | Không | Không; học viên cũ vẫn học |

- Admin chỉ duyệt được người đã xác minh email. Từ chối và tạm ngưng bắt buộc có lý do. Mỗi quyết định có audit log và thông báo cho giảng viên.
- Điều kiện gửi duyệt được kiểm tra lại khi admin duyệt khóa học hoặc phiên bản, theo chủ khóa học chứ không theo người bấm nút.
- Điều kiện bán được kiểm tra ở catalog, giỏ hàng, checkout, ghi danh miễn phí và lúc tạo giao dịch thanh toán. Callback của giao dịch đã tạo vẫn được ghi nhận, để người đã trả tiền không mất quyền học.
- Khóa học do admin sở hữu không cần duyệt giảng viên.
- Học viên chưa xác minh email vẫn học và mua được; giao diện chỉ nhắc xác minh.

## Xác minh email

- Token ngẫu nhiên 256 bit, chỉ lưu hash SHA-256, sống 24 giờ, dùng một lần. Gửi lại làm link cũ mất hiệu lực, cách nhau tối thiểu 1 phút.
- Token sai, đã dùng và hết hạn trả cùng một lỗi. Gửi lại yêu cầu đăng nhập nên không dò được email của người khác.
- Trang `/verify-email` đợi người dùng bấm nút, để bộ quét link của hộp thư không dùng mất token.
- Lỗi SMTP không làm hỏng đăng ký. Profile `dev`/`test` trả token trong response gửi lại để thử khi không có hộp thư; `prod` không trả.
- Đăng nhập Google vào một tài khoản chưa xác minh sẽ hủy mật khẩu và phiên cũ, vì người đăng ký trước chưa chứng minh sở hữu email.

Cấu hình tùy chọn: `EMAIL_VERIFICATION_URL` (mặc định theo `FRONTEND_URL`), `EMAIL_VERIFICATION_TTL`, `EMAIL_VERIFICATION_RESEND_COOLDOWN`, `RATE_LIMIT_EMAIL_VERIFICATION`.

## Migration V9

V7 và V8 dành cho PR 3 và PR 2. PR này phải merge sau cả hai: Flyway không chạy migration có số nhỏ hơn số đã áp dụng.

- Thêm bảng `email_verification_tokens` và các cột duyệt trong `instructor_profiles`.
- Giảng viên cũ được chuyển sang `APPROVED` nếu `verified = true` hoặc từng có khóa học được xuất bản. Những người còn lại là `PENDING`.
- Giảng viên cũ chưa xác minh email vẫn bán tiếp, nhưng phải xác minh trước lần gửi duyệt kế tiếp.

## API

| Method | Đường dẫn | Quyền |
|---|---|---|
| POST | `/api/v1/auth/verify-email` | Công khai |
| POST | `/api/v1/auth/verify-email/resend` | Đã đăng nhập |
| GET, PUT | `/api/v1/instructors/me/application` | Giảng viên |
| GET | `/api/v1/admin/instructors?status=` | Admin |
| PATCH | `/api/v1/admin/instructors/{userId}/approve`, `/reject`, `/suspend` | Admin |

## Còn lại

- `POST /auth/register` vẫn trả 409 khi email đã tồn tại, nên vẫn dò được email qua form đăng ký. Đóng lỗ này phải đổi luồng đăng ký (không cấp phiên ngay).
- Proxy Next không chuyển IP người dùng xuống backend, nên giới hạn theo IP đang tính chung cho mọi người dùng web. Giới hạn 1 phút khi gửi lại tính theo tài khoản nên không bị ảnh hưởng.
- Học viên có sẵn và người đăng nhập bằng Google chưa có đường nộp hồ sơ giảng viên.
- Khóa tài khoản (`BANNED`) một giảng viên chưa tự ngừng bán khóa học; dùng tạm ngưng cho việc đó.
- Chưa gửi qua SMTP thật; thuộc P11.
