# Lộ Trình Phát Triển Oruva v1.1 – v1.2

> **Phiên bản:** 1.1 – 1.2 (Mở rộng trải nghiệm & Tính năng giữ chân)  
> **Cập nhật:** 08/12/2026  
> **Nguyên tắc:** Triển khai theo từng đợt độc lập (vertical slice), đảm bảo mỗi đợt đều vượt qua đầy đủ `typecheck`, `lint`, `test` và `build` trước khi chuyển tiếp.

---

## Tổng Quan 12 Đợt Triển Khai

| Đợt | Trọng tâm | Phạm vi chính | Trạng thái |
| :---: | :--- | :--- | :---: |
| **01** | **Phiên đa thiết bị & Đồng bộ ngày mới** | Quản lý thiết bị đang đăng nhập (Active Sessions), dọn phiên hết hạn định kỳ và tự đồng bộ mốc `00:00` trên màn hình Hôm nay | `[x]` |
| **02** | **Ghi chú nhanh khi check-in** | Thêm cột `habit_logs.note` (migration), cập nhật API check-in và UI ghi chú 1 dòng trên `TodayHabitCard` cùng `HabitDetailPage` | `[ ]` |
| **03** | **Nhóm theo buổi & Sắp xếp thứ tự** | Phân nhóm `time_of_day` (Sáng / Chiều / Tối / Bất kỳ) và kích hoạt sắp xếp `sortOrder` trên `HabitsPage` & `TodayPage` | `[ ]` |
| **04** | **So sánh kỳ trước trên Thống kê** | Điều hướng xem tuần trước / tháng trước và hiển thị chênh lệch phong độ (`+X%` / `-X%`) trên `/insights` | `[ ]` |
| **05** | **Xuất dữ liệu cá nhân (Export)** | API xuất lịch sử thói quen & check-in sang CSV / JSON và nút tải về tại `/insights` cùng `/settings` | `[ ]` |
| **06** | **Cột mốc & Huy hiệu (Milestones)** | Engine tính huy hiệu trong `shared/` (chuỗi 7 / 21 / 30 / 100 ngày, tổng lượt check-in, ngày 100%) hiển thị trên `/profile` và `/insights` | `[ ]` |
| **07** | **Share Card thành tích** | Tạo ảnh PNG thành tích bằng Canvas API từ Milestone / Streak / Heatmap để tải xuống hoặc chia sẻ | `[ ]` |
| **08** | **Offline Queue thực thụ** | Lưu thao tác check-in vào IndexedDB khi mất mạng, tự đồng bộ lại khi có kết nối và hiển thị trạng thái đồng bộ | `[ ]` |
| **09** | **Quên mật khẩu & Đặt lại mật khẩu** | Bảng `password_reset_tokens`, adapter gửi email (có dev fallback) và trang `/forgot-password`, `/reset-password` | `[ ]` |
| **10** | **Đăng nhập Google OAuth 2.0** | Luồng OAuth callback trên Hono, liên kết tài khoản Google và nút tiếp tục với Google tương thích tài khoản email cũ | `[ ]` |
| **11** | **Web Push Notification — Backend** | Bảng `push_subscriptions`, cột `reminder_time` trên `habits`, VAPID keys và scheduler nhẹ theo múi giờ người dùng | `[ ]` |
| **12** | **Web Push Notification — Frontend & QA** | Nâng cấp `sw.js` xử lý `push`/`notificationclick`, UI bật nhắc nhở & chọn giờ nhắc và kiểm thử tổng thể v1.1–v1.2 | `[ ]` |

---

## Chi Tiết Từng Đợt

### Đợt 1 — Quản lý phiên đa thiết bị & Tự đồng bộ mốc qua ngày mới `[x]`
- **Backend:**
  - Mở rộng `AuthRepository` & `AuthService` hỗ trợ liệt kê phiên còn hạn (`GET /api/v1/auth/sessions`), thu hồi một phiên cụ thể (`DELETE /api/v1/auth/sessions/:id`), thu hồi toàn bộ phiên khác (`DELETE /api/v1/auth/sessions`) và dọn phiên hết hạn định kỳ.
  - Bổ sung integration test cho toàn bộ luồng quản lý phiên và cô lập bảo mật giữa các tài khoản.
- **Frontend:**
  - Hiển thị danh sách thiết bị đang đăng nhập (nhận diện trình duyệt & hệ điều hành) kèm nút đăng xuất từng thiết bị hoặc tất cả thiết bị khác tại `/profile`.
  - Bổ sung hook theo dõi mốc `00:00` theo múi giờ người dùng (qua `visibilitychange`, `focus` và chu kỳ 60 giây) để màn hình Hôm nay tự chuyển sang ngày mới khi qua nửa đêm.

### Đợt 2 — Ghi chú nhanh 1 dòng khi check-in `[ ]`
- Thêm cột `note` (`varchar(240)`, nullable) vào `habit_logs` kèm migration Drizzle an toàn.
- Cho phép gửi kèm `note` trong API check-in và hiển thị lại ngữ cảnh ngắn trên `TodayHabitCard` và lịch sử `HabitDetailPage`.

### Đợt 3 — Phân nhóm thói quen theo buổi & Sắp xếp thứ tự `[ ]`
- Thêm `timeOfDay` (`morning` | `afternoon` | `evening` | `anytime`) vào `habits` và mở endpoint cập nhật `sortOrder` hàng loạt.
- Nhóm thói quen gọn gàng trên `TodayPage` và cho phép sắp xếp thứ tự hiển thị tại `HabitsPage`.

### Đợt 4 — So sánh kỳ trước trên trang Thống kê `[ ]`
- Mở rộng API `/api/v1/stats/overview` hỗ trợ tham số offset kỳ (`offset=0, -1, ...`) và tính chênh lệch tỷ lệ hoàn thành so với kỳ liền trước.
- Thêm bộ điều hướng lùi/tiến tuần hoặc tháng và badge biến động trên `/insights`.

### Đợt 5 — Xuất dữ liệu cá nhân (CSV / JSON) `[ ]`
- Bổ sung endpoint `/api/v1/stats/export?format=csv|json` trả về toàn bộ danh sách thói quen và lịch sử check-in của chính người dùng.
- Gắn nút tải về định dạng CSV (tương thích Excel UTF-8 BOM) và JSON tại `/insights` và `/settings`.

### Đợt 6 — Cột mốc & Huy hiệu (Milestone Badges) `[ ]`
- Xây dựng hàm tính huy hiệu thuần trong `shared/` dựa trên chuỗi kỷ lục (`7`, `21`, `30`, `100` ngày), tổng lượt check-in và số ngày đạt 100%.
- Trưng bày bộ huy hiệu đạt được và tiến độ sắp mở khóa trên `/profile` và `/insights`.

### Đợt 7 — Share Card thành tích `[ ]`
- Tạo trình dựng ảnh PNG phía client bằng Canvas API (hỗ trợ cả giao diện Fresh Mint & Cozy Midnight) hiển thị tên người dùng, chuỗi cao nhất, huy hiệu và Heatmap thu gọn.
- Cho phép tải ảnh về máy hoặc chia sẻ nhanh qua Web Share API trên thiết bị di động.

### Đợt 8 — Offline Queue thực thụ `[ ]`
- Lưu các thao tác check-in vào IndexedDB khi thiết bị mất kết nối mạng thay vì chỉ rollback.
- Tự động đồng bộ lại hàng đợi theo thứ tự thời gian khi sự kiện `online` kích hoạt và hiển thị chỉ báo số lượng thao tác đang chờ đồng bộ.

### Đợt 9 — Quên mật khẩu & Đặt lại mật khẩu `[ ]`
- Tạo bảng `password_reset_tokens` (lưu token hash + thời hạn 30 phút) và adapter gửi email đặt lại mật khẩu (kèm fallback log trong môi trường dev).
- Dựng trang `/forgot-password` và `/reset-password` với kiểm tra hợp lệ tiếng Việt và thu hồi các phiên cũ sau khi đặt lại mật khẩu.

### Đợt 10 — Đăng nhập Google OAuth 2.0 `[ ]`
- Bổ sung bảng/cột liên kết tài khoản Google (`google_sub`) và các route `/api/v1/auth/google`, `/api/v1/auth/google/callback` trên Hono.
- Thêm nút "Tiếp tục với Google" trên trang Đăng nhập/Đăng ký và xử lý hợp nhất an toàn với tài khoản email cùng địa chỉ.

### Đợt 11 — Web Push Notification (Backend) `[ ]`
- Thêm bảng `push_subscriptions` và cột `reminder_time` (`HH:mm`, nullable) trên `habits`.
- Thiết lập VAPID keys và bộ lập lịch nhẹ kiểm tra theo từng phút để gửi thông báo nhắc cho những thói quen chưa hoàn thành đúng giờ địa phương.

### Đợt 12 — Web Push Notification (Frontend/PWA) & Kiểm thử tổng thể `[ ]`
- Nâng cấp `client/public/sw.js` xử lý sự kiện `push` và `notificationclick` mở thẳng màn hình Hôm nay.
- Thêm giao diện cấp quyền thông báo trong `/settings` và chọn giờ nhắc trong `HabitFormModal`, sau đó chạy rà soát QA toàn diện cho toàn bộ v1.1–v1.2.
