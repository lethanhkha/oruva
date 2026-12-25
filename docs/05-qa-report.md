# Báo Cáo Kiểm Thử Toàn Diện (QA Report): Oruva v3.0

> **Cập nhật ngày:** 25/12/2026 (Hoàn tất 4/4 Phase Oruva v3.0 & Zero-Downtime CI/CD)  
> **Môi trường kiểm thử:**
> - **Local & CI:** `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test` (Vitest v3.2.7), `npm run build`, `npm run test:e2e` (Playwright Chromium headless)
> - **Production:** Docker container từ `ghcr.io/lethanhkha/oruva:latest` + PostgreSQL 16 + Caddy 2 + `docker rollout`

---

## 1. Tổng Quan Kết Quả Kiểm Chứng v3.0

| Hạng mục kiểm thử | Công cụ | Kết quả | Chi tiết |
| :--- | :--- | :---: | :--- |
| **TypeScript Strict** | `npm run typecheck` | **PASS** | 0 lỗi trên `@oruva/shared`, `@oruva/server`, `@oruva/client` |
| **ESLint** | `npm run lint` | **PASS** | **0 lỗi, 0 cảnh báo** |
| **Prettier Format Gate** | `npm run format:check` | **PASS** | 100% file đạt chuẩn định dạng |
| **Unit & Integration Test** | `npm test` (Vitest v3.2.7) | **PASS** | **10/10 file, 57/57 test cases** đạt |
| **Production Build** | `npm run build` | **PASS** | `shared`, `server`, `client` build sạch (`vite build`) |
| **Playwright E2E Smoke** | `npm run test:e2e` | **PASS** | 5 luồng cốt lõi (`tests/e2e/core-flows.spec.ts`) pass trên Chromium headless với 0 lỗi 500 |
| **Zero-Downtime CI/CD** | GitHub Actions + `docker rollout` | **PASS** | Build image GHCR, backup DB pre-deploy, rolling swap & post-deploy smoke checks (`/api/v1/health`, `/`, `/manifest.webmanifest`, `/sw.js`) |

---

## 2. Phân Bổ Bộ Test Tự Động (10 File / 57 Test Cases)

| File kiểm thử | Số test | Phạm vi phủ sóng |
| :--- | :---: | :--- |
| `shared/src/streak.test.ts` | 9 | Xác thực ngày, ISO weekday, Smart Streak ngày nghỉ/thưởng `+1`, Streak Freeze nối chuỗi & dò ngày bỏ lỡ, `weekly_target` + `computeWeeklyProgress` |
| `shared/src/milestones.test.ts` | 3 | Engine 11 huy hiệu (chuỗi 7/21/30/100, check-in 10/50/100/365, ngày 100% 1/7/30), `nextMilestone` & an toàn giá trị biên |
| `client/src/lib/offlineQueue.test.ts` | 3 | Hàng đợi ngoại tuyến: enqueue + coalesce theo `(habitId, date)`, xả tuần tự khi `online`, dừng an toàn khi lỗi mạng & bỏ mục `404` |
| `server/src/lib/logger.test.ts` | 3 | Structured JSON Logger: ẩn dữ liệu nhạy cảm (`redactSensitive`), lọc ngưỡng `LOG_LEVEL`, gửi & nuốt lỗi `notifyErrorWebhook` |
| `server/src/routes/health.test.ts` | 5 | Healthcheck endpoint, lỗi kết nối DB, route 404, tự sinh/giữ nguyên `X-Request-Id`, đính kèm `requestId` trong lỗi 500 |
| `server/src/routes/auth.test.ts` | 9 | Đăng ký, đăng nhập, rate-limit `429`, đổi mật khẩu, quên/đặt lại mật khẩu, xác thực email, xóa tài khoản, quản lý & thu hồi phiên đa thiết bị |
| `server/src/routes/habits.test.ts` | 9 | CRUD thói quen, ghi chú nhanh `note`, `timeOfDay`, `sortOrder`, lưu trữ/khôi phục, `weekly_target`, `goalDirection: at_most`, `category`, cô lập `user_id` |
| `server/src/routes/stats.test.ts` | 9 | Tổng quan tuần/tháng, so sánh kỳ trước, chi tiết thói quen, Export CSV (UTF-8 BOM + chống formula injection) / JSON v2, Import transaction & idempotent, Streak Freeze atomic quota `2/tháng`, Milestones API |
| `server/src/routes/push.test.ts` | 2 | Web Push subscribe/status/test/unsubscribe, tự xóa endpoint `410 Gone`, scheduler đa múi giờ & chống gửi trùng |
| `server/src/routes/aiCoach.test.ts` | 5 | Oruva AI Habit Coach: fallback thống kê + cache ngày, OpenAI-compatible AI + `/refresh`, hạ cấp êm ái khi lỗi `429`, `effectiveStartDate` + rate limit `/refresh`, trường `action` áp dụng 1 chạm |

---

## 3. Bộ Kiểm Thử Playwright E2E (`tests/e2e/core-flows.spec.ts`)

Chạy trên server in-memory độc lập (`tests/e2e/e2eServer.ts`, không phụ thuộc PostgreSQL ngoài), phủ 5 luồng chính:
1. **Landing → Đăng ký → Onboarding Wizard 3 bước**
2. **Flexible Habits (`weekly_target`, `measurable at_most`) → Check-in + Undo Toast**
3. **Quản lý `/habits`:** Tìm kiếm, lọc theo danh mục, lưu trữ & xem tab `Đã lưu trữ`
4. **Thống kê `/insights`:** Heatmap, `Trợ lý Oruva AI`, nút `Tải JSON` và nút `Chia sẻ thành tích`
5. **Cài đặt, Hồ sơ & Auth Cycle:** Đổi theme `Tối` (`data-theme="dark"`), `/profile`, đăng xuất & đăng nhập lại
