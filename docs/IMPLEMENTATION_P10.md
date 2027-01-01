# P10: sổ chia tiền giảng viên

Bản đầu tiên, ngày 01/01/2027. **Tỷ lệ chia đang là mức tạm.** Chủ sở hữu phải chốt trước lần bán thật đầu tiên.

## Mức tạm

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PAYOUT_PLATFORM_FEE_PERCENT` | `30` | Phần nền tảng giữ, tính trên giá học viên đã trả (sau mã giảm giá) |
| `PAYOUT_GATEWAY_FEE_PERCENT` | `0` | Phần phí cổng thanh toán tính cho giảng viên. `0` nghĩa là nền tảng chịu hết |
| `PAYOUT_TAX_PERCENT` | `0` | Thuế khấu trừ, tính trên phần còn lại sau hai khoản trên. **Chưa khấu trừ thuế nào**; cần kế toán xác nhận |
| `PAYOUT_INTERVAL` | `PT30M` | Bao lâu job kiểm tra một lần xem có tháng nào chưa chốt |

Mỗi lần bán giữ tỷ lệ của lúc bán. Đổi cấu hình chỉ áp dụng cho lần bán sau, nên phải đặt đúng trước khi mở bán. Ứng dụng không khởi động nếu tỷ lệ vô lý.

## Sổ bút toán

Bảng `revenue_entries`. Mỗi khóa trong đơn đã trả tiền có một dòng `SALE`, và nhiều nhất một dòng `REFUND` là số đối của nó. Dòng đã ghi không sửa; lúc chốt tháng chỉ gắn thêm mã kỳ trả.

- Trên mỗi dòng: giá = phần nền tảng + phí cổng + thuế + phần giảng viên. Database từ chối dòng không khớp.
- Dòng sổ được ghi trong cùng giao dịch database với việc đơn chuyển sang đã trả, hoặc hoàn tiền được duyệt. Không có trường hợp có cái này mà thiếu cái kia.
- Đơn có khóa của nhiều giảng viên: mỗi người một dòng riêng.
- Khóa do admin sở hữu thuộc về nền tảng: ghi sổ với tỷ lệ 100%, không nợ ai.
- Trả trùng cho khóa đã có: ghi bán và hoàn ngay, tổng bằng 0.

## Chốt tháng

Tháng dương lịch, giờ Việt Nam. Job chốt tháng vừa kết thúc và gom mọi dòng đã hết hạn hoàn tiền trước cuối tháng đó thành một kỳ trả.

- Dòng bán có yêu cầu hoàn tiền chưa duyệt thì được giữ lại, chưa trả.
- Hoàn tiền trước khi trả: hai dòng vào cùng một kỳ và triệt tiêu nhau.
- Hoàn tiền sau khi trả: thành khoản âm, trừ vào kỳ sau. Tổng âm hoặc bằng 0 thì không tạo kỳ trả, để dồn sang tháng tiếp.
- Server tắt đúng ngày đầu tháng thì lần chạy sau tự chốt bù.
- Mỗi giảng viên, mỗi tháng, mỗi loại tiền chỉ có một kỳ trả. Đây là khóa duy nhất trong database, nên hai server chạy cùng lúc cũng không tạo trùng.

## Trả tiền

Skillora không tự chuyển tiền. Admin chuyển ở ngân hàng rồi nhập mã giao dịch vào `/admin/payouts`.

| Trạng thái | Ý nghĩa |
|---|---|
| `PENDING` | Đã chốt, chờ admin duyệt |
| `APPROVED` | Đã duyệt và chép lại tài khoản nhận, chờ chuyển |
| `PAID` | Admin đã nhập mã giao dịch |

- Không duyệt được khi giảng viên chưa nhập đủ tài khoản, hoặc số tiền lệch với sổ.
- Tài khoản nhận được chép lại lúc duyệt. Đổi hồ sơ sau đó không chuyển hướng được khoản đang gửi.
- Chuyển thất bại: "Not sent" đưa về `PENDING` kèm lý do cho giảng viên. Lần duyệt sau lấy tài khoản mới.
- Trang admin cảnh báo khi tài khoản giảng viên bị khóa hoặc tạm ngưng. Admin quyết định, hệ thống không chặn.
- Mọi bước của admin và việc đổi tài khoản nhận tiền đều có audit log, chỉ lưu 4 số cuối. Giảng viên được báo khi tài khoản đổi.

## Đối soát

Phần cuối trang `/admin/payouts` cộng từ lần bán đầu tiên. Nó so ba nguồn độc lập: đơn hàng trừ hoàn tiền, sổ, và các kỳ trả. Lệch dù 1 đồng thì trang hiện cảnh báo.

Số này trừ khoản hoàn ngay khi **duyệt**. Doanh thu ở trang tổng quan admin trừ khi tiền hoàn đã **chuyển**, nên hai trang có thể tạm khác nhau.

## Migration V11

Tạo `revenue_entries` và `instructor_payouts`, thêm tên chủ tài khoản và ngày đổi vào `instructor_profiles`. Đơn đã trả trước bản này được job ghi vào sổ ở lần chạy đầu, **theo tỷ lệ cấu hình lúc đó**, rồi chốt chung vào tháng trước.

## API

| Method | Đường dẫn | Quyền |
|---|---|---|
| GET | `/api/v1/instructors/me/earnings` | Giảng viên, chỉ của mình |
| GET | `/api/v1/instructors/me/earnings/entries` | Giảng viên, không có thông tin người mua |
| GET | `/api/v1/instructors/me/payouts` | Giảng viên |
| PUT | `/api/v1/instructors/me/payout-account` | Giảng viên; chỉ trả lại 4 số cuối |
| GET | `/api/v1/admin/payouts?status=` | Admin |
| GET | `/api/v1/admin/payouts/{id}/entries`, `/api/v1/admin/payouts/report` | Admin |
| PATCH | `/api/v1/admin/payouts/{id}/approve`, `/return`, `/complete` | Admin |

## Còn lại

- Chủ sở hữu chốt: tỷ lệ, ai chịu phí cổng, thuế, và điều khoản với giảng viên.
- Chưa có mức trả tối thiểu: kỳ 1.000 ₫ vẫn được tạo.
- Phí cổng là phần trăm cố định, chưa lấy phí thật từ sao kê của VNPay/MoMo.
- Khoản âm của giảng viên không bán thêm gì sẽ nằm lại trong sổ; việc thu hồi làm ngoài hệ thống.
- Số tài khoản lưu dạng thường trong database.
- Đổi tài khoản nhận tiền chưa yêu cầu nhập lại mật khẩu.
