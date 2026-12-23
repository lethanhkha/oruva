# Oruva v2.0 — Ứng dụng Theo dõi Thói quen Cá nhân (PWA + AI Coach)

> **Production URL:** https://oruva.lethanhkha.id.vn  
> **Phiên bản:** v2.0 (Hoàn tất 9/9 đợt phát triển theo [docs/07-roadmap-v1.1-v1.2.md](docs/07-roadmap-v1.1-v1.2.md))  
> **Hạ tầng:** VPS ZCloudViet (`app-oruva-web`, `:3100`, `mem_limit: 192m`)

Oruva là ứng dụng quản lý thói quen cá nhân (Personal Habit Tracker) tối giản, sinh động, hỗ trợ **Offline-First**, **Web Push theo múi giờ**, **Streak Freeze**, **Gamification** và **Oruva AI Habit Coach** — cài đặt trực tiếp như PWA trên điện thoại và đồng bộ đa thiết bị theo thời gian thực.

---

## Tính năng nổi bật (v2.0)

- **Hai loại thói quen & Nhóm theo buổi:**
  - **Đánh dấu xong (Boolean):** Check-in 1 chạm với spring animation và **ghi chú nhanh 1 dòng** (`note`).
  - **Đếm theo số lượng (Measurable):** Mục tiêu ngày, đơn vị tùy chỉnh, nút `-step` / `+step`, nhập số trực tiếp và vượt mục tiêu.
  - Phân nhóm theo khung giờ (`Sáng / Chiều / Tối / Bất kỳ`), sắp xếp thứ tự tùy chỉnh (`sortOrder`) và tự đồng bộ mốc `00:00` theo múi giờ cá nhân.
- **Smart Streak Engine & Lá Chắn Bảo Vệ Chuỗi (Streak Freeze):**
  - Ngày nghỉ theo lịch lặp không làm gãy chuỗi; làm thêm ngày nghỉ thưởng `+1`.
  - Hôm nay chưa check-in chưa bị reset chuỗi về `0`; bảo toàn lịch sử mục tiêu cũ qua `target_snapshot`.
  - **Streak Freeze:** Mỗi tài khoản có tối đa **2 lượt/tháng** để bảo vệ ngày bỏ lỡ gần nhất trong vòng 7 ngày, nối lại chuỗi không bị gãy oan khi ốm/bận.
- **Gamification — Hệ thống Huy hiệu & Cột mốc:**
  - 11 huy hiệu theo 4 hạng (`Đồng / Bạc / Vàng / Kim cương`) cho chuỗi kỷ lục (`7 / 21 / 30 / 100` ngày), tổng lượt check-in (`10 / 50 / 100 / 365`) và ngày đạt 100% (`1 / 7 / 30`), trưng bày kèm thanh tiến độ trên `/profile` và `/insights`.
- **Offline-First Queue (IndexedDB):**
  - Khi mất mạng, các thao tác check-in và ghi chú được lưu vào **IndexedDB** (`oruva-offline-db`) kèm timestamp và `X-Idempotency-Key`, giữ nguyên Optimistic UI và hiển thị badge _"Đang chờ đồng bộ (N)"_ trên `AppShell`.
  - Tự động xả hàng đợi tuần tự lên máy chủ ngay khi có mạng trở lại.
- **Web Push Notification theo múi giờ:**
  - Đặt giờ nhắc (`HH:mm`) cho từng thói quen và bật/tắt thông báo đẩy tại `/settings`.
  - Scheduler kiểm tra mỗi phút theo múi giờ riêng từng người dùng, chỉ nhắc các thói quen có lịch hôm nay và **chưa hoàn thành**, tự dọn endpoint hết hạn (`404`/`410 Gone`).
- **Oruva AI Habit Coach (Gemini API + Fallback thống kê):**
  - Phân tích dữ liệu 14–30 ngày gần nhất (thứ mạnh/yếu, buổi hiệu quả/rớt nhịp, chuỗi, ghi chú `note`) để đưa ra nhận xét và đề xuất điều chỉnh lịch cụ thể trên `/insights`.
  - Tích hợp **Gemini API** kèm cache theo ngày trong PostgreSQL (`ai_coach_reports`) và **Fallback phân tích thống kê thông minh** khi chưa có API key hoặc AI quá tải (không bao giờ trả lỗi 500).
- **Thống kê, So sánh kỳ & Xuất/Nhập dữ liệu:**
  - Heatmap 5 cấp độ màu (8 tuần mini trên `/` & 6 tháng trên `/insights`), điều hướng xem tuần/tháng trước kèm badge chênh lệch (`+X%` / `-X%`).
  - Xuất **CSV UTF-8 BOM** (mở chuẩn tiếng Việt trên Microsoft Excel Windows) và sao lưu / khôi phục **JSON** toàn vẹn.
- **Bảo mật & Quản lý phiên đa thiết bị:**
  - Xác thực Email + Mật khẩu (`bcryptjs`), phiên `HttpOnly` cookie lưu hash SHA-256 trong PostgreSQL, quản lý & đăng xuất từ xa các thiết bị đang đăng nhập, rate-limit auth và cô lập dữ liệu theo `user_id`.

---

## Kiến trúc & Công nghệ

| Tầng         | Công nghệ                                                                                             |
| :----------- | :---------------------------------------------------------------------------------------------------- |
| **Monorepo** | npm workspaces (`shared/`, `server/`, `client/`)                                                      |
| **Frontend** | React 19, Vite 6, TypeScript, Tailwind CSS v4, TanStack Query v5, `motion`, `lucide-react`, IndexedDB |
| **Backend**  | Hono (`@hono/node-server`), Zod, `bcryptjs`, Drizzle ORM, `web-push` (VAPID), Gemini REST API         |
| **Database** | PostgreSQL 16 (`oruva_db` — 7 bảng, Drizzle migrations `0000` → `0006`)                               |
| **Kiểm thử** | Vitest (Unit + API Integration — 9 file / 43 test cases), Playwright (E2E)                            |
| **Đóng gói** | Docker Multi-stage (`node:22-alpine`), Caddy 2 Reverse Proxy + Auto-SSL                               |

---

## Cấu trúc thư mục

```text
Oruva/
├── shared/                   # Zod schemas, DTOs, Smart Streak + Freeze & Milestones Engine
├── server/                   # Hono REST API, Drizzle ORM schema, Push Scheduler, AI Coach & static serving
│   └── drizzle/              # SQL migrations (0000 -> 0006) sinh bởi drizzle-kit
├── client/                   # React 19 + Vite + Tailwind v4 SPA, IndexedDB Offline Queue & Service Worker
├── docs/                     # PRD, Kiến trúc, Design System, Kế hoạch, QA, Vận hành & Roadmap v2.0
├── Dockerfile                # Multi-stage production image (< 100 MiB RAM)
├── docker-compose.dev.yml    # PostgreSQL 16 local cho phát triển
└── .env.example              # Mẫu biến môi trường (DB, Session, VAPID, Gemini)
```

---

## Chạy môi trường phát triển (Local)

### 1. Yêu cầu tiên quyết

- Node.js 22+ và npm 10+
- Docker (hoặc PostgreSQL 16 local đang chạy ở cổng `5432`)

### 2. Khởi tạo & Chạy

```powershell
# 1. Cài dependencies cho toàn bộ workspace
npm install

# 2. Tạo file .env từ mẫu (tùy chọn bổ sung VAPID_* và GEMINI_API_KEY)
Copy-Item .env.example .env

# 3. Khởi động PostgreSQL local (nếu dùng Docker)
docker compose -f docker-compose.dev.yml up -d

# 4. Chạy migration tạo bảng
npm run db:migrate

# 5. Chạy đồng thời Server (:3100) và Client (:5173)
npm run dev
```

Truy cập `http://localhost:5173` trên trình duyệt.

---

## Các lệnh thường dùng

| Lệnh                   | Mô tả                                               |
| :--------------------- | :-------------------------------------------------- |
| `npm run dev`          | Chạy song song server và client ở chế độ dev        |
| `npm run build`        | Build production cho `shared`, `server` và `client` |
| `npm run typecheck`    | Kiểm tra kiểu TypeScript trên cả 3 workspace        |
| `npm run lint`         | Kiểm tra ESLint toàn bộ dự án                       |
| `npm run format:check` | Kiểm tra định dạng Prettier                         |
| `npm test`             | Chạy toàn bộ Unit & Integration test bằng Vitest    |
| `npm run db:generate`  | Sinh file SQL migration mới từ Drizzle schema       |
| `npm run db:migrate`   | Áp dụng migration vào PostgreSQL                    |

---

## Triển khai Production (VPS)

Oruva được đóng gói thành 1 container duy nhất (`app-oruva-web`, giới hạn `192m` RAM) và deploy 1-click từ Windows qua script:

```powershell
powershell -ExecutionPolicy Bypass -File T:\VPS_Backups\deploy_to_vps.ps1 -Service oruva-web
```

Chi tiết quy trình sao lưu DB, cấu hình VAPID/Gemini và xử lý sự cố xem tại [docs/06-operations-maintenance.md](docs/06-operations-maintenance.md).

---

## Tài liệu dự án (`docs/`)

- [01-product-prd.md](docs/01-product-prd.md) — Đặc tả yêu cầu sản phẩm (PRD)
- [02-system-architecture.md](docs/02-system-architecture.md) — Kiến trúc hệ thống, ERD & API Contract
- [03-ux-flows-wireframes.md](docs/03-ux-flows-wireframes.md) — Luồng trải nghiệm người dùng
- [DESIGN.md](docs/DESIGN.md) — Hệ thống thiết kế (Fresh Mint Light & Cozy Midnight Dark)
- [04-implementation-plan.md](docs/04-implementation-plan.md) — Kế hoạch triển khai & Ma trận nghiệm thu
- [05-qa-report.md](docs/05-qa-report.md) — Báo cáo kiểm thử toàn diện v1.0 → v2.0
- [06-operations-maintenance.md](docs/06-operations-maintenance.md) — Tài liệu vận hành & bảo trì VPS
- [07-roadmap-v1.1-v1.2.md](docs/07-roadmap-v1.1-v1.2.md) — Lộ trình phát triển Oruva v1.1 – v2.0 (9/9 đợt hoàn tất)
- [08-ke-hoach-trien-khai-chi-tiet.md](docs/08-ke-hoach-trien-khai-chi-tiet.md) — Kế hoạch triển khai chi tiết bộ 3 đồ án
