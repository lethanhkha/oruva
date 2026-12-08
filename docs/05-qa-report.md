# Pha 6 — Báo Cáo Kiểm Thử Toàn Diện (QA Report): Oruva

> **Ngày kiểm thử:** 05/12/2026  
> **Môi trường kiểm thử:**
> - **Local Production Build:** `npm run build` + `node server/dist/index.js` + PostgreSQL 16 local
> - **VPS Production Container:** `app-oruva-web` (`node:22-alpine`) + `infra-postgres` (PostgreSQL 16) + `infra-caddy`

---

## 1. Tổng Quan Kết Quả

| Hạng mục kiểm thử | Công cụ | Kết quả | Chi tiết |
| :--- | :--- | :---: | :--- |
| **TypeScript Strict** | `npm run typecheck` | **PASS** | 0 lỗi trên `@oruva/shared`, `@oruva/server`, `@oruva/client` |
| **ESLint** | `npm run lint` | **PASS** | 0 lỗi, 0 cảnh báo |
| **Unit & Integration Test** | `npm test` (Vitest v3.2.7) | **PASS** | **5/5 file, 22/22 test** đạt |
| **Production Build** | `npm run build` | **PASS** | `shared`, `server`, `client` build sạch (`vite build` 2.94s) |
| **E2E & Visual QA** | Playwright (Chromium headless) | **PASS** | Toàn bộ kịch bản `TC-01` → `TC-24` (trên local build) đạt, 0 page error |
| **VPS Container & RAM** | Docker + `docker stats` | **PASS** | `Up (healthy)`, RAM runtime **`39.03 MiB / 192 MiB`** (`< 100 MiB`) |

---

## 2. Kết Quả Chi Tiết Theo Ma Trận Nghiệm Thu (`TC-01` → `TC-24`)

| Mã ca | Kịch bản kiểm tra | Phương thức | Kết quả |
| :---: | :--- | :--- | :---: |
| `TC-01` | `GET /api/v1/health` trả `200 OK` (`{ status: "ok", db: "connected" }`) | Vitest + E2E + VPS Smoke | **PASS** |
| `TC-02` | Chuyển đổi Light (`Fresh Mint`) ↔ Dark (`Cozy Midnight`) cập nhật `data-theme` mượt mà | Playwright E2E | **PASS** |
| `TC-03` | Responsive Desktop (`1440×900`) và Mobile (`390×844`) không tràn ngang | Playwright E2E | **PASS** |
| `TC-04` | Đăng ký tài khoản hợp lệ vào `/`; đăng ký trùng email trả `409` với thông báo tiếng Việt | Vitest + Playwright E2E | **PASS** |
| `TC-05` | Đăng nhập sai mật khẩu báo lỗi tiếng Việt; vượt ngưỡng rate-limit trả `429` | Vitest (`auth.test.ts`) | **PASS** |
| `TC-06` | Đăng nhập 2 ngữ cảnh trình duyệt độc lập; cập nhật tên ở máy 1 đồng bộ sang máy 2 | Playwright E2E | **PASS** |
| `TC-07` | Đăng xuất xóa session, clear cookie; gọi lại `/api/v1/auth/me` trả `401` | Vitest + Playwright E2E | **PASS** |
| `TC-08` | Tạo thói quen Đánh dấu xong (`Thiền QA`) hiển thị đúng trên `/` và `/habits` | Playwright E2E | **PASS** |
| `TC-09` | Tạo thói quen Đếm theo số lượng (`Đọc sách QA`, mục tiêu `20 trang`, bước `5`) | Vitest + Playwright E2E | **PASS** |
| `TC-10` | Lưu trữ (Archive) sang tab `Đã lưu trữ` và Khôi phục lại đầy đủ lịch sử | Playwright E2E | **PASS** |
| `TC-11` | **Cô lập bảo mật:** User B gọi `PATCH` / `DELETE` / `PUT log` vào `habitId` của User A trả `404` | Vitest + Playwright E2E | **PASS** |
| `TC-12` | Check-in 1 chạm thói quen Có/Không chuyển ngay xuống nhóm *Đã hoàn thành* | Playwright E2E | **PASS** |
| `TC-13` | Bấm `+5` lên `20 / 20 trang` (hoàn thành), vượt mục tiêu `25 / 20`, bấm `-5` về `15 / 20` | Playwright E2E | **PASS** |
| `TC-14` | Check-in bù ngày hôm qua lưu đúng `log_date`, không ghi đè hôm nay | Playwright E2E | **PASS** |
| `TC-15` | Ngắt mạng (offline) khi check-in → Optimistic UI tự rollback và hiện Toast lỗi tiếng Việt | Playwright E2E | **PASS** |
| `TC-16` | Đổi mục tiêu từ `20` lên `30` → log hôm qua vẫn giữ `completed = true` và `targetSnapshot = 20` | Playwright E2E | **PASS** |
| `TC-17` | Smart Streak: nghỉ ngày không có lịch không gãy chuỗi; làm thêm ngày nghỉ `+1` | Vitest (`streak.test.ts`) | **PASS** |
| `TC-18` | Smart Streak: hôm nay chưa check-in chưa bị reset chuỗi về `0` | Vitest (`streak.test.ts`) | **PASS** |
| `TC-19` | Trang `/insights`: chuyển `Tuần này` ↔ `Tháng này`, hiển thị Heatmap & KPI | Vitest + Playwright E2E | **PASS** |
| `TC-20` | Trang `/habits/:id` hiển thị đúng thông tin và thống kê riêng của thói quen | Playwright E2E | **PASS** |
| `TC-21` | Empty State hiển thị 3 chip tạo nhanh; bấm `Uống 2000 ml nước` tạo thói quen ngay | Playwright E2E | **PASS** |
| `TC-22` | Kiểm tra điều hướng bàn phím (`Esc` đóng Modal), trang `/guide`, không lỗi console/JS | Playwright E2E | **PASS** |
| `TC-23` | Build Docker production trên VPS, migration tự động thành công, RAM **`39.03 MiB`** (`< 100 MiB`) | VPS Docker + `docker stats` | **PASS** |
| `TC-24` | `GET /manifest.webmanifest` và `GET /sw.js` trả `200 OK`, JSON PWA hợp lệ (`standalone`, >= 2 icons) | Playwright E2E + VPS Smoke | **PASS** |

---

## 3. Ghi Nhận & Lưu Ý Sau Kiểm Thử

1. **Hiệu năng bộ nhớ vượt kỳ vọng:** Container `app-oruva-web` chạy production trên VPS chỉ tiêu thụ **~39 MiB RAM** (giới hạn đặt là `192 MiB`), rất an toàn cho VPS 1 GB RAM.
2. **Dọn dữ liệu QA:** Toàn bộ tài khoản kiểm thử (`qa-*@oruva.test`) phát sinh trong quá trình chạy Playwright trên local đã được xóa sạch khỏi database sau khi kiểm thử.
3. **DNS & HTTPS Public:** Đã tạo bản ghi DNS `A` (`oruva -> 180.93.102.228`, DNS only) trên Cloudflare; `infra-caddy` đã cấp thành công chứng chỉ SSL Let's Encrypt và xác minh `https://oruva.lethanhkha.id.vn/api/v1/health`, `/`, `/manifest.webmanifest` đều trả về **`HTTP 200`**.
