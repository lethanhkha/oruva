# Oruva — Ứng dụng Theo dõi Thói quen Cá nhân

> **Production URL:** https://oruva.lethanhkha.id.vn  
> **Trạng thái:** Đã triển khai lên VPS ZCloudViet (`app-oruva-web`, `:3100`, `~39 MiB RAM`)

Oruva là ứng dụng quản lý thói quen cá nhân (Personal Habit Tracker) tối giản, sinh động, hỗ trợ cài đặt như PWA trên điện thoại và đồng bộ đa thiết bị theo thời gian thực.

---

## Tính năng chính

- **Hai loại thói quen:**
  - **Đánh dấu xong (Boolean):** Check-in 1 chạm với spring animation.
  - **Đếm theo số lượng (Measurable):** Hỗ trợ mục tiêu ngày, đơn vị tùy chỉnh, nút `-step` / `+step`, nhập số trực tiếp và vượt mục tiêu.
- **Smart Streak Engine:**
  - Nghỉ đúng ngày không có lịch lặp không làm gãy chuỗi.
  - Làm thêm vào ngày nghỉ được cộng `+1` vào chuỗi.
  - Ngày hôm nay chưa check-in không làm chuỗi hiển thị về `0`.
  - Bảo toàn lịch sử cũ qua `target_snapshot` khi người dùng thay đổi mục tiêu mới.
- **Màn hình Hôm nay & Thống kê:**
  - Dải chọn 7 ngày trong tuần để check-in bù.
  - Optimistic UI phản hồi tức thì, tự rollback và hiện Toast thử lại khi mất mạng.
  - Heatmap 5 cấp độ màu (8 tuần mini trên Desktop & 6 tháng trên trang Thống kê), lọc Tuần này / Tháng này, chi tiết từng thói quen.
- **Giao diện & Trải nghiệm:**
  - Hai chế độ **Fresh Mint (Light)** và **Cozy Midnight (Dark)**, hỗ trợ theo hệ thống và đồng bộ tài khoản.
  - Responsive hoàn chỉnh (Sidebar Desktop & BottomNav Mobile), phím tắt `Esc`, hỗ trợ PWA (`manifest.webmanifest`, `sw.js`).
- **Bảo mật & Đồng bộ:**
  - Xác thực Email + Mật khẩu (`bcryptjs`), phiên `HttpOnly` cookie lưu hash SHA-256 trong PostgreSQL, rate-limit auth, cô lập dữ liệu theo `user_id`.

---

## Kiến trúc & Công nghệ

| Tầng | Công nghệ |
| :--- | :--- |
| **Monorepo** | npm workspaces (`shared/`, `server/`, `client/`) |
| **Frontend** | React 19, Vite 6, TypeScript, Tailwind CSS v4, TanStack Query v5, `motion`, `lucide-react` |
| **Backend** | Hono (`@hono/node-server`), Zod, `bcryptjs`, Drizzle ORM |
| **Database** | PostgreSQL 16 (`oruva_db`) |
| **Kiểm thử** | Vitest (Unit + API Integration), Playwright (E2E) |
| **Đóng gói** | Docker Multi-stage (`node:22-alpine`), Caddy 2 Reverse Proxy + Auto-SSL |

---

## Cấu trúc thư mục

```text
Oruva/
├── shared/                   # Zod schemas, TypeScript types & Smart Streak Engine
├── server/                   # Hono REST API, Drizzle ORM schema, migrations & static serving
│   └── drizzle/              # SQL migrations sinh bởi drizzle-kit
├── client/                   # React 19 + Vite + Tailwind v4 SPA & PWA assets
├── docs/                     # Tài liệu PRD, Kiến trúc, Design System, Kế hoạch, QA & Vận hành
├── Dockerfile                # Multi-stage production image (< 100 MiB RAM)
├── docker-compose.dev.yml    # PostgreSQL 16 local cho phát triển
└── .env.example              # Mẫu biến môi trường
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

# 2. Tạo file .env từ mẫu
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

| Lệnh | Mô tả |
| :--- | :--- |
| `npm run dev` | Chạy song song server và client ở chế độ dev |
| `npm run build` | Build production cho `shared`, `server` và `client` |
| `npm run typecheck` | Kiểm tra kiểu TypeScript trên cả 3 workspace |
| `npm run lint` | Kiểm tra ESLint toàn bộ dự án |
| `npm run format:check` | Kiểm tra định dạng Prettier |
| `npm test` | Chạy toàn bộ Unit & Integration test bằng Vitest |
| `npm run db:generate` | Sinh file SQL migration mới từ Drizzle schema |
| `npm run db:migrate` | Áp dụng migration vào PostgreSQL |

---

## Triển khai Production (VPS)

Oruva được đóng gói thành 1 container duy nhất (`app-oruva-web`, giới hạn `192m` RAM) và deploy 1-click từ Windows qua script:

```powershell
powershell -ExecutionPolicy Bypass -File T:\VPS_Backups\deploy_to_vps.ps1 -Service oruva-web
```

Chi tiết quy trình vận hành, sao lưu và xử lý sự cố xem tại [docs/06-operations-maintenance.md](docs/06-operations-maintenance.md).

---

## Tài liệu dự án (`docs/`)

- [01-product-prd.md](docs/01-product-prd.md) — Đặc tả yêu cầu sản phẩm (PRD)
- [02-system-architecture.md](docs/02-system-architecture.md) — Kiến trúc hệ thống, ERD & API Contract
- [03-ux-flows-wireframes.md](docs/03-ux-flows-wireframes.md) — Luồng trải nghiệm người dùng
- [DESIGN.md](docs/DESIGN.md) — Hệ thống thiết kế (Fresh Mint Light & Cozy Midnight Dark)
- [04-implementation-plan.md](docs/04-implementation-plan.md) — Kế hoạch triển khai & Ma trận nghiệm thu
- [05-qa-report.md](docs/05-qa-report.md) — Báo cáo kiểm thử toàn diện (Pha 6)
- [06-operations-maintenance.md](docs/06-operations-maintenance.md) — Tài liệu vận hành & bảo trì VPS (Pha 8)
- [07-roadmap-v1.1-v1.2.md](docs/07-roadmap-v1.1-v1.2.md) — Lộ trình phát triển v1.1 – v1.2
