# Lộ Trình Nâng Cấp Oruva v3.0 — Production-Ready Consumer Product

> **Mục tiêu:** Chuyển hóa Oruva từ bản đồ án hoàn thiện (v2.0) thành một sản phẩm thực thụ (Consumer SaaS / PWA Product) có độ chính xác số liệu tuyệt đối, bảo mật chuẩn production, trải nghiệm di động mượt mà (True Offline-First) và quy trình CI/CD tự động.
> **Cập nhật:** 18/12/2026

---

## Tổng Quan 4 Giai Đoạn

| Giai đoạn | Trọng tâm | Mức độ | Trạng thái |
| :---: | :--- | :---: | :---: |
| **Phase 1** | **Độ chính xác dữ liệu, Bảo mật & Ổn định nền tảng** | P0 | `[x]` |
| **Phase 2** | **Luồng Tài khoản (Resend + Google OAuth + Xóa tài khoản), Landing Page & Legal** | P0 | `[x]` |
| **Phase 3** | **Chiều sâu Habit Science, Actionable AI & True Offline-First PWA** | P1 | `[ ]` |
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
- Structured JSON Logger + `X-Request-Id` và tùy chọn hook Error Tracking.
- Playwright E2E smoke suite cho các luồng cốt lõi.
- GitHub Actions CI (`.github/workflows/ci.yml`) chạy `typecheck`, `lint`, `format:check`, `test`, `build`.
