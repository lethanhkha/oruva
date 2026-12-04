# Pha 2 — Tài Liệu Kiến Trúc Hệ Thống & Công Nghệ: Oruva

> **Phiên bản:** 1.0  
> **Ngày lập:** 04/12/2026  
> **Trạng thái:** Đã duyệt **Gate 2** (04/12/2026)  
> **Tham chiếu:** [01-product-prd.md](file:///t:/Website/Oruva/docs/01-product-prd.md) · [VPS_OPERATIONS_HANDOFF.md](file:///T:/VPS_Backups/VPS_OPERATIONS_HANDOFF.md)

---

## 1. Quyết Định Công Nghệ — ADR (Architecture Decision Records)

Hạ tầng mục tiêu là **VPS ZCloudViet Cloud Nano** (`180.93.102.228`): **1 vCPU, 1 GB RAM** (còn trống ~369 MiB + 3.5 GB Swap), **20 GB Disk** (trống ~5.0 GB), đã có sẵn **Docker + Caddy 2 + Shared PostgreSQL 16 (`infra-postgres`) + Shared Redis 7 (`infra-redis`)** trên mạng Docker `web_net`.

| Hạng mục | Công nghệ chọn | Lý do chọn | Đánh đổi (Trade-offs) |
| :--- | :--- | :--- | :--- |
| **Kiến trúc đóng gói** | **Single-container Monolith** (`app-oruva-web`, `:3100`) | 1 container Node 22 Alpine phục vụ cả API lẫn static build SPA → tiêu thụ chỉ **~50–70 MiB RAM**, không tốn overhead 2 container, cùng origin nên không cần cấu hình CORS phức tạp và cookie `SameSite=Lax` hoạt động mượt | Khi sau này cần scale tách riêng Frontend ra CDN (Cloudflare Pages) sẽ cần bật CORS; hoàn toàn dễ tách vì `client/` và `server/` đã tách thư mục độc lập |
| **Frontend** | **React 19 + Vite 6 + TypeScript + Tailwind CSS v4** | Hệ sinh thái mạnh nhất, build ra static bundle gọn nhẹ, không cần SSR server nặng RAM như Next.js (Next.js standalone thường ngốn 150–250 MiB RAM + build nặng trên VPS 1 GB) | Không có SSR cho SEO — hoàn toàn phù hợp vì Oruva là app cá nhân sau màn hình đăng nhập |
| **Hiệu ứng & Icon** | **`motion` (Framer Motion) + `lucide-react`** | Đáp ứng đúng yêu cầu phong cách Gen Z sinh động, spring micro-interactions mượt mà, hỗ trợ `MotionConfig reducedMotion="user"`; icon đồng nhất, sắc nét | Cần dùng `LazyMotion` hoặc import chọn lọc để giữ kích thước bundle JS nhỏ gọn |
| **State & Data Fetching** | **TanStack Query v5** | Chuẩn vàng cho Optimistic UI (chạm check-in phản hồi tức thì, tự rollback khi lỗi mạng), tự động refetch khi chuyển tab/thiết bị, caching gọn sạch | Thêm ~13 KB gzipped — hoàn toàn xứng đáng cho độ tin cậy đồng bộ đa thiết bị |
| **Backend** | **Hono (`@hono/node-server`) + TypeScript** | Siêu nhẹ, tốc độ cao, cú pháp sạch, có middleware chính chủ (`serveStatic`, `secureHeaders`, `cookie`), tương thích hoàn hảo với Zod validation và unit test không cần mở port thật | Hệ sinh thái plugin nhỏ hơn Express nhưng đủ toàn bộ tính năng cho REST API của Oruva |
| **Database & ORM** | **Shared PostgreSQL 16 (`oruva_db`) + Drizzle ORM + `drizzle-kit`** | Tận dụng trực tiếp `infra-postgres` sẵn có (0 MiB RAM tăng thêm cho DB). Drizzle nhẹ hơn Prisma rất nhiều (không cần binary query engine ~40 MB), type-safe 100%, sinh SQL tường minh | Migration SQL bằng `drizzle-kit` đòi hỏi kiểm tra file SQL sinh ra trước khi chạy production (thực tế đây là điểm cộng về độ an toàn) |
| **Xác thực (Auth)** | **Email + Password (`bcryptjs`) + Session Cookie (`HttpOnly`)** | Thu hồi phiên ngay lập tức khi đăng xuất từng thiết bị (khác JWT stateless), chống đánh cắp token qua XSS nhờ `HttpOnly` cookie, đơn giản và an toàn tuyệt đối | Mỗi request cần tra cứu phiên (1 truy vấn index siêu nhanh < 1 ms trên Postgres cục bộ, hoặc cache ngắn nếu cần) |
| **Validation** | **Zod (dùng chung tại `shared/`)** | Một nguồn chân lý duy nhất cho schema request/response giữa Frontend form và Backend API, trả thông báo lỗi tiếng Việt thống nhất | Cần đồng bộ cấu trúc workspace TypeScript giữa `shared/`, `client/`, `server/` |
| **Kiểm thử** | **Vitest** | Chạy cực nhanh cho cả Unit Test (`Streak Engine`, date/timezone utils) và API Integration Test (`app.request(...)` của Hono) | Không cần thêm Jest |

---

## 2. Kiến Trúc Tổng Thể & Luồng Dữ Liệu

### 2.1. Sơ đồ triển khai trên VPS ZCloudViet
```mermaid
flowchart TB
    subgraph Internet["Người dùng (PC & Mobile PWA)"]
        Browser["Trình duyệt / PWA<br/>https://oruva.lethanhkha.id.vn"]
    end

    subgraph VPS["VPS ZCloudViet 180.93.102.228 (Docker web_net)"]
        Caddy["infra-caddy<br/>Reverse Proxy + Auto-SSL Let's Encrypt"]
        
        subgraph OruvaContainer["app-oruva-web (:3100 · Node 22 Alpine · ~60 MiB RAM)"]
            Hono["Hono HTTP Server"]
            Static["Static Assets (Vite dist/)"]
            API["REST API (/api/v1/*)<br/>Auth · Habits · Logs · Stats"]
            Engine["Domain Services<br/>Streak Engine · Timezone Utils"]
            Hono --> Static
            Hono --> API
            API --> Engine
        end

        PG["infra-postgres (PostgreSQL 16)<br/>Database: oruva_db"]
        Redis["infra-redis (Redis 7)<br/>Rate Limit (tùy chọn)"]
    end

    Browser -->|HTTPS 443| Caddy
    Caddy -->|HTTP :3100| Hono
    API -->|Drizzle ORM / TCP 5432| PG
    API -.->|Auth Rate Limit| Redis
```

### 2.2. Luồng Check-in Optimistic UI & Đồng bộ đa thiết bị
```mermaid
sequenceDiagram
    actor User as Người dùng (Mobile/PC)
    participant UI as React + TanStack Query
    participant API as Hono API (/api/v1/logs)
    participant DB as PostgreSQL (oruva_db)

    User->>UI: Chạm check-in hoặc bấm +250 ml
    UI->>UI: Optimistic update UI + Animation tức thì
    UI->>API: PUT /api/v1/habits/:id/logs/:date (Cookie session)
    API->>API: Xác thực session + Validate Zod + Check quyền sở hữu
    API->>DB: UPSERT habit_logs (habit_id, log_date, value, completed)
    DB-->>API: Bản ghi log mới nhất
    API->>API: Tính lại Current & Longest Streak cho habit
    API-->>UI: 200 OK { log, streak }
    UI->>UI: Đồng bộ state thật + Invalidate cache Stats/Heatmap
    Note over UI,API: Nếu lỗi mạng / 5xx → TanStack Query tự rollback về trạng thái trước + Toast báo lỗi
```

---

## 3. Mô Hình Dữ Liệu (Database Schema & ERD — `oruva_db`)

### 3.1. Sơ đồ ERD
```mermaid
erDiagram
    USERS ||--o{ SESSIONS : "has"
    USERS ||--o{ HABITS : "owns"
    USERS ||--o{ HABIT_LOGS : "records"
    HABITS ||--o{ HABIT_LOGS : "tracks"

    USERS {
        uuid id PK
        varchar email UK "Not null, lowercase"
        varchar password_hash "Not null"
        varchar display_name "Not null"
        varchar timezone "Default Asia/Ho_Chi_Minh"
        varchar theme_preference "system|light|dark"
        timestamptz created_at
        timestamptz updated_at
    }

    SESSIONS {
        uuid id PK
        uuid user_id FK
        varchar token_hash UK "SHA-256 hex of raw token"
        varchar user_agent "Device info"
        timestamptz expires_at "30 days sliding"
        timestamptz created_at
    }

    HABITS {
        uuid id PK
        uuid user_id FK
        varchar name "Max 80 chars"
        varchar description "Optional, max 240 chars"
        varchar type "boolean | measurable"
        numeric target_value "Default 1, > 0"
        varchar unit "Optional, e.g. ml, trang"
        numeric step_value "Default 1, > 0"
        smallint_arr schedule_days "1=T2 .. 7=CN, non-empty"
        varchar color_token "Semantic palette key"
        varchar icon_name "Lucide icon key"
        integer sort_order "Default 0"
        boolean is_archived "Default false"
        timestamptz archived_at "Nullable"
        timestamptz created_at
        timestamptz updated_at
    }

    HABIT_LOGS {
        uuid id PK
        uuid habit_id FK
        uuid user_id FK
        date log_date "YYYY-MM-DD in user timezone"
        numeric value "Default 0, >= 0"
        numeric target_snapshot "Target at time of logging"
        boolean completed "Derived on write, preserved in history"
        timestamptz created_at
        timestamptz updated_at
    }
```

### 3.2. Chi tiết ràng buộc, Index & Quyết định thiết kế quan trọng
1. **Bảo toàn lịch sử khi đổi mục tiêu (`target_snapshot` & `completed`):**
   - Bảng `habit_logs` lưu trực tiếp `target_snapshot` và cờ `completed` tại thời điểm người dùng ghi nhận trong ngày. Nhờ đó, nếu người dùng đổi `target_value` của thói quen trong tương lai (vd từ `10 trang` lên `20 trang`), lịch sử `completed` của các ngày trước đó **không bao giờ bị sai lệch** (đúng Quy tắc 5.3 trong PRD).
2. **Kiểu ngày `log_date` là `DATE` (`YYYY-MM-DD`):**
   - Lưu ngày lịch thuần theo múi giờ của người dùng (`Asia/Ho_Chi_Minh`) thay vì `TIMESTAMPTZ`, triệt tiêu hoàn toàn bug lệch ngày lúc 00:00 khi VPS chạy múi giờ `UTC`.
3. **Các ràng buộc toàn vẹn & Chỉ mục (Indexes):**
   - `users_email_unique`: `UNIQUE (email)` (luôn chuẩn hóa `trim().toLowerCase()` trước khi lưu/truy vấn).
   - `sessions_token_hash_unique`: `UNIQUE (token_hash)` + `INDEX (user_id)` để xác thực cực nhanh và hỗ trợ thu hồi phiên.
   - `habits_user_active_idx`: `INDEX (user_id, is_archived, sort_order, created_at)`.
   - `habit_logs_habit_date_unique`: `UNIQUE (habit_id, log_date)` để hỗ trợ `INSERT ... ON CONFLICT DO UPDATE` (upsert an toàn khi người dùng bấm `+step` liên tục).
   - `habit_logs_user_date_idx`: `INDEX (user_id, log_date DESC)` để truy vấn màn hình Hôm nay, Heatmap và Thống kê tuần/tháng trong vài mili-giây.
   - `ON DELETE CASCADE`: xóa `habit` vĩnh viễn sẽ tự dọn sạch `habit_logs` liên quan; xóa `user` sẽ tự dọn sạch `sessions`, `habits`, `habit_logs`.
4. **Chiến lược Migration:**
   - Quản lý bằng `drizzle-kit generate` (sinh file SQL migration có version trong `server/drizzle/`) và chạy tự động qua `drizzle-kit migrate` (hoặc script `migrate.ts`) trước khi khởi động server.
   - Trên Production VPS: luôn chạy `pg_dump` sao lưu `oruva_db` trước khi áp dụng bất kỳ migration mới nào.

---

## 4. Hợp Đồng Giao Tiếp (API Contract — `/api/v1/*`)

Tất cả endpoint trả về `application/json; charset=utf-8`.

### 4.1. Định dạng lỗi chuẩn
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Tên thói quen không được để trống",
    "details": {
      "name": ["Tối thiểu 1 ký tự"]
    }
  }
}
```
Mã trạng thái HTTP chuẩn: `200 OK`, `201 Created`, `400 Bad Request`, `401 Unauthorized`, `404 Not Found`, `409 Conflict`, `429 Too Many Requests`, `500 Internal Server Error`.

### 4.2. Danh sách Endpoint

#### Hệ thống
| Method | Endpoint | Auth | Mô tả |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/v1/health` | Không | Kiểm tra sức khỏe server + kết nối PostgreSQL (`{ status: "ok", db: "connected" }`) |

#### Xác thực & Hồ sơ (Auth & Profile)
| Method | Endpoint | Auth | Đầu vào chính | Đầu ra |
| :--- | :--- | :---: | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Không | `{ email, password, displayName, timezone? }` | `201` `{ user }` + Set `HttpOnly` cookie `oruva_session` |
| `POST` | `/api/v1/auth/login` | Không | `{ email, password }` | `200` `{ user }` + Set `HttpOnly` cookie |
| `POST` | `/api/v1/auth/logout` | Có | — | `200` `{ ok: true }` + Xóa session DB & clear cookie |
| `GET` | `/api/v1/auth/me` | Có | — | `200` `{ user }` (hoặc `401` nếu chưa đăng nhập) |
| `PATCH` | `/api/v1/auth/me` | Có | `{ displayName?, timezone?, themePreference? }` | `200` `{ user }` |
| `POST` | `/api/v1/auth/change-password` | Có | `{ currentPassword, newPassword }` | `200` `{ ok: true }` (thu hồi các phiên khác nếu cần) |

#### Quản lý Thói quen (Habits)
| Method | Endpoint | Auth | Đầu vào / Query | Đầu ra |
| :--- | :--- | :---: | :--- | :--- |
| `GET` | `/api/v1/habits` | Có | `?archived=false\|true` | `200` `{ habits: HabitWithStreak[] }` |
| `POST` | `/api/v1/habits` | Có | `{ name, description?, type, targetValue?, unit?, stepValue?, scheduleDays, colorToken, iconName }` | `201` `{ habit }` |
| `PATCH` | `/api/v1/habits/:id` | Có | Các trường cần sửa (không phá hỏng lịch sử cũ) | `200` `{ habit }` |
| `POST` | `/api/v1/habits/:id/archive` | Có | `{ archived: boolean }` | `200` `{ habit }` |
| `DELETE` | `/api/v1/habits/:id` | Có | — (xóa vĩnh viễn sau xác nhận UI) | `200` `{ ok: true }` |

#### Check-in & Nhật ký theo ngày (Today & Logs)
| Method | Endpoint | Auth | Đầu vào / Query | Đầu ra |
| :--- | :--- | :---: | :--- | :--- |
| `GET` | `/api/v1/today` | Có | `?date=YYYY-MM-DD` (mặc định hôm nay theo timezone user) | `200` `{ date, summary: { completedCount, scheduledCount, percentage }, scheduledHabits, otherHabits }` |
| `PUT` | `/api/v1/habits/:id/logs/:date` | Có | `{ value: number }` (boolean: `0` hoặc `1`; measurable: `>= 0`) | `200` `{ log, streak: { current, longest } }` |

#### Thống kê & Heatmap (Stats)
| Method | Endpoint | Auth | Query | Đầu ra |
| :--- | :--- | :---: | :--- | :--- |
| `GET` | `/api/v1/stats/overview` | Có | `?range=week\|month&months=6` | `200` `{ summary, dailySeries, heatmap, topHabits }` |
| `GET` | `/api/v1/stats/habits/:id` | Có | `?months=6` | `200` `{ habit, streak, completionRate30d, totalCompletedDays, heatmap }` |

---

## 5. Nền Tảng Bảo Mật (Security Baseline)

1. **Xác thực (AuthN):**
   - Mật khẩu băm bằng `bcryptjs` (cost factor `12`, thuần JS không phụ thuộc native build trên Alpine Linux).
   - Session token sinh ngẫu nhiên `32 bytes` (`crypto.randomBytes(32).toString('hex')`); trong DB chỉ lưu `SHA-256(token)` để ngay cả khi lộ bảng `sessions` cũng không giả mạo được phiên.
   - Cookie cờ bắt buộc trên Production: `HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000` (30 ngày).
2. **Phân quyền & Cô lập dữ liệu (AuthZ):**
   - Mọi truy vấn vào `habits` và `habit_logs` đều **bắt buộc** đi kèm điều kiện `AND user_id = currentUser.id`. Nếu bản ghi không tồn tại hoặc thuộc user khác → trả về `404 Not Found` (tránh lộ ID tồn tại).
3. **Kiểm tra dữ liệu & Chống lạm dụng:**
   - Validate 100% đầu vào bằng Zod (`shared/schemas/*`), từ chối giá trị âm, chuỗi quá dài, định dạng `YYYY-MM-DD` không hợp lệ.
   - Rate-limit cho `/api/v1/auth/login` và `/api/v1/auth/register` (tối đa 10 lần / 15 phút theo IP) để chống brute-force.
   - Bật `secureHeaders()` của Hono (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`).
4. **Quản lý bí mật (Secrets):**
   - Tuyệt đối không hardcode secret hay connection string trong mã nguồn.
   - Cung cấp `.env.example` mẫu trong repo; file `.env` thật trên VPS đặt tại `/opt/apps/oruva-web/.env` với quyền `chmod 600`.

---

## 6. Cấu Trúc Thư Mục Mã Nguồn (`t:\Website\Oruva`)

```text
t:\Website\Oruva/
├── docs/                          # Nguồn chân lý (PRD, Architecture, DESIGN.md, Plan, QA, Ops)
├── shared/                        # Code dùng chung cho cả Client & Server
│   └── src/
│       ├── schemas/               # Zod schemas (auth, habit, log, stats)
│       ├── types/                 # TypeScript types suy ra từ Zod
│       └── streak.ts              # Pure functions tính Smart Streak (dùng chung & dễ test)
├── server/                        # Hono API + Drizzle ORM + Static File Serving
│   ├── src/
│   │   ├── config/                # env validation (Zod)
│   │   ├── db/                    # Drizzle client, schema.ts, migrate.ts
│   │   ├── middleware/            # authMiddleware, rateLimit, errorHandler
│   │   ├── routes/                # auth.ts, habits.ts, logs.ts, stats.ts, health.ts
│   │   ├── services/              # authService, habitService, logService, statsService
│   │   ├── app.ts                 # Khởi tạo Hono app (dễ import cho Vitest)
│   │   └── index.ts               # Entrypoint mở port 3100
│   └── drizzle/                   # File SQL migration sinh bởi drizzle-kit
├── client/                        # React 19 + Vite + Tailwind v4 + Motion
│   ├── public/                    # manifest.webmanifest, icons PWA
│   └── src/
│       ├── api/                   # Fetch wrapper + TanStack Query hooks
│       ├── components/
│       │   ├── ui/                # Component nền tảng bám sát docs/DESIGN.md
│       │   ├── layout/            # AppShell, BottomNav (Mobile), Sidebar (Desktop)
│       │   └── habits/            # HabitCard, MeasurableStepper, HeatmapGrid, StreakBadge
│       ├── features/              # Auth, Today, Insights, Settings
│       ├── hooks/                 # useTheme, useTimezoneDate
│       └── styles/                # tokens.css (từ docs/DESIGN.md), index.css
├── Dockerfile                     # Multi-stage: build client + server → runtime Alpine siêu nhẹ
├── docker-compose.dev.yml         # PostgreSQL 16 local cho dev
├── package.json                   # npm workspaces (shared, server, client)
└── .env.example
```

---

## 7. Phương Án Tích Hợp Lên VPS ZCloudViet (Chuẩn bị cho Pha 7)

1. **Database:** Tạo user `oruva_user` và database `oruva_db` ngay trong container `infra-postgres` hiện có (0 container DB mới).
2. **Docker Compose (`/opt/apps/docker-compose.yml`):**
   - Thêm service `oruva-web` (`container_name: app-oruva-web`, `restart: unless-stopped`, `mem_limit: 192m`, mạng `web_net`, đọc `/opt/apps/oruva-web/.env`).
3. **Reverse Proxy (`/opt/infra/Caddyfile`):**
   ```caddy
   oruva.lethanhkha.id.vn {
       reverse_proxy app-oruva-web:3100
   }
   ```
   *(Kèm 1 bản ghi DNS A `oruva` → `180.93.102.228` trên Cloudflare).*
4. **Deploy 1-click & Backup:**
   - Thêm target `oruva-web` vào `T:\VPS_Backups\deploy_to_vps.ps1` để đóng gói và deploy đồng bộ như các dịch vụ khác.
   - Bổ sung `oruva_db` vào `/opt/scripts/backup.sh` để được sao lưu tự động cùng `flux_db` và `vendora_db`.
