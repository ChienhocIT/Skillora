# Skillora: rà soát kiến trúc, logic và tiến độ (31/12/2026)

Mốc mã nguồn: `main@c2a4b5b`. Các mục 1–5 mô tả code tại mốc này, trước khi sửa.

> **Cập nhật 01/01/2027: đã sửa cả 19 lỗi.** Lỗi 1–17 có test đi kèm. Xem [mục 8](#8-đã-sửa-ngày-01012027). Trạng thái dự án: [IMPLEMENTATION_STATUS.md](../IMPLEMENTATION_STATUS.md).

## 1. Kết luận

- Nền tảng tốt: phân module rõ, luồng tiền có khóa và chống trùng, test nhiều, CI của `main` xanh.
- **Chưa nên mở bán thật.** Có 10 lỗi phải sửa trước (mục 4). Phần lớn là sửa nhỏ.
- Ba khối lớn còn thiếu so với phạm vi đã chốt: đối soát thanh toán (P07), sổ chia tiền giảng viên (P10), phiên bản giáo trình (P05).
- Chưa có nhà cung cấp thật nào được nghiệm thu: VNPay, MoMo, Bunny, SMTP, Google, Gemini. Chưa có staging.

## 2. Kiến trúc

```
Trình duyệt → Nginx ─┬→ Next.js 16 (giao diện + proxy /api/backend, giữ token trong cookie httpOnly)
                     │        └→ Spring Boot (gọi thẳng trong mạng nội bộ)
                     └→ Spring Boot 3.5 / Java 17 (/api/v1: callback thanh toán, webhook)
                              ├→ MySQL (Flyway V1–V10)   ├→ Redis (cache danh mục)
                              └→ VNPay, MoMo, Bunny, Gemini, SMTP, Google
```

Backend là một ứng dụng duy nhất chia module. 10 module nghiệp vụ, 121 endpoint, 46 bảng. Frontend có 38 trang.

| Module | Dòng code | Nhận xét |
|---|---:|---|
| course | 4.431 | Lớn nhất. Phụ thuộc hai chiều với enrollment, quiz, assignment |
| commerce | 3.676 | Chặt chẽ nhất: khóa đơn trước, rồi mới khóa giao dịch, hoàn tiền, coupon |
| user | 2.604 | Đăng nhập, xác minh email, duyệt giảng viên |
| admin | 1.918 | Duyệt khóa, hoàn tiền, thống kê, audit log |
| quiz | 1.651 | Có hạn giờ phía server, chống nộp trùng |
| enrollment | 1.228 | Tiến độ, điều kiện chứng chỉ, cấp và thu quyền học |
| notification, assignment, chat, review | 3.373 | Gọn, tách bằng sự kiện sau commit |

**Điểm mạnh nên giữ**

- Tiền đến muộn hoặc trả hai lần luôn được ghi thành khoản nợ khách, không bị mất.
- Token refresh, reset, xác minh email và mã OAuth chỉ lưu dạng hash.
- Kết quả thanh toán trên giao diện lấy từ API đơn hàng, không tin tham số trên URL.
- Quyền được kiểm tra ở backend. Chặn trang ở Next chỉ để tiện dùng.

**Điểm yếu về cấu trúc**

- Luật "được sửa khóa này không" bị chép ở 4 service, còn quiz và assignment thì không có. Đây là gốc của lỗi 2.
- Rate limit, SSE và gộp refresh nằm trong bộ nhớ một tiến trình. Chạy một instance thì ổn, chưa chạy được nhiều bản.
- `course-builder.tsx` (1.873 dòng) gộp chương, bài, video, tài nguyên, quiz, assignment và phiên bản. `admin-pages.tsx` (1.249 dòng) cũng gộp nhiều màn hình.

Không cần tách microservice. Kiến trúc hiện tại hợp với quy mô ra mắt.

## 3. Tiến độ

### Đã triển khai

| Nhóm | Đã có |
|---|---|
| Tài khoản | Đăng ký, đăng nhập JWT, refresh xoay vòng, quên mật khẩu, xác minh email, Google OAuth (tắt mặc định), 3 vai trò |
| Giảng viên | Nộp hồ sơ, admin duyệt / từ chối / tạm ngưng, chặn bán khi chưa duyệt |
| Khóa học | Danh mục, tìm kiếm, soạn chương và bài (TEXT, VIDEO, QUIZ, ASSIGNMENT), gửi duyệt, hàng đợi duyệt, phiên bản thông tin khóa |
| Học tập | Ghi danh, tiến độ, quiz có giờ và giới hạn lượt, bài tập chấm Đạt / Chưa đạt, mã chứng chỉ |
| Thương mại | Wishlist, giỏ, coupon có hạn mức tổng và theo người, đơn chờ tự hết hạn, VNPay, MoMo |
| Hoàn tiền | Yêu cầu, duyệt, ghi nhận chuyển tiền, thu quyền học, thu chứng chỉ, audit |
| Tương tác | Đánh giá, thông báo SSE, chat AI theo khóa học |
| Vận hành | Docker 6 dịch vụ, CI, cấu hình TLS và Vercel, health check |

### Đối chiếu kế hoạch P01–P15

| Ticket | Trạng thái | Còn lại |
|---|---|---|
| P01 Chính sách | Một phần | Đã chốt hoàn tiền và điều kiện chứng chỉ. Còn hoa hồng, phí, thuế, kỳ trả; xác nhận luật duyệt giảng viên |
| P02 Xác minh email, giảng viên | Bản đầu xong | Học viên cũ chưa nộp được hồ sơ giảng viên; dò được email qua form đăng ký |
| P03 Quiz | **Xong** | Giữ test |
| P04 Chứng chỉ | Một phần | PDF, tra cứu mã công khai, admin thu hồi, tính lại dữ liệu cũ |
| P05 Phiên bản giáo trình | Mới có vỏ | Phiên bản chỉ đổi tên, mô tả, ảnh. Giảng viên **không sửa được bài học** của khóa đang bán |
| P06 Upload file | Chưa | Mới có mã Bunny, chưa thử thật; tài liệu và bài nộp chỉ là link |
| P07 Vòng đời thanh toán | Phần lớn | Đối soát, sandbox thật (lỗi 6) |
| P08 Hoàn tiền | Bản đầu xong | API hoàn tiền của cổng, hoàn hàng loạt khi gỡ khóa |
| P09 Coupon | **Xong** | Sửa lỗi 1 |
| P10 Chia tiền giảng viên | **Chưa bắt đầu** | Toàn bộ: sổ bút toán, kỳ chốt, duyệt trả |
| P11 SMTP, OAuth, AI thật | Chưa nghiệm thu | Cần tài khoản thật |
| P12 Bảo mật | Một phần | 71 file tồn từ đợt tháng 10; các lỗi ở mục 4 |
| P13 Staging, backup | Chưa | Có cấu hình mẫu, chưa có máy chủ, chưa thử khôi phục |
| P14 UAT, tải | Chưa | Mới có UAT local |
| P15 Go-live | Chưa | Sau tất cả mục trên |

### Kết quả chạy lại

| Kiểm tra | Kết quả |
|---|---|
| Backend `verify` tại máy (JDK 21, biên dịch mức 17) | 193 test: 139 đạt, 0 lỗi, **54 bỏ qua** vì máy không có quyền Docker |
| Độ phủ (không tính test MySQL) | Lệnh 83,9%, dòng 86,1%, nhánh 59,8% |
| Lint, typecheck, test proxy, build frontend | Đạt |
| `npm audit --omit=dev` | **38 cảnh báo: 3 critical, 20 high** |
| CI GitHub của `main` (31/12) | Đạt cả hai job, có bước bắt buộc test MySQL và E2E giả lập |
| UAT với backend thật, nhà cung cấp thật | Không chạy trong đợt này |

## 4. Lỗi tìm được

Tải giả định: một instance, vài trăm người dùng cùng lúc, có tiền thật. "Tái hiện" nghĩa là đã chạy thử và thấy lỗi. "Đọc code" nghĩa là chưa chạy được.

### Phải sửa

1. **Coupon phần trăm làm MoMo báo lỗi 500** (`CouponService.java:158`, `PaymentService.java:458`). Tái hiện.
   - **Việc này là gì:** Coupon tính giảm giá, rồi tổng đơn được gửi sang cổng thanh toán.
   - **Lỗi:** Giá 199.999đ giảm 15% ra tổng 169.999,15đ. MoMo trả 500, VNPay nhận số tiền có phần lẻ. VND không có số lẻ.
   - **Sửa:** Làm tròn giảm giá về đồng khi tiền tệ là VND, và từ chối giá VND lẻ khi tạo khóa hoặc coupon.
   - **Nếu bỏ qua:** Khách áp mã xong không trả tiền được.

2. **Nội dung đổi được sau khi gửi duyệt** (`LessonService.java:249`, `SectionService.java:123`, `CourseService.java:257`, `LessonVideoService.java:60`). Tái hiện.
   - **Việc này là gì:** Admin duyệt khóa trước khi bán.
   - **Lỗi:** Code chỉ chặn sửa khi khóa đã `PUBLISHED`. Trong lúc chờ duyệt, giảng viên vẫn đổi được bài. Admin duyệt xong thì bài bị tráo lên sóng. Quiz còn thêm được vào khóa **đang bán** mà không qua duyệt.
   - **Sửa:** Một hàm chung trong `CoursePermissionService`: giảng viên chỉ được sửa khi `DRAFT` hoặc `REJECTED`. Thay 4 bản chép, gọi thêm từ quiz và assignment.
   - **Nếu bỏ qua:** Bước duyệt nội dung không có tác dụng.

3. **Giảng viên lưu trữ khóa là mọi học viên đã trả tiền mất quyền học** (`CourseService.java:220`, `LessonService.java:218`). Tái hiện.
   - **Việc này là gì:** Nút lưu trữ để ngừng bán khóa.
   - **Lỗi:** Bài học chỉ mở khi khóa `PUBLISHED`, nên học viên nhận 403 ngay. Không ai đưa khóa trở lại được, kể cả admin. Xóa khóa cũng vậy. Mọi học viên khi đó đủ điều kiện đòi hoàn tiền.
   - **Sửa:** Khóa `ARCHIVED` vẫn cho người đã ghi danh học. Xóa khóa đã có học viên phải do admin làm.
   - **Nếu bỏ qua:** Một cú bấm tạo ra khoản nợ hoàn tiền bằng doanh thu cả khóa.

4. **Toàn bộ người dùng web dùng chung một hạn mức đăng nhập** (`route.ts:88`, `RateLimitFilter.java:108`). Tái hiện việc thiếu IP; con số tính từ cấu hình.
   - **Việc này là gì:** Backend giới hạn số lần gọi theo IP mỗi phút.
   - **Lỗi:** Proxy Next không gửi IP khách, nên backend thấy một IP duy nhất. Cả trang chỉ có 30 lượt đăng nhập và làm mới phiên mỗi phút, 5 lượt quên mật khẩu, 30 câu hỏi AI. Khoảng 450 người dùng đồng thời là hết. Một người thử sai 30 lần mỗi phút là khóa cửa với tất cả.
   - **Sửa:** Proxy chuyển tiếp IP do Nginx đặt. Dọn bộ đếm cũ trong `RateLimitFilter`, vì khi đó mỗi IP có một dòng không bao giờ xóa.
   - **Nếu bỏ qua:** Đăng nhập sập đúng lúc đông khách.

5. **Từ chối khóa học với lý do có dấu ngoặc kép sẽ hỏng** (`AdminCourseService.java:153`, `CourseVersionService.java:392`). Tái hiện JSON sai; chưa chạy trên MySQL.
   - **Việc này là gì:** Mỗi quyết định của admin được ghi vào `audit_logs`, cột kiểu JSON.
   - **Lỗi:** JSON được ghép chuỗi bằng tay. Lý do `Video "Bài 3" bị mờ` tạo JSON sai. Cột JSON của MySQL không nhận JSON sai, nên cả thao tác từ chối bị hủy. Test H2 không thấy vì H2 dễ tính hơn. Từ chối phiên bản cũng hỏng khi lý do có xuống dòng.
   - **Sửa:** Dùng `ObjectMapper` như `InstructorReviewService.auditJson` đang làm. Thêm một test MySQL.
   - **Nếu bỏ qua:** Admin không từ chối được khóa và không hiểu vì sao.

6. **Mất một callback là khách trả tiền mà không có khóa học** (`PaymentService`, `OrderExpiryJob`). Đọc code.
   - **Việc này là gì:** Cổng thanh toán báo kết quả bằng một cuộc gọi về server.
   - **Lỗi:** Nếu cuộc gọi không đến, không có gì hỏi lại cổng. Với MoMo, trang quay về cũng không ghi nhận tiền. Sau 24 giờ đơn tự hủy.
   - **Sửa:** Trước khi hủy đơn có giao dịch chờ, gọi API tra cứu giao dịch của VNPay/MoMo. Đây là phần còn lại của P07.
   - **Nếu bỏ qua:** Khách mất tiền, hỗ trợ phải dò tay.

7. **Bán được khóa mà không ai hoàn thành nổi** (`CoursePublishingReadinessService.java:24`). Tái hiện với bài quiz; hai trường hợp còn lại là đọc code.
   - **Việc này là gì:** Trước khi duyệt, hệ thống kiểm tra khóa đã sẵn sàng.
   - **Lỗi:** Chỉ kiểm tra video. Bài QUIZ chưa có đề, bài ASSIGNMENT chưa có đề, và khóa không có bài nào đều qua được. Học viên không thể hoàn thành bài quiz trống, nên không bao giờ có chứng chỉ.
   - **Sửa:** Thêm ba điều kiện trên vào cùng hàm kiểm tra.
   - **Nếu bỏ qua:** Khách đòi hoàn tiền vì khóa hỏng.

8. **Người đã có chứng chỉ bị mất chứng chỉ và không lấy lại được** (`LearningProgressService.java:112`). Tái hiện.
   - **Việc này là gì:** Chứng chỉ được kiểm tra lại điều kiện mỗi lần mở.
   - **Lỗi:** Khi admin thêm một bài vào khóa đang bán, người đã hoàn thành bị từ chối chứng chỉ. Họ học bài mới thì nhận "Enrollment is not active", vì hàm này chỉ nhận trạng thái `ACTIVE`.
   - **Sửa:** Chấp nhận cả `COMPLETED`, giống hàm `updateAssessmentProgress`. Nên chốt thêm: chứng chỉ đã cấp có giữ nguyên khi giáo trình đổi không (thuộc P05).
   - **Nếu bỏ qua:** Mỗi lần cập nhật khóa là mất chứng chỉ của học viên cũ.

9. **Proxy web cho gọi ra ngoài `/api/v1`** (`route.ts:99`). Tái hiện.
   - **Việc này là gì:** Proxy chỉ nên chuyển tiếp API của ứng dụng.
   - **Lỗi:** `/api/backend/..%2f..%2factuator/prometheus` được chuyển thành `/actuator/prometheus`. Mọi học viên đã đăng nhập đọc được số liệu nội bộ mà Nginx đang chặn.
   - **Sửa:** Từ chối khi một đoạn đường dẫn là `..` hoặc có dấu `/`. Giới hạn `/actuator` (trừ health) cho ADMIN.
   - **Nếu bỏ qua:** Lộ thông tin hệ thống, và mọi endpoint nội bộ thêm sau này cũng lộ theo.

10. **Next.js 16.2.10 có lỗ hổng đã công bố** (`skillora_web/package.json`). `npm audit`.
    - **Việc này là gì:** Next phục vụ toàn bộ giao diện và giữ cookie phiên.
    - **Lỗi:** Cảnh báo critical gồm vượt lớp chặn trang và làm treo server. Dữ liệu vẫn được backend bảo vệ. Gói `shadcn` là công cụ dòng lệnh, chỉ dùng một file CSS khi build, nhưng nằm trong `dependencies`.
    - **Sửa:** Nâng Next lên bản sau 16.4.4 (mới nhất 16.5.3), chuyển `shadcn` sang `devDependencies`, chạy lại E2E. Thêm `npm audit` vào CI.
    - **Nếu bỏ qua:** Mở công khai với lỗ hổng ai cũng tra được.

### Nên sửa

11. **Gọi MoMo và Bunny không có thời gian chờ, trong lúc giữ kết nối database** (`PaymentService.java:143`, `LessonVideoService.java:69`). Đọc code.
    - **Việc này là gì:** Server gọi nhà cung cấp rồi mới kết thúc giao dịch database.
    - **Lỗi:** Không có giới hạn chờ nào được đặt. Pool mặc định có 10 kết nối, nên MoMo treo với 10 người thanh toán là cả trang đứng.
    - **Sửa:** Đặt thời gian chờ chung cho `RestClient` (ví dụ 5 giây kết nối, 15 giây đọc; Gemini lâu hơn).
    - **Nếu bỏ qua:** Nhà cung cấp chậm kéo sập cả hệ thống.

12. **Trang khóa học chạy hàng trăm câu SQL** (`SectionService.java:159`, `LearningProgressService.java:64`). Đo được.
    - **Việc này là gì:** Hai API này tải danh sách bài và tiến độ.
    - **Lỗi:** Khóa 100 bài cần 312 câu SQL cho danh sách bài và 207 câu cho tiến độ. Số câu tăng theo số bài.
    - **Sửa:** Tải bài, quiz, assignment và tiến độ theo lô bằng vài câu `IN`.
    - **Nếu bỏ qua:** Trang bán hàng quan trọng nhất chậm dần khi có khách.

13. **Xóa bài cuối rồi thêm bài mới bị báo trùng thứ tự** (`LessonService.java:241`, `course-builder.tsx:250`). Tái hiện.
    - **Việc này là gì:** Mỗi bài có một số thứ tự duy nhất trong chương.
    - **Lỗi:** Bài đã xóa vẫn giữ số cũ, còn giao diện gợi ý đúng số đó. Chương học cũng vậy, vì ràng buộc duy nhất nằm cả trong database.
    - **Sửa:** Server tự lấy số kế tiếp tính cả bài đã xóa khi không được gửi số; giao diện thôi gửi.
    - **Nếu bỏ qua:** Giảng viên kẹt ở thao tác thường ngày.

14. **Link đặt lại mật khẩu cũ vẫn dùng được** (`PasswordResetService.java:45`). Tái hiện.
    - **Việc này là gì:** Mỗi lần bấm "quên mật khẩu" gửi một link sống 1 giờ.
    - **Lỗi:** Xin hai link, dùng link B xong thì link A vẫn đổi được mật khẩu lần nữa.
    - **Sửa:** Xóa các token còn lại của người dùng khi đổi xong, như luồng xác minh email.
    - **Nếu bỏ qua:** Người đọc được email cũ chiếm lại tài khoản vừa được cứu.

15. **`?sort=foo` ở danh mục trả lỗi 500** (`CourseService.java:320`). Tái hiện.
    - **Việc này là gì:** API danh mục công khai nhận tên cột để sắp xếp.
    - **Lỗi:** Tên lạ gây 500. Tên nội bộ như `instructor.passwordHash` lại được chấp nhận.
    - **Sửa:** Chỉ cho phép vài cột đang dùng trên giao diện.
    - **Nếu bỏ qua:** Log đầy lỗi giả, và cột nội bộ ảnh hưởng được đến kết quả công khai.

16. **Giảng viên bị khóa tài khoản vẫn bán được khóa** (`InstructorAccessService.java:22`). Đọc code.
    - **Việc này là gì:** Hàm `canSell` quyết định khóa có được bán không.
    - **Lỗi:** Hàm chỉ xem hồ sơ đã duyệt hay chưa, không xem tài khoản có đang `BANNED`. Admin khóa tài khoản xong, khóa học vẫn nhận tiền.
    - **Sửa:** Thêm điều kiện tài khoản đang hoạt động vào `canSell`.
    - **Nếu bỏ qua:** Khách mua khóa của người không còn đăng nhập được để chấm bài.

17. **Chat AI không có hạn mức theo người dùng** (`application.yml:171`). Đọc code.
    - **Việc này là gì:** Mỗi câu hỏi gọi Gemini và tốn tiền.
    - **Lỗi:** Chỉ có giới hạn 30 lượt mỗi phút. Một người có thể gọi liên tục cả ngày. Sau khi sửa lỗi 4, giới hạn này thành 30 lượt cho mỗi IP, nên tổng chi phí còn dễ tăng hơn.
    - **Sửa:** Đếm số câu mỗi người mỗi ngày, chặn khi quá mức.
    - **Nếu bỏ qua:** Hóa đơn AI không có trần.

### Nên dọn

18. **Code không ai dùng**
    - **Việc này là gì:** Code còn trong repo nhưng không chạy.
    - **Vấn đề:** `CourseStatsService` cùng entity và repository không ai gọi. `accordion.tsx`, `switch.tsx`, gói `@tanstack/react-table` không được dùng. Hai hàm `...ForTest` ký chữ ký thanh toán nằm trong code production (`PaymentService.java:522`).
    - **Sửa:** Xóa; chuyển hàm ký sang thư mục test.
    - **Nếu bỏ qua:** Người mới đọc và bảo trì phần thừa.

19. **Tài liệu tiến độ đã cũ**
    - **Việc này là gì:** Nhiều file cùng kể tiến độ dự án.
    - **Vấn đề:** `PROJECT_REPORT.md` vẫn ghi chưa có xác minh email và migration V1–V6; thực tế đã có và đang ở V10. `tech-debt.md` vẫn ghi chưa có hết hạn đơn (TD-033).
    - **Sửa:** Giữ một file trạng thái duy nhất, các file cũ trỏ về đó.
    - **Nếu bỏ qua:** Lên kế hoạch dựa trên thông tin sai.

**Verdict: sửa 1–10 trước khi nhận tiền thật.**
**Lean: xóa ngay được khoảng 270 dòng (mục 18).**
**Chưa kiểm tra được:** test MySQL tại máy, cổng thanh toán thật, tải đồng thời, khôi phục backup. Chưa đọc hết từng dòng của 71 file tồn từ tháng 10.

## 5. Thứ tự làm tiếp

| Đợt | Việc | Xong khi |
|---|---|---|
| A. Sửa lỗi | Lỗi 1–5, 7–10, rồi 11–17 | Mỗi lỗi có một test hỏng trước khi sửa và đạt sau khi sửa |
| B. Chuẩn bị bên ngoài (chạy song song A) | Đăng ký merchant VNPay/MoMo, domain, máy staging, SMTP. Chốt hoa hồng, phí, thuế, kỳ trả | Có sandbox, có staging TLS, có văn bản chính sách |
| C. Tiền | Đối soát (lỗi 6, P07) → sổ chia tiền (P10) | Đơn nhiều giảng viên, hoàn tiền và trả tiền khớp sổ |
| D. Nội dung | Phiên bản giáo trình (P05) → upload file (P06) → phần còn lại của chứng chỉ (P04) | Giảng viên sửa được khóa đang bán, học viên cũ không mất gì |
| E. Ra mắt | P11–P15: nghiệm thu thật, khôi phục backup, thử tải, pháp lý | Ký go/no-go |

**Đề xuất cho P10:** làm sổ bút toán chính xác, còn việc chuyển tiền thì admin làm tay và nhập mã giao dịch, giống cách P08 đang làm. Như vậy ra mắt được mà không phụ thuộc API chi hộ.

**Rủi ro lịch lớn nhất** là đợt B: thời gian duyệt merchant nằm ngoài tầm kiểm soát, nên bắt đầu ngay.

## 6. Ý tưởng cho sản phẩm hiện có

Giả định, vì chưa có dữ liệu người dùng: mục tiêu là **những đơn hàng thật đầu tiên và tỷ lệ hoàn thành khóa**. Khách là người đi làm Việt Nam học kỹ năng, và giảng viên độc lập.

| Quản lý sản phẩm | Thiết kế | Kỹ thuật |
|---|---|---|
| Trang tra cứu chứng chỉ công khai | Nút "Học tiếp" về đúng bài đang dở | Đối soát tự động với cổng thanh toán |
| Bảng thu nhập cho giảng viên | Danh sách việc cần làm trước khi gửi duyệt | Ghi thời lượng xem video thật |
| Nhắc giỏ hàng và đơn chưa trả | Hiện rõ quyền hoàn tiền trước khi mua | AI trả lời kèm link tới bài nguồn |
| Mã giảm giá riêng của giảng viên | Hàng đợi chấm bài theo thời gian chờ | Cảnh báo bài có nhiều người bỏ dở |
| Gói nhiều khóa | Một ngôn ngữ thống nhất (giao diện đang tiếng Anh, thông báo tiếng Việt) | Thông báo qua email, không chỉ trong web |

**Năm ý chọn trước**

| # | Ý tưởng | Vì sao chọn | Giả định cần thử |
|---|---|---|---|
| 1 | **Tra cứu chứng chỉ công khai**: trang kiểm tra mã, có nút chia sẻ | Đã có mã UUID và trạng thái thu hồi; mỗi lượt chia sẻ là một lượt giới thiệu | Học viên có thật sự gửi chứng chỉ cho nhà tuyển dụng |
| 2 | **Danh sách việc trước khi gửi duyệt** | Dùng chung luật với lỗi 7, giảm số lần bị từ chối | Khóa bị từ chối chủ yếu vì thiếu sót cơ bản |
| 3 | **Học tiếp và email nhắc** | Tăng hoàn thành, giảm hoàn tiền; bảng tiến độ đã có thời điểm mở bài | Người bỏ dở là do quên, không phải do nội dung |
| 4 | **Bảng thu nhập giảng viên** | Là mặt nhìn thấy của P10, tạo niềm tin để kéo giảng viên | Giảng viên chấp nhận được trả thủ công theo tháng |
| 5 | **Thời lượng xem thật** | Luật hoàn tiền đang đếm số bài đã mở, dễ gây tranh cãi | Trình phát Bunny gửi được sự kiện đủ tin cậy |

## 7. Ý tưởng cho sản phẩm mới

Skillora khó thắng các sàn lớn về số lượng khóa. Thứ khác biệt đang có sẵn trong code là **giảng viên chấm bài thật và quyết định Đạt**. Ý tưởng mới dựa vào đó: **"Skillora Lớp học"**, khóa có ngày khai giảng, nhóm nhỏ, bài được người thật chấm. Khách mục tiêu là người cần kỹ năng để xin việc hoặc đổi việc.

| Quản lý sản phẩm | Thiết kế | Kỹ thuật |
|---|---|---|
| Bán lớp theo đợt, giới hạn chỗ | Lịch tuần: học gì, nộp gì, hạn nào | Hạn nộp theo đợt thay vì theo ngày ghi danh |
| Cam kết chấm bài trong 48 giờ | Trang hồ sơ bài làm đã đạt | AI gợi ý nhận xét, giảng viên duyệt |
| Công ty mua nhiều chỗ cho nhân viên | Phản hồi ghi ngay trên bài nộp | Tích hợp lịch và link họp có sẵn |
| Bài kiểm tra đầu vào, gợi ý lớp | Nhóm nhỏ học cùng nhau | Báo cáo tiến độ cho người trả tiền |
| Trả học phí theo chặng | Buổi học thử có chấm một bài | Phát hiện bài nộp giống nhau |

**Năm ý chọn trước**

| # | Ý tưởng | Thử nhanh bằng cách | Giả định cần thử |
|---|---|---|---|
| 1 | **Lớp theo đợt, giới hạn chỗ** | Bán một lớp 15 chỗ bằng khóa hiện có, khai giảng thủ công | Người học trả cao hơn cho lớp có hạn và có người chấm |
| 2 | **Cam kết chấm trong 48 giờ** | Đo thời gian chấm của 2–3 giảng viên trong lớp thử | Giảng viên giữ được cam kết |
| 3 | **Hồ sơ bài làm đã đạt** | Làm tay một trang mẫu, hỏi 5 người tuyển dụng | Nhà tuyển dụng quan tâm bài làm hơn chứng chỉ |
| 4 | **AI gợi ý nhận xét** | Soạn thử cho 30 bài cũ, so với nhận xét thật | Tiết kiệm được thời gian chấm mà không giảm chất lượng |
| 5 | **Công ty mua nhiều chỗ** | Chào 5 công ty, xuất hóa đơn tay | Có người trả tiền trước khi xây tính năng |

Nên thử ý 1 và 2 trước vì gần như không cần code. Không xây phần nào trước khi đợt A–C xong.

## 8. Đã sửa ngày 01/01/2027

| Lỗi | Hành vi mới | Test |
|---|---|---|
| 1 Coupon | Giảm giá VND làm tròn về đồng. Giá VND có phần lẻ bị từ chối (400) | `CommerceIntegrationTest`, `CourseIntegrationTest` |
| 2 Sửa sau khi gửi duyệt | Giảng viên chỉ sửa được khi khóa `DRAFT` hoặc `REJECTED`, tính cả quiz và bài tập. Admin vẫn sửa được. Trang soạn khóa chuyển sang chỉ đọc | `CourseIntegrationTest`, `AssignmentIntegrationTest`, `QuizSubmissionIntegrationTest`, `skillora-v1.spec.ts` |
| 3 Lưu trữ khóa | Ngừng bán, học viên đã ghi danh vẫn học. Admin duyệt lại thì bán tiếp. Giảng viên không xóa được khóa đã có học viên | `EnrollmentIntegrationTest` |
| 4 Hạn mức đăng nhập | Tính theo IP từng khách. Bộ đếm cũ được dọn | `proxy.test.mjs`, `RateLimitFilterTest` |
| 5 Lý do từ chối | JSON do `ObjectMapper` tạo, nhận được ngoặc kép và xuống dòng | `AssignmentIntegrationTest` (chạy lại trên MySQL qua `CompletionPolicyMySqlTest`), `CourseVersionIntegrationTest` |
| 6 Mất callback | Cứ 30 phút hỏi lại VNPay/MoMo về giao dịch chưa có kết quả, tối đa 7 ngày. Có tiền thì mở khóa học, hoặc ghi nợ hoàn tiền nếu đơn đã hủy. Đơn chỉ tự hủy khi cổng xác nhận chưa trả. Trang quay về của MoMo cũng ghi nhận tiền | `CommerceIntegrationTest`, `EnvironmentValidatorTest` |
| 7 Khóa thiếu nội dung | Không gửi duyệt được khi không có bài, quiz thiếu đề hoặc bài tập thiếu đề | `CourseIntegrationTest`, `QuizSubmissionIntegrationTest`, `AssignmentIntegrationTest` |
| 8 Chứng chỉ | Người đã hoàn thành học tiếp được bài thêm sau và lấy lại đúng mã cũ | `EnrollmentIntegrationTest` |
| 9 Proxy | Đường dẫn chứa `..` hoặc dấu gạch chéo mã hóa bị chặn (404). `/actuator` trừ health chỉ dành cho ADMIN | `proxy.test.mjs`, `FoundationIntegrationTest` |
| 10 Gói web | Next.js 16.5.3. Gói production từ 38 cảnh báo còn 4, đều mức thấp. CI chặn cảnh báo từ mức cao | Bước `npm audit` trong CI |
| 11 Thời gian chờ | 5 giây kết nối, 30 giây đọc; Gemini 60 giây. MoMo và Bunny được gọi ngoài giao dịch database. Chọn 30 giây thay vì 15 vì MoMo yêu cầu chờ ít nhất 30 giây | `ProviderTimeoutTest`, `CommerceIntegrationTest`, `CourseIntegrationTest` |
| 12 Số câu SQL | Không tăng theo số bài nữa | `EnrollmentIntegrationTest` |
| 13 Thứ tự bài | Server tự chọn số kế tiếp, tính cả bài đã xóa. Giao diện thôi gửi số | `CourseIntegrationTest`, `smoke.spec.ts` |
| 14 Link mật khẩu | Dùng một link thì các link còn lại hết hiệu lực | `AuthIntegrationTest` |
| 15 Sắp xếp | Chỉ nhận `createdAt`, `totalEnrollments`, `avgRating`, `price`. Tên khác trả 400 | `CourseIntegrationTest` |
| 16 Giảng viên bị khóa | Khóa học biến khỏi danh mục và không mua được. Mở lại tài khoản thì bán tiếp | `InstructorReviewIntegrationTest` |
| 17 Hạn mức AI | 50 câu mỗi người trong 24 giờ, đổi bằng `AI_QUESTIONS_PER_USER_PER_DAY` | `ChatbotIntegrationTest` |
| 18 Code thừa | Đã xóa `CourseStats*`, `accordion.tsx`, `switch.tsx`, `@tanstack/react-table`. Hàm ký thử chuyển sang thư mục test | |
| 19 Tài liệu | `IMPLEMENTATION_STATUS.md` là file trạng thái duy nhất | |

**Lỗi tìm thêm khi làm lại giao diện, cũng đã sửa ở backend**

| Lỗi | Hành vi mới | Test |
|---|---|---|
| Link không được kiểm tra | API chỉ nhận link bắt đầu bằng `http://` hoặc `https://`, ở cả 12 trường link | `HttpUrlTest` |
| Không bỏ được giới hạn tổng của coupon | Gửi `maxUses: 0` là bỏ giới hạn; không gửi là giữ nguyên | `AdminIntegrationTest`, `smoke.spec.ts` |
| Chỉ đọc 100 khóa đầu | Hỏi thẳng một ghi danh theo khóa hoặc theo mã. Số đếm ở trang giảng viên do server tính | `EnrollmentIntegrationTest`, `CourseIntegrationTest`, `smoke.spec.ts` |

**Chính sách hoàn tiền đã chốt (01/01/2027):** khóa lưu trữ vẫn học được nên theo thời hạn và giới hạn tiến độ thông thường. Chỉ khóa bị xóa mới được hoàn tiền vô điều kiện. Test: `RefundIntegrationTest`.

**Còn lại sau đợt này**

- Đối soát chưa thử với VNPay/MoMo thật. Phần VNPay theo [tài liệu chính thức](https://sandbox.vnpayment.vn/apis/docs/truy-van-hoan-tien/querydr&refund.html). Trang [tài liệu tra cứu của MoMo](https://developers.momo.vn/v3/docs/payment/api/payment-api/query/) không mở được từ máy này, nên cần đối chiếu lại khi có tài khoản sandbox.
- Giao dịch cổng không trả lời dứt khoát sau 7 ngày thì đơn tự hủy. Trước đó log có cảnh báo để xử lý tay.
- Khóa cũ đã có giá VND lẻ cần sửa giá bằng tay.
- Chưa có nút lưu trữ, xóa và bán lại trên giao diện. Các thao tác này mới có ở API.
- Quyền sửa bài học của khóa **đang bán** vẫn chờ P05.
