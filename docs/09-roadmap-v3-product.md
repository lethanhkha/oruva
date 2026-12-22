# Lộ Trình Nâng Cấp Oruva v3.0 — Production-Ready Consumer Product

> **Mục tiêu:** Chuyển hóa Oruva từ bản đồ án hoàn thiện (v2.0) thành một sản phẩm thực thụ (Consumer SaaS / PWA Product) có độ chính xác số liệu tuyệt đối, bảo mật chuẩn production, trải nghiệm di động mượt mà (True Offline-First) và quy trình CI/CD tự động.
> **Cập nhật:** 18/12/2026

---

## Tổng Quan 4 Giai Đoạn

| Giai đoạn | Trọng tâm | Mức độ | Trạng thái |
| :---: | :--- | :---: | :---: |
| **Phase 1** | **Độ chính xác dữ liệu, Bảo mật & Ổn định nền tảng** | P0 | `[x]` |
| **Phase 2** | **Luồng Tài khoản (Resend + Google OAuth + Xóa tài khoản), Landing Page & Legal** | P0 | `[x]` |
| **Phase 3** | **Chiều sâu Habit Science, Actionable AI & True Offline-First PWA** | P1 | `[x]` |
| **Phase 4** | **Observability, Kiểm thử E2E & GitHub Actions CI/CD** | P1/P2 | `[ ]` |

---

## Phase 1 — Độ Chính Xác Dữ Liệu, Bảo Mật & Ổn Định Nền Tảng (P0)
- **Độ chính xác thống kê & AI Coach (`statsService`, `aiCoachService`):** Giới hạn ngày bắt đầu tính lịch theo `effectiveStartDate = min(createdDate, earliestLogDate)` để không phạt tỷ lệ hoàn thành hoặc báo "bỏ lỡ" cho các ngày trước khi tạo thói quen.
- **Múi giờ & Streak Freeze Atomic (`habitService`, `habitRepository`):** Truyền đúng `timezone` người dùng khi tính streak thói quen lưu trữ; bọc thao tác kiểm tra & cấp Streak Freeze trong DB transaction với `pg_advisory_xact_lock`.
- **Gia cố Bảo mật & Export/Import:**
  - Middleware kiểm tra `Origin`/`Referer` (`csrfOrigin`) cho mọi request ghi dữ liệu trong production.
  - `bodyLimit` của Hono (100 KB mặc định, 2 MB cho `/stats/import`) bảo vệ RAM 192 MiB.
  - Rate limit theo `userId`/IP cho `/auth/change-password`, `/stats/ai-coach/refresh`, `/stats/import`, `/push/test`.
  - Chống CSV Formula Injection (`=`, `+`, `-`, `@`, `\t`, `\r`) khi xuất Excel.
  - Nâng cấp Export/Import JSON (schema v2, tương thích ngược v1) bảo toàn cả `streakFreezes` và chạy `importData` trong DB transaction.
- **Push Scheduler Bền Vững & Graceful Shutdown:**
  - Thêm `habits.last_reminded_date` (migration `0007`) chống gửi trùng qua restart container, bỏ N+1 query trong vòng lặp nhắc nhở.
  - Dọn `ai_coach_reports` quá 30 ngày định kỳ và thêm force-exit timeout 10 giây khi shutdown.
- **Frontend Resilience & Clean Lint:**
  - `ErrorBoundary`, `NotFoundPage`, tách chunk theo route (`React.lazy` + `Suspense`) và xử lý sạch toàn bộ 7 cảnh báo ESLint.

---

## Phase 2 — Luồng Tài Khoản Chuẩn Product, Landing Page & Trust (P0)
- **Quên mật khẩu & Xác thực email (Resend API):** Bảng `auth_tokens`, cột `users.email_verified_at`, `emailService.ts` dùng Resend HTTP API, chống dò email (anti-enumeration), trang `ForgotPasswordPage`, `ResetPasswordPage`, `VerifyEmailPage`.
- **Xóa tài khoản tự phục vụ (`DELETE /api/v1/auth/me`):** Xác nhận mật khẩu + gợi ý sao lưu JSON trên `/profile`.
- **Google OAuth 2.0:** Đăng nhập/đăng ký 1 chạm (PKCE + state cookie), liên kết tài khoản an toàn.
- **Landing Page, Legal & SEO:** Trang giới thiệu Oruva cho khách vãng lai, `/privacy`, `/terms`, OpenGraph & Twitter Card.

---

## Phase 3 — Chiều Sâu Sản Phẩm, Actionable AI & True Offline-First (P1)
- **Mô hình thói quen linh hoạt:** Mục tiêu theo tuần (`X buổi/tuần`), thói quen cần bỏ (`at_most`), danh mục & tìm kiếm trên `/habits`.
- **Delight & Retention:** Onboarding Wizard 3 bước cho tài khoản mới; nút **"Áp dụng đề xuất"** 1 chạm trên `AiHabitCoachCard`; kéo-thả sắp xếp; Undo Toast; phím tắt Desktop; Shareable Streak Card (PNG).
- **True Offline-First PWA:** Persist TanStack Query cache vào IndexedDB; Service Worker precache bundle + thông báo có bản cập nhật mới; PWA Install Prompt.

---

## Phase 4 — Observability, Kiểm Thử Tự Động & CI/CD (P1/P2)
> **Quyết định đã chốt (20/12/2026):** Dùng **Webhook nhẹ (`ERROR_WEBHOOK_URL`)** thay cho Sentry để giữ RAM container 192 MiB nhẹ nhàng; chạy **Playwright E2E ở local + kích hoạt thủ công (`workflow_dispatch`)** trên GitHub Actions để giữ tốc độ auto-deploy ~3 phút.

### Lịch trình 3 ngày (21/12 – 23/12/2026)
- **Ngày 1 — Thứ Hai, 21/12/2026 (Observability & Error Tracking):**
  - `[x]` Tạo Structured JSON Logger zero-dependency (`server/src/lib/logger.ts`) tự động ẩn (`redact`) trường nhạy cảm (`password`, `token`, `cookie`, `authorization`, `secret`).
  - `[x]` Bổ sung middleware `requestLogger` (`server/src/middleware/requestLogger.ts`) gắn mã truy vết `X-Request-Id`, đo `durationMs`, và log 1 dòng JSON cho `/api/*`.
  - `[x]` Thêm biến tùy chọn `LOG_LEVEL` và `ERROR_WEBHOOK_URL` vào `server/src/config/env.ts` & `.env.example`; gửi cảnh báo lỗi 5xx async không chặn request.
  - `[x]` Cập nhật `errorHandler.ts` & `app.ts` trả `requestId` trong lỗi 500; bổ sung unit test cho `X-Request-Id` trong `server/src/routes/health.test.ts`.
- **Ngày 2 — Thứ Ba, 22/12/2026 (Playwright E2E Smoke Suite):**
  - `[x]` Cài `@playwright/test`, thêm script `npm run test:e2e` trong `package.json` và tạo `playwright.config.ts`.
  - `[x]` Viết `tests/e2e/core-flows.spec.ts` phủ 5 luồng: (1) Landing → Đăng ký → Onboarding 3 bước, (2) Flexible Habits (`boolean`, `weekly_target`, `at_most`) → Check-in + Undo Toast, (3) Tìm kiếm/lọc/lưu trữ trên `/habits`, (4) Heatmap + AI Coach + Export + Share PNG trên `/insights`, (5) Đổi theme `/settings` + `/profile` + đăng xuất/đăng nhập lại.
- **Ngày 3 — Thứ Tư, 23/12/2026 (Hoàn thiện CI/CD & Chốt v3.0):**
  - `[ ]` Chuẩn hóa format toàn repo (`npm run format`) và bật gate `npm run format:check` trong `.github/workflows/ci-cd.yml`.
  - `[ ]` Thêm tùy chọn chạy E2E thủ công (`workflow_dispatch`), nâng cấp `actions/checkout` & `actions/setup-node` hết cảnh báo Node 20 deprecation.
  - `[ ]` Mở rộng post-deploy smoke test kiểm tra HTTP 200 cho `/`, `/api/v1/health`, `/manifest.webmanifest` và `/sw.js`.
  - `[ ]` Chạy full kiểm thử (`typecheck`, `lint`, `format:check`, `test`, `test:e2e`, `build`), deploy production và đánh dấu `[x]` Phase 4.
