# Oruva v3.0 — Ứng dụng Theo dõi Thói quen Cá nhân (Offline-First PWA + AI Coach)

> **Production URL:** https://oruva.lethanhkha.id.vn  
> **Phiên bản:** v3.0 (Hoàn tất 4/4 Phase theo [docs/09-roadmap-v3-product.md](docs/09-roadmap-v3-product.md))  
> **Hạ tầng:** Single VPS Docker (`ghcr.io/lethanhkha/oruva:latest`, `:3100`, `mem_limit: 192m`, Zero-Downtime `docker rollout`)

Oruva là ứng dụng quản lý thói quen cá nhân (Personal Habit Tracker) tối giản, sinh động, hỗ trợ **Offline-First PWA**, **Mô hình thói quen linh hoạt**, **Web Push theo múi giờ**, **Streak Freeze**, **Gamification** và **Oruva AI Habit Coach** (OpenAI-compatible / Cerebras) — cài đặt trực tiếp như app trên điện thoại và đồng bộ đa thiết bị theo thời gian thực.

---

## Tính năng nổi bật (v3.0)

- **Mô hình thói quen linh hoạt & Nhóm theo buổi:**
  - **Đánh dấu xong (Boolean):** Check-in 1 chạm với spring animation, Undo Toast (**Hoàn tác**) và **ghi chú nhanh 1 dòng** (`note`).
  - **Đếm theo số lượng (Measurable):** Hỗ trợ cả mục tiêu **tối thiểu (`at_least`, ≥)** lẫn thói quen cần hạn chế/bỏ **tối đa (`at_most`, ≤)**, đơn vị tùy chỉnh, nút `-step` / `+step` và nhập số trực tiếp.
  - **Tần suất linh hoạt:** Lặp theo thứ cố định (`specific_days`) hoặc **mục tiêu theo tuần (`weekly_target`, 1–7 ngày/tuần)**.
  - **Quản lý trực quan:** Phân nhóm theo **Danh mục (`category`)**, tìm kiếm, lọc theo nhóm, phân nhóm theo buổi (`Sáng / Chiều / Tối / Bất kỳ`), **kéo-thả sắp xếp** thứ tự (`sortOrder`) và phím tắt Desktop (`N`, `←`, `→`, `T`).
- **Smart Streak Engine & Lá Chắn Bảo Vệ Chuỗi (Streak Freeze):**
  - Ngày nghỉ theo lịch lặp không làm gãy chuỗi; làm thêm ngày nghỉ thưởng `+1`.
  - Streak Freeze atomic (`pg_advisory_xact_lock`): tối đa **2 lượt/tháng** bảo vệ ngày bỏ lỡ gần nhất trong vòng 7 ngày.
- **Onboarding, Gamification & Chia sẻ thành tích:**
  - **Onboarding Wizard 3 bước** giúp tài khoản mới tạo nhanh 1–3 thói quen khởi đầu.
  - **11 huy hiệu** theo 4 hạng (`Đồng / Bạc / Vàng / Kim cương`) trên `/profile` và `/insights`.
  - **Share Progress Card (PNG):** Xuất thẻ tổng kết phong độ bằng Canvas thuần.
- **True Offline-First PWA:**
  - Persist TanStack Query cache vào **IndexedDB** (`oruva-query-cache`) + hàng đợi ghi offline (`oruva-offline-db`) kèm `X-Idempotency-Key` tự xả tuần tự khi có mạng.
  - Service Worker `oruva-shell-v3` (cache-first cho `/assets/*`), banner thông báo cập nhật phiên bản mới (`SKIP_WAITING`) và nút cài đặt PWA tại `/settings`.
- **Web Push Notification theo múi giờ:**
  - Scheduler kiểm tra mỗi phút theo múi giờ từng người dùng, chống gửi trùng qua restart (`last_reminded_date`), chỉ nhắc thói quen chưa hoàn thành và tự dọn endpoint `404`/`410 Gone`.
- **Oruva AI Habit Coach (Actionable AI):**
  - Phân tích dữ liệu 14–30 ngày qua nhà cung cấp **OpenAI-compatible** (mặc định **Cerebras** `qwen-3.8-27b` + fallback tự động `gpt-oss-120b`), cache theo ngày trong PostgreSQL (`ai_coach_reports`) và **Fallback thống kê thông minh** khi chưa có API key.
  - Nút **"Áp dụng đề xuất"** 1 chạm cập nhật trực tiếp khung giờ / mục tiêu thói quen.
- **Tài khoản, Bảo mật & Observability:**
  - Email + Mật khẩu (`bcryptjs`), **Google OAuth 2.0**, **Quên mật khẩu & Xác thực email** qua Resend API, **Tự xóa tài khoản**, quản lý phiên đa thiết bị.
  - CSRF Origin check, `bodyLimit`, rate limit, chống CSV Formula Injection, Export/Import JSON v2 (trong DB transaction).
  - **Structured JSON Logger** (tự động ẩn dữ liệu nhạy cảm), header truy vết **`X-Request-Id`**, và tùy chọn `ERROR_WEBHOOK_URL`.

---

## Kiến trúc & Công nghệ

| Tầng         | Công nghệ                                                                                              |
| :----------- | :----------------------------------------------------------------------------------------------------- |
| **Monorepo** | npm workspaces (`shared/`, `server/`, `client/`)                                                       |
| **Frontend** | React 19, Vite 6, TypeScript, Tailwind CSS v4, TanStack Query v5, `motion`, `lucide-react`, IndexedDB  |
| **Backend**  | Hono (`@hono/node-server`), Zod, `bcryptjs`, Drizzle ORM, `web-push` (VAPID), OpenAI-compatible AI API |
| **Database** | PostgreSQL 16 (`oruva_db` — 9 bảng, Drizzle migrations `0000` → `0009`)                                |
| **Kiểm thử** | Vitest (**10 file / 57 test cases**), Playwright E2E Smoke Suite (5 luồng cốt lõi)                     |
| **Đóng gói** | Docker Multi-stage (`node:22-alpine`), GHCR, Caddy 2 Reverse Proxy + Auto-SSL, `docker rollout`        |

---

## Cấu trúc thư mục

```text
Oruva/
├── shared/                   # Zod schemas, DTOs, Smart Streak + Freeze & Milestones Engine
├── server/                   # Hono REST API, Drizzle ORM, Logger, Push Scheduler, AI Coach & static serving
│   └── drizzle/              # SQL migrations (0000 -> 0009) sinh bởi drizzle-kit
├── client/                   # React 19 + Vite + Tailwind v4 SPA, IndexedDB Cache/Queue & Service Worker v3
├── tests/e2e/                # Playwright E2E smoke suite & in-memory test server
├── docs/                     # PRD, Kiến trúc, Design System, QA, Vận hành & Roadmap v3.0
├── Dockerfile                # Multi-stage production image (< 100 MiB RAM target)
├── docker-compose.yml        # Chạy trọn bộ Oruva + PostgreSQL local qua Docker
├── docker-compose.dev.yml    # PostgreSQL 16 local cho chế độ npm run dev
└── .env.example              # Mẫu biến môi trường (DB, Session, VAPID, AI, Resend, OAuth, Observability)
```

---

## Chạy Local

### Cách 1: Chạy trọn bộ qua Docker (khuyên dùng khi dùng thử nhanh)

```powershell
# Build & khởi động PostgreSQL + Oruva Web (tự chạy migration)
docker compose up -d --build

# Xem log server
docker compose logs -f oruva

# Dừng toàn bộ container
docker compose down
```

Truy cập `http://localhost:3100` trên trình duyệt.

### Cách 2: Chế độ phát triển (Hot Reload)

```powershell
# 1. Cài dependencies
npm install

# 2. Tạo file .env từ mẫu (tùy chọn bổ sung VAPID_*, AI_API_KEY, RESEND_API_KEY, GOOGLE_CLIENT_*)
Copy-Item .env.example .env

# 3. Khởi động PostgreSQL local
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
| `npm run test:e2e`     | Chạy bộ Playwright E2E smoke suite (5 luồng chính)  |
| `npm run db:generate`  | Sinh file SQL migration mới từ Drizzle schema       |
| `npm run db:migrate`   | Áp dụng migration vào PostgreSQL                    |

---

## Triển khai Production (Zero-Downtime CI/CD)

Mỗi khi push code lên nhánh `main`, GitHub Actions (`.github/workflows/ci-cd.yml`) tự động:

1. Chạy `typecheck`, `lint`, `format:check`, `test` và `build`.
2. Build & push Docker image lên **GitHub Container Registry** (`ghcr.io/lethanhkha/oruva:latest`).
3. SSH vào VPS, sao lưu `oruva_db`, pull image mới và **rolling swap 0 giây downtime** bằng `docker rollout oruva-web`.
4. Kiểm tra post-deploy smoke test cho `/api/v1/health`, `/`, `/manifest.webmanifest` và `/sw.js`.

Chi tiết vận hành, biến môi trường và xử lý sự cố xem tại [docs/06-operations-maintenance.md](docs/06-operations-maintenance.md).

---

## Tài liệu dự án (`docs/`)

- [01-product-prd.md](docs/01-product-prd.md) — Đặc tả yêu cầu sản phẩm (PRD)
- [02-system-architecture.md](docs/02-system-architecture.md) — Kiến trúc hệ thống, ERD & API Contract
- [03-ux-flows-wireframes.md](docs/03-ux-flows-wireframes.md) — Luồng trải nghiệm người dùng
- [DESIGN.md](docs/DESIGN.md) — Hệ thống thiết kế (Fresh Mint Light & Cozy Midnight Dark)
- [04-implementation-plan.md](docs/04-implementation-plan.md) — Kế hoạch triển khai & Ma trận nghiệm thu
- [05-qa-report.md](docs/05-qa-report.md) — Báo cáo kiểm thử toàn diện v1.0 → v3.0
- [06-operations-maintenance.md](docs/06-operations-maintenance.md) — Tài liệu vận hành & bảo trì (Zero-Downtime CI/CD)
- [07-roadmap-v1.1-v1.2.md](docs/07-roadmap-v1.1-v1.2.md) — Lộ trình phát triển Oruva v1.1 – v2.0 (9/9 đợt hoàn tất)
- [08-ke-hoach-trien-khai-chi-tiet.md](docs/08-ke-hoach-trien-khai-chi-tiet.md) — Kế hoạch triển khai chi tiết (lưu trữ)
- [09-roadmap-v3-product.md](docs/09-roadmap-v3-product.md) — Lộ trình nâng cấp Oruva v3.0 (4/4 Phase hoàn tất)
