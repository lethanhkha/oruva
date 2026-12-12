# Lộ Trình Phát Triển Oruva v1.1 – v2.0

> **Phiên bản:** 2.0 (Bản Đồ án hoàn thiện — Tinh gọn trọng tâm chiều sâu kỹ thuật & AI)  
> **Cập nhật:** 11/12/2026  
> **Nguyên tắc:** Triển khai theo từng đợt độc lập (vertical slice), đảm bảo mỗi đợt đều vượt qua đầy đủ `typecheck`, `lint`, `test` và `build` trước khi chuyển tiếp.  
> **Phạm vi tinh gọn:** Từ bản kế hoạch 12 đợt cũ, tinh gọn thành **9 đợt trọng tâm** — lược bỏ Share Card, Quên mật khẩu SMTP và Google OAuth 2.0 để tập trung vào Xuất/Nhập dữ liệu, Gamification + Streak Freeze, Offline-First Queue, Web Push theo múi giờ và **Oruva AI Habit Coach**.

---

## Tổng Quan 9 Đợt Triển Khai

| Đợt | Trọng tâm | Phạm vi chính | Trạng thái |
| :---: | :--- | :--- | :---: |
| **01** | **Phiên đa thiết bị & Đồng bộ ngày mới** | Quản lý thiết bị đang đăng nhập (Active Sessions), dọn phiên hết hạn định kỳ và tự đồng bộ mốc `00:00` trên màn hình Hôm nay | `[x]` |
| **02** | **Ghi chú nhanh khi check-in** | Thêm cột `habit_logs.note` (migration), cập nhật API check-in và UI ghi chú 1 dòng trên `TodayHabitCard` cùng `HabitDetailPage` | `[x]` |
| **03** | **Nhóm theo buổi & Sắp xếp thứ tự** | Phân nhóm `time_of_day` (Sáng / Chiều / Tối / Bất kỳ) và kích hoạt sắp xếp `sortOrder` trên `HabitsPage` & `TodayPage` | `[x]` |
| **04** | **So sánh kỳ trước trên Thống kê** | Điều hướng xem tuần trước / tháng trước và hiển thị chênh lệch phong độ (`+X%` / `-X%`) trên `/insights` | `[x]` |
| **05** | **Xuất & Nhập dữ liệu cá nhân (Export / Import)** | `GET /api/v1/stats/export?format=csv\|json` (CSV UTF-8 BOM cho Excel, JSON kèm metadata) và `POST /api/v1/stats/import` (khôi phục từ JSON có kiểm tra Zod) + UI tại `/insights` và `/settings` | `[x]` |
| **06** | **Gamification (Milestones) & Lá Chắn Bảo Vệ Chuỗi (Streak Freeze)** | Engine tính huy hiệu trong `shared/` (chuỗi 7 / 21 / 30 / 100 ngày, tổng check-in, ngày 100%) + cơ chế Streak Freeze tối đa 2 lượt/tháng bảo vệ ngày bỏ lỡ gần nhất trên `/profile`, `/insights`, `/habits/:id` | `[ ]` |
| **07** | **Offline-First Queue (IndexedDB)** | Lưu thao tác check-in/note vào `client/src/lib/offlineQueue.ts` khi mất mạng (kèm timestamp & idempotency key), giữ Optimistic UI, tự đồng bộ tuần tự khi `online` và hiện badge chờ đồng bộ trên `AppShell` | `[ ]` |
| **08** | **Web Push Notification theo múi giờ** | Bảng `push_subscriptions`, cột `reminder_time` (`HH:mm`), VAPID keys, scheduler kiểm tra mỗi phút theo múi giờ user, nâng cấp `sw.js` (`push` & `notificationclick`) và UI tại `/settings` + `HabitFormModal` | `[ ]` |
| **09** | **Oruva AI Habit Coach (Điểm nhấn đồ án)** | Tổng hợp dữ liệu 14–30 ngày (tỷ lệ theo thứ, buổi, chuỗi, ghi chú `note`), tích hợp Gemini API sinh báo cáo phong độ tuần & đề xuất đổi lịch + Fallback thống kê thông minh, cache theo ngày/tuần, hiển thị trên `/insights` | `[ ]` |

---

## Chi Tiết Từng Đợt

### Đợt 1 — Quản lý phiên đa thiết bị & Tự đồng bộ mốc qua ngày mới `[x]`
- **Backend:**
  - Mở rộng `AuthRepository` & `AuthService` hỗ trợ liệt kê phiên còn hạn (`GET /api/v1/auth/sessions`), thu hồi một phiên cụ thể (`DELETE /api/v1/auth/sessions/:id`), thu hồi toàn bộ phiên khác (`DELETE /api/v1/auth/sessions`) và dọn phiên hết hạn định kỳ.
  - Bổ sung integration test cho toàn bộ luồng quản lý phiên và cô lập bảo mật giữa các tài khoản.
- **Frontend:**
  - Hiển thị danh sách thiết bị đang đăng nhập (nhận diện trình duyệt & hệ điều hành) kèm nút đăng xuất từng thiết bị hoặc tất cả thiết bị khác tại `/profile`.
  - Bổ sung hook theo dõi mốc `00:00` theo múi giờ người dùng (qua `visibilitychange`, `focus` và chu kỳ 60 giây) để màn hình Hôm nay tự chuyển sang ngày mới khi qua nửa đêm.

### Đợt 2 — Ghi chú nhanh 1 dòng khi check-in `[x]`
- Thêm cột `note` (`varchar(240)`, nullable) vào `habit_logs` kèm migration Drizzle an toàn.
- Cho phép gửi kèm `note` trong API check-in và hiển thị lại ngữ cảnh ngắn trên `TodayHabitCard` và lịch sử `HabitDetailPage`.

### Đợt 3 — Phân nhóm thói quen theo buổi & Sắp xếp thứ tự `[x]`
- Thêm `timeOfDay` (`morning` | `afternoon` | `evening` | `anytime`) vào `habits` và mở endpoint cập nhật `sortOrder` hàng loạt.
- Nhóm thói quen gọn gàng trên `TodayPage` và cho phép sắp xếp thứ tự hiển thị tại `HabitsPage`.

### Đợt 4 — So sánh kỳ trước trên trang Thống kê `[x]`
- Mở rộng API `/api/v1/stats/overview` hỗ trợ tham số offset kỳ (`offset=0, -1, ...`) và tính chênh lệch tỷ lệ hoàn thành so với kỳ liền trước.
- Thêm bộ điều hướng lùi/tiến tuần hoặc tháng và badge biến động trên `/insights`.

### Đợt 5 — Xuất & Nhập dữ liệu cá nhân (CSV / JSON) `[x]`
- **Backend:**
  - Bổ sung `GET /api/v1/stats/export?format=csv|json` trả về toàn bộ thói quen (cả đang hoạt động lẫn lưu trữ) và lịch sử check-in của chính người dùng. Định dạng CSV dùng UTF-8 BOM (`\uFEFF`) chuẩn RFC 4180 để mở bằng Microsoft Excel trên Windows không lỗi dấu tiếng Việt; định dạng JSON kèm `meta` (`app`, `version`, `exportedAt`, `timezone`, `totalHabits`, `totalLogs`).
  - Bổ sung `POST /api/v1/stats/import` nhận tệp JSON sao lưu, kiểm tra hợp lệ bằng Zod (`statsImportPayloadSchema`), ánh xạ sang UUID mới của người dùng hiện tại (hoặc ghép theo tên + loại nếu đã tồn tại), khôi phục đầy đủ `habits` và `habit_logs` (kèm `note`, `targetSnapshot`, `completed`).
- **Frontend:**
  - Gắn nút **Tải CSV**, **Tải JSON** và **Khôi phục JSON** tại `/insights` và thẻ **Sao lưu & Khôi phục dữ liệu** tại `/settings`.

### Đợt 6 — Gamification (Milestones) & Lá Chắn Bảo Vệ Chuỗi (Streak Freeze) `[ ]`
- **Shared Engine & DB:**
  - Xây dựng hàm tính huy hiệu thuần trong `shared/` dựa trên chuỗi kỷ lục (`7`, `21`, `30`, `100` ngày), tổng lượt check-in và số ngày đạt 100%.
  - Bổ sung cơ chế **Streak Freeze**: lưu số lượt còn lại theo tháng/user (mặc định tối đa 2 lượt/tháng) và bảng/trạng thái ngày được bảo vệ chuỗi để không bị gãy chuỗi oan khi ốm/bận.
- **API & Frontend:**
  - API kích hoạt Streak Freeze cho ngày bỏ lỡ gần nhất và endpoint lấy danh sách huy hiệu + tiến độ mở khóa.
  - Trưng bày bộ huy hiệu + thanh tiến độ trên `/profile` và `/insights`, nút kích hoạt Streak Freeze trên màn hình chi tiết thói quen.

### Đợt 7 — Offline-First Queue (IndexedDB) `[ ]`
- **IndexedDB Queue Layer:** Xây dựng module `client/src/lib/offlineQueue.ts` lưu các thao tác check-in/ghi chú khi thiết bị mất mạng (kèm timestamp & idempotency key).
- **UI & Auto-Sync:**
  - Khi `navigator.onLine === false` hoặc request rớt mạng: ghi vào queue và giữ Optimistic UI thay vì rollback mất thao tác.
  - Khi sự kiện `online` kích hoạt: tự động xả hàng đợi tuần tự lên server và hiển thị badge *"Đang chờ đồng bộ (N)"* trên `AppShell`.

### Đợt 8 — Web Push Notification theo múi giờ `[ ]`
- **Backend:**
  - Thêm bảng `push_subscriptions` và cột `reminder_time` (`HH:mm`, nullable) trên `habits`.
  - Thiết lập VAPID keys và bộ lập lịch nhẹ kiểm tra theo từng phút theo múi giờ từng user để gửi thông báo nhắc đúng giờ cho các thói quen chưa hoàn thành.
- **Service Worker & Frontend:**
  - Nâng cấp `client/public/sw.js` xử lý `push` và `notificationclick` mở thẳng màn hình Hôm nay.
  - Thêm nút Bật/Tắt thông báo đẩy tại `/settings` và chọn giờ nhắc trong `HabitFormModal`.

### Đợt 9 — Oruva AI Habit Coach (Điểm nhấn đồ án) `[ ]`
- **Backend Analysis + Gemini API:**
  - Tổng hợp dữ liệu 14–30 ngày gần nhất của user (tỷ lệ theo thứ trong tuần, theo buổi Sáng/Chiều/Tối, chuỗi hiện tại/kỷ lục, các ghi chú ngắn `note`).
  - Tích hợp Gemini API sinh **Báo cáo phong độ tuần & Đề xuất điều chỉnh lịch cụ thể**, kèm cơ chế **Fallback phân tích thống kê thông minh** khi không có API key hoặc AI quá tải (không trả lỗi 500).
  - Cache kết quả theo ngày/tuần trong DB hoặc Redis để tiết kiệm token và phản hồi nhanh.
- **Frontend:**
  - Dựng thẻ **Trợ lý Oruva AI** trên `/insights` hiển thị nhận xét, điểm yếu theo thứ/buổi và nút làm mới phân tích, hài hòa cả Fresh Mint (Light) và Cozy Midnight (Dark).
