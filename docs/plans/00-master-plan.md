# Kế Hoạch Tổng Thể: Ứng Dụng Quản Lý Thói Quen Cá Nhân — Oruva

> **Trạng thái:** Đã duyệt (Approved) — 04/12/2026  
> **Quy trình tuân thủ:** `t:\Website\00-quy-trinh-vibe-code.md` (8 Pha + Human-in-the-Loop Gates)  
> **Hạ tầng triển khai:** VPS ZCloudViet `180.93.102.228` (`lethanhkha.id.vn`)

---

## 1. Thông Tin Dự Án Đã Chốt

| Hạng mục | Quyết định |
| :--- | :--- |
| **Tên ứng dụng** | **Oruva** |
| **Subdomain Production** | `https://oruva.lethanhkha.id.vn` |
| **Thư mục mã nguồn** | `t:\Website\Oruva` |
| **Nền tảng** | Web App Responsive (PC & Mobile PWA), đăng nhập & đồng bộ đa thiết bị |
| **Phạm vi MVP (v1)** | Thói quen Check-in (Có/Không) + Thói quen Đo lường mục tiêu số (ml, trang, phút...), lịch lặp theo thứ trong tuần, Streak thông minh, Heatmap lịch sử, Thống kê tuần/tháng |
| **Ngôn ngữ & Thẩm mỹ** | Tiếng Việt, phong cách sáng tạo, sinh động, hiện đại dành cho Gen Z, hỗ trợ Light/Dark mode, bảng màu dễ chịu cho mắt (chống AI slop) |
| **Pipeline Thiết kế (Pha 3)** | Mobbin MCP → Google Stitch MCP (2–3 phương án + Design System) → `docs/DESIGN.md` |

---

## 2. Tech Stack Đã Chốt (Tối Ưu Cho VPS 1 GB RAM)

- **Kiến trúc triển khai:** Single-container Full-stack TypeScript (`app-oruva-web`, port nội bộ `:3100`, mục tiêu runtime ~50–70 MiB RAM) chạy sau `infra-caddy` (Auto-SSL Let's Encrypt) trên mạng Docker `web_net`.
- **Frontend:** React 19 + Vite + TypeScript + Tailwind CSS v4 + `motion` (Framer Motion) + `lucide-react`.
- **Backend:** Hono trên Node 22 Alpine (phục vụ cả REST API `/api/v1/*` lẫn static build của Frontend).
- **Database & ORM:** Shared PostgreSQL 16 (`infra-postgres`, database riêng `oruva_db`) + Drizzle ORM + `drizzle-kit`.
- **Xác thực & Đồng bộ:** Email + Mật khẩu (`bcryptjs`/`argon2`) + phiên đăng nhập bằng `HttpOnly; Secure; SameSite=Lax` Cookie lưu trong bảng `sessions`.

---

## 3. Lộ Trình 8 Pha & Các Cổng Kiểm Duyệt (Gates)

| Pha | Đầu ra bắt buộc | Cổng duyệt |
| :--- | :--- | :--- |
| **Pha 1: Khảo sát & Định nghĩa Sản phẩm** | `docs/01-product-prd.md` | **Gate 1** |
| **Pha 2: Kiến trúc Hệ thống & Công nghệ** | `docs/02-system-architecture.md` | **Gate 2** |
| **Pha 3: Thiết kế UI/UX (Mobbin + Stitch)** | `docs/DESIGN.md`, `docs/03-ux-flows-wireframes.md` | **Gate 3** |
| **Pha 4: Lập kế hoạch Lát cắt dọc** | `docs/04-implementation-plan.md` | **Gate 4** |
| **Pha 5: Xây dựng & Kiểm chứng từng phần** | 6 Vertical Slices + Test + Visual QA | Theo từng lát cắt |
| **Pha 6: Kiểm thử Toàn diện & Nghiệm thu** | `docs/05-qa-release-checklist.md` | **Gate 5** |
| **Pha 7: Triển khai VPS & Bàn giao** | Production `oruva.lethanhkha.id.vn` + `README.md` | **Gate 6** |
| **Pha 8: Vận hành, Bảo trì & Tiến hóa** | `docs/06-operations-maintenance.md` | Liên tục |
