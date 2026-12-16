# Báo Cáo Kiểm Thử Toàn Diện (QA Report): Oruva v2.0

> **Cập nhật ngày:** 16/12/2026 (Hoàn tất 9/9 đợt Oruva v2.0)  
> **Môi trường kiểm thử:**
> - **Local Build & Test:** `npm run typecheck`, `npm run lint`, `npm test` (Vitest v3.2.7), `npm run build`
> - **VPS Production Container:** `app-oruva-web` (`node:22-alpine`) + `infra-postgres` (PostgreSQL 16) + `infra-caddy`

---

## 1. Tổng Quan Kết Quả Kiểm Chứng v2.0

| Hạng mục kiểm thử | Công cụ | Kết quả | Chi tiết |
| :--- | :--- | :---: | :--- |
| **TypeScript Strict** | `npm run typecheck` | **PASS** | 0 lỗi trên `@oruva/shared`, `@oruva/server`, `@oruva/client` |
| **ESLint** | `npm run lint` | **PASS** | 0 lỗi (7 cảnh báo `react-refresh/only-export-components` không ảnh hưởng runtime ở `UserAvatar.tsx` & `motion.tsx`) |
| **Unit & Integration Test** | `npm test` (Vitest v3.2.7) | **PASS** | **9/9 file, 43/43 test cases** đạt |
| **Production Build** | `npm run build` | **PASS** | `shared`, `server`, `client` build sạch (`vite build`) |
| **E2E & Visual QA (v1.0)** | Playwright (Chromium headless) | **PASS** | Toàn bộ kịch bản nền `TC-01` → `TC-24` đạt |
| **VPS Container & RAM** | Docker + `docker stats` | **PASS** | `Up (healthy)`, HTTPS `200 OK`, RAM trong ngưỡng `< 100 MiB / 192 MiB` |

---

## 2. Phân Bổ Bộ Test Tự Động (9 File / 43 Test Cases)

| File kiểm thử | Số test | Phạm vi phủ sóng |
| :--- | :---: | :--- |
| `shared/src/streak.test.ts` | 8 | Xác thực ngày, ISO weekday, Smart Streak ngày nghỉ/thưởng `+1`, ngày hôm nay, Streak Freeze nối chuỗi & dò ngày bỏ lỡ gần nhất |
| `shared/src/milestones.test.ts` | 3 | Engine 11 huy hiệu (chuỗi 7/21/30/100, check-in 10/50/100/365, ngày 100% 1/7/30), `nextMilestone` & an toàn giá trị biên |
| `client/src/lib/offlineQueue.test.ts` | 3 | Hàng đợi ngoại tuyến: enqueue + coalesce theo `(habitId, date)`, xả tuần tự khi `online`, dừng an toàn khi lỗi mạng & bỏ mục `404` |
| `server/src/routes/health.test.ts` | 3 | Healthcheck endpoint & xử lý lỗi kết nối DB |
| `server/src/routes/auth.test.ts` | 6 | Đăng ký, đăng nhập, rate-limit `429`, đổi mật khẩu, quản lý & thu hồi phiên đa thiết bị, cô lập giữa user |
| `server/src/routes/habits.test.ts` | 8 | CRUD thói quen, ghi chú nhanh `note`, phân nhóm `timeOfDay`, sắp xếp `sortOrder`, lưu trữ/khôi phục, cô lập `user_id` |
| `server/src/routes/stats.test.ts` | 7 | Tổng quan tuần/tháng, so sánh kỳ trước (`offset`), chi tiết thói quen, Export CSV (UTF-8 BOM + RFC 4180) / JSON, Import xuyên tài khoản & idempotent, Streak Freeze quota `2/tháng`, Milestones API |
| `server/src/routes/push.test.ts` | 2 | Web Push subscribe/status/test/unsubscribe, tự xóa endpoint `410 Gone`, scheduler đa múi giờ (`Asia/Ho_Chi_Minh` & `Asia/Tokyo`), bỏ qua thói quen đã hoàn thành & chống gửi trùng |
| `server/src/routes/aiCoach.test.ts` | 3 | Oruva AI Habit Coach: fallback thống kê chính xác theo thứ/buổi/tên thói quen + cache ngày, Gemini API + `/refresh`, hạ cấp êm ái không văng `500` khi Gemini lỗi `429` |

---

## 3. Ma Trận Nghiệm Thu Nền (`TC-01` → `TC-24`) & Mở Rộng v2.0 (`TC-25` → `TC-32`)

| Mã ca | Kịch bản kiểm tra | Phương thức | Kết quả |
| :---: | :--- | :--- | :---: |
| `TC-01` → `TC-24` | Toàn bộ luồng lõi v1.0 (Health, Theme, Responsive, Auth, Multi-device, Habits, Check-in, Smart Streak, Heatmap, PWA) | Vitest + Playwright + VPS Smoke | **PASS** |
| `TC-25` | Quản lý phiên đa thiết bị (`/profile`) & tự đồng bộ mốc `00:00` | Vitest (`auth.test.ts`) + Manual | **PASS** |
| `TC-26` | Ghi chú nhanh `note`, phân nhóm `timeOfDay`, kéo sắp xếp `sortOrder`, so sánh kỳ trước trên `/insights` | Vitest (`habits.test.ts`, `stats.test.ts`) | **PASS** |
| `TC-27` | Export CSV UTF-8 BOM mở chuẩn Excel tiếng Việt & Export/Import JSON khôi phục nguyên vẹn | Vitest (`stats.test.ts`) + Manual | **PASS** |
| `TC-28` | Gamification 11 huy hiệu trên `/profile` & `/insights` + Streak Freeze nối chuỗi & chặn khi hết `2/2` lượt/tháng | Vitest (`milestones.test.ts`, `stats.test.ts`) | **PASS** |
| `TC-29` | Offline-First Queue (IndexedDB): giữ Optimistic UI khi mất mạng, badge *"Đang chờ đồng bộ (N)"*, tự xả khi `online` | Vitest (`offlineQueue.test.ts`) | **PASS** |
| `TC-30` | Web Push theo múi giờ: bật/tắt tại `/settings`, chọn `reminderTime`, bỏ qua thói quen đã xong, click mở `/` | Vitest (`push.test.ts`) | **PASS** |
| `TC-31` | Oruva AI Habit Coach trên `/insights`: bám sát dữ liệu thật, cache theo ngày, Fallback không lỗi `500` khi thiếu/lỗi Gemini | Vitest (`aiCoach.test.ts`) | **PASS** |
| `TC-32` | Backup `oruva_db` trước migrate, áp dụng migration `0004`–`0006` và deploy `app-oruva-web` lên VPS thành công | VPS Deploy + Smoke Check | **PASS** |
