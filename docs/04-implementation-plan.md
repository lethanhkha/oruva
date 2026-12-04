# Pha 4 — Kế Hoạch Triển Khai Theo Lát Cắt Dọc (Implementation Plan): Oruva

> **Phiên bản:** 1.0  
> **Ngày lập:** 04/12/2026  
> **Trạng thái:** Đã duyệt **Gate 4** (04/12/2026)  
> **Tham chiếu:** [01-product-prd.md](file:///t:/Website/Oruva/docs/01-product-prd.md) · [02-system-architecture.md](file:///t:/Website/Oruva/docs/02-system-architecture.md) · [DESIGN.md](file:///t:/Website/Oruva/docs/DESIGN.md) · [03-ux-flows-wireframes.md](file:///t:/Website/Oruva/docs/03-ux-flows-wireframes.md)

---

## 1. Chiến Lược Triển Khai

Mỗi **Lát cắt dọc (Vertical Slice)** đi xuyên suốt **Giao diện (React/Tailwind/Motion) → API (Hono/Zod) → Dữ liệu (Drizzle/PostgreSQL)**, kèm kiểm thử tự động (`typecheck`, `lint`, `build`, `test`) và Visual QA trên trình duyệt thật (Desktop & Mobile, Light & Dark) trước khi bàn giao và tạo atomic commit.

---

## 2. Thứ Tự 6 Lát Cắt Dọc (Vertical Slices)

### Slice 0 — Nền Tảng Hệ Thống & Design System (Foundation)
- **Mục tiêu:** Dựng khung monorepo sạch, chạy được cả Frontend + Backend + PostgreSQL local, nạp đầy đủ Design Tokens từ `docs/DESIGN.md` và bộ component UI cốt lõi.
- **Phạm vi công việc:**
  - Khởi tạo npm workspaces (`shared/`, `server/`, `client/`), TypeScript strict, ESLint/Prettier, Vitest.
  - Tạo `docker-compose.dev.yml` (PostgreSQL 16 local) và `.env.example`.
  - Thiết lập Drizzle ORM schema (`users`, `sessions`, `habits`, `habit_logs`), migration đầu tiên (`drizzle-kit`), và endpoint `GET /api/v1/health`.
  - Cấu hình Tailwind CSS v4 + `client/src/styles/tokens.css` (đủ 2 chế độ **Fresh Mint Light** & **Cozy Midnight Dark**), tải font `Plus Jakarta Sans` & `JetBrains Mono`.
  - Dựng bộ UI primitives (`Button`, `Card`, `Input`, `Modal/Sheet`, `Skeleton`, `Toast`) và `AppShell` responsive (Sidebar Desktop + BottomNav Mobile + nút chuyển Light/Dark).
- **Mã ca nghiệm thu:** `TC-01`, `TC-02`, `TC-03`.

---

### Slice 1 — Xác Thực Tài Khoản & Đồng Bộ Đa Thiết Bị (Auth & Settings)
- **Mục tiêu:** Người dùng đăng ký, đăng nhập, duy trì phiên đa thiết bị an toàn qua `HttpOnly` Cookie và chỉnh sửa cài đặt cá nhân.
- **Phạm vi công việc:**
  - Backend: `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `PATCH /auth/me`, `POST /auth/change-password`; mật khẩu băm `bcryptjs`, session token băm `SHA-256`, middleware bảo vệ route và rate-limit auth.
  - Shared: Zod schemas cho Auth & Profile kèm thông báo lỗi tiếng Việt.
  - Frontend: Màn hình `/login`, `/register`, `ProtectedRoute`, và màn hình `/settings` (đổi tên hiển thị, đổi múi giờ mặc định `Asia/Ho_Chi_Minh`, đổi chế độ Sáng/Tối/Hệ thống đồng bộ server, đổi mật khẩu, đăng xuất).
  - Integration Tests (Vitest) cho toàn bộ luồng Auth & cô lập phiên.
- **Mã ca nghiệm thu:** `TC-04`, `TC-05`, `TC-06`, `TC-07`.

---

### Slice 2 — Quản Lý Thói Quen (Habits CRUD — Có/Không & Đo Lường)
- **Mục tiêu:** Tạo, sửa, lưu trữ (Archive), khôi phục và xóa vĩnh viễn cả 2 loại thói quen với lịch lặp theo thứ trong tuần.
- **Phạm vi công việc:**
  - Backend: `GET /habits`, `POST /habits`, `PATCH /habits/:id`, `POST /habits/:id/archive`, `DELETE /habits/:id` (kiểm tra cứng `user_id` trên mọi truy vấn).
  - Frontend: Màn hình `/habits` (2 tab `Đang theo dõi` & `Đã lưu trữ`) + Modal/Bottom Sheet **Tạo & Sửa thói quen** (chọn loại Có/Không hoặc Đo lường có `target_value`, `unit`, `step_value`; chọn 7 thứ `T2–CN`; chọn 8 màu dịu mắt & 16 icon Lucide).
  - Hỗ trợ **3 chip tạo nhanh 1 chạm** ở trạng thái trống (*Uống 2000 ml nước*, *Đọc 20 trang sách*, *Thiền 10 phút*).
  - Integration Tests: kiểm tra CRUD + cô lập dữ liệu User A không chạm được thói quen User B (`404`).
- **Mã ca nghiệm thu:** `TC-08`, `TC-09`, `TC-10`, `TC-11`.

---

### Slice 3 — Màn Hình Hôm Nay & Check-in Sinh Động (Core Daily Loop)
- **Mục tiêu:** Luồng sử dụng hằng ngày nhanh dưới 5 giây với Optimistic UI và micro-interactions mượt mà chuẩn Gen Z.
- **Phạm vi công việc:**
  - Backend: `GET /today?date=YYYY-MM-DD`, `PUT /habits/:id/logs/:date` (upsert an toàn, lưu `target_snapshot` và `completed`, trả về log + streak cập nhật).
  - Frontend: Màn hình `/` (*Hôm nay*):
    - Dải chọn 7 ngày trong tuần (check-in bù ngày trước).
    - Vòng tròn tiến độ ngày (`67%`, `4/6 thói quen`) + lời khích lệ tiếng Việt.
    - Thẻ thói quen Có/Không (check-in 1 chạm có spring checkmark animation) & Thẻ thói quen Đo lường (thanh tiến độ mượt, nút `-step` / `+step` và nhập số trực tiếp, hỗ trợ vượt mục tiêu).
    - Nhóm `Cần làm` / `Đã hoàn thành` chuyển mượt bằng `motion`, Optimistic UI tự rollback kèm Toast `Thử lại` nếu mạng lỗi.
- **Mã ca nghiệm thu:** `TC-12`, `TC-13`, `TC-14`, `TC-15`, `TC-16`.

---

### Slice 4 — Smart Streak Engine, Heatmap & Thống Kê Tuần/Tháng
- **Mục tiêu:** Biến dữ liệu check-in thành động lực trực quan bằng thuật toán Streak chính xác và biểu đồ đẹp, dễ đọc.
- **Phạm vi công việc:**
  - Shared (`shared/src/streak.ts`): Pure functions tính `currentStreak` và `longestStreak` theo đúng Quy tắc 5.2 trong PRD (ngày nghỉ không gãy chuỗi, làm thêm ngày nghỉ +1, hôm nay chưa check-in chưa bị reset về 0) + bộ Unit Test Vitest phủ toàn bộ trường hợp biên.
  - Backend: `GET /stats/overview?range=week|month&months=6`, `GET /stats/habits/:id?months=6`.
  - Frontend:
    - Mini Heatmap 8 tuần ngay trên cột phải màn Hôm nay (Desktop).
    - Màn hình `/insights` (*Thống kê*): bộ lọc `Tuần này` / `Tháng này`, 3 thẻ KPI (`tabular-nums`), Heatmap 6 tháng 5 cấp độ màu có tooltip chi tiết từng ngày, biểu đồ cột tỷ lệ theo thứ, bảng xếp hạng thói quen đều đặn nhất.
    - Màn hình `/habits/:id` (*Chi tiết thói quen*): Streak hiện tại/dài nhất, tỷ lệ 30 ngày, Heatmap riêng của thói quen.
- **Mã ca nghiệm thu:** `TC-17`, `TC-18`, `TC-19`, `TC-20`.

---

### Slice 5 — Hoàn Thiện 4 Trạng Thái UI, PWA & Đóng Gói Docker Cho VPS
- **Mục tiêu:** Đảm bảo độ hoàn thiện chuẩn production, cài được như app trên điện thoại và sẵn sàng chạy siêu nhẹ trên VPS 1 GB RAM.
- **Phạm vi công việc:**
  - Rà soát & hoàn thiện đủ 4 trạng thái (`loading` skeleton, `empty`, `error`, `populated`) trên toàn bộ màn hình.
  - Thêm `manifest.webmanifest`, icon PWA Oruva, thẻ meta theme-color thích ứng Light/Dark.
  - Viết `Dockerfile` multi-stage (Node 22 Alpine), kiểm tra build production, đo RAM thực tế container (`< 100 MiB`), đảm bảo Hono phục vụ SPA fallback + static assets có cache header hợp lý.
- **Mã ca nghiệm thu:** `TC-21`, `TC-22`, `TC-23`, `TC-24`.

---

## 3. Bảng Mã Ca Nghiệm Thu (Acceptance Test Matrix)

| Mã ca | Slice | Kịch bản kiểm tra (Đầu vào → Thao tác → Kết quả mong đợi) |
| :---: | :---: | :--- |
| `TC-01` | 0 | Gọi `GET /api/v1/health` → trả về `200 OK` với `{ status: "ok", db: "connected" }`. |
| `TC-02` | 0 | Chuyển đổi Light (`Fresh Mint`) ↔ Dark (`Cozy Midnight`) → toàn bộ bề mặt, chữ, viền đổi mượt theo `DESIGN.md`, không nhấp nháy hay mất tương phản. |
| `TC-03` | 0 | Kiểm tra Responsive ở `1440×900` (Sidebar 240px + 2 cột) và `390×844` (BottomNav 4 tab, không tràn ngang). |
| `TC-04` | 1 | Đăng ký tài khoản mới hợp lệ → tạo user, set `HttpOnly` cookie, chuyển vào `/`; đăng ký lại cùng email → báo lỗi tiếng Việt `409 Conflict` ngay dưới ô Email. |
| `TC-05` | 1 | Đăng nhập sai mật khẩu → báo lỗi tiếng Việt rõ ràng; gọi sai quá ngưỡng rate-limit → trả `429 Too Many Requests`. |
| `TC-06` | 1 | Đăng nhập cùng tài khoản ở 2 trình duyệt khác nhau → cả 2 đều giữ phiên độc lập; đổi tên/theme ở máy 1, tải lại ở máy 2 thấy cập nhật khớp. |
| `TC-07` | 1 | Bấm Đăng xuất → xóa session trong DB, clear cookie, truy cập lại `/api/v1/auth/me` trả `401 Unauthorized`. |
| `TC-08` | 2 | Tạo thói quen Có/Không (lịch `T2–T6`) → hiển thị đúng trên `/habits` và chỉ hiện trong nhóm *Cần làm* vào T2–T6. |
| `TC-09` | 2 | Tạo thói quen Đo lường (`Uống nước`, mục tiêu `2000`, đơn vị `ml`, bước `250`) → lưu đúng schema; nhập số âm hoặc trống tên → chặn bằng Zod tiếng Việt. |
| `TC-10` | 2 | Lưu trữ (Archive) một thói quen → biến mất khỏi màn Hôm nay, xuất hiện ở tab `Đã lưu trữ`, bấm Khôi phục thì quay lại đầy đủ lịch sử. |
| `TC-11` | 2 | **Cô lập bảo mật:** User B gọi `PATCH`/`DELETE`/`PUT log` vào `habitId` của User A → API trả `404 Not Found`, dữ liệu User A nguyên vẹn. |
| `TC-12` | 3 | Check-in 1 chạm thói quen Có/Không trên màn Hôm nay → animation hoàn thành chạy tức thì, thẻ chuyển xuống *Đã hoàn thành*, vòng tiến độ tăng ngay, F5 vẫn giữ nguyên. |
| `TC-13` | 3 | Bấm `+250 ml` nhiều lần cho *Uống nước* tới `2000 / 2000 ml` → tự chuyển trạng thái Hoàn thành; bấm tiếp lên `2250 / 2000 ml` → vẫn giữ Hoàn thành; bấm `-250` xuống `1750` → quay lại *Cần làm*. |
| `TC-14` | 3 | Chọn ngày hôm qua trên dải 7 ngày và check-in bù → lưu đúng `log_date` của hôm qua, không ghi đè dữ liệu hôm nay. |
| `TC-15` | 3 | Ngắt mạng (offline DevTools) rồi chạm check-in → Optimistic UI tự rollback về trạng thái cũ và hiện Toast lỗi tiếng Việt có nút `Thử lại`. |
| `TC-16` | 3 | Đổi mục tiêu *Đọc sách* từ `10 trang` lên `20 trang` → ngày hôm qua đã hoàn thành `10/10` vẫn giữ nguyên `completed = true` nhờ `target_snapshot`. |
| `TC-17` | 4 | **Unit Test Smart Streak:** Thói quen lịch T2–T6 đã làm T6, nghỉ T7–CN, đến T2 vẫn giữ nguyên chuỗi (không bị gãy); nếu làm thêm vào T7 thì chuỗi tăng +1. |
| `TC-18` | 4 | **Unit Test Smart Streak:** Hôm nay thuộc lịch lặp nhưng chưa check-in → `currentStreak` vẫn hiển thị chuỗi đến ngày lịch gần nhất trước đó (chưa về 0). |
| `TC-19` | 4 | Màn `/insights`: chuyển đổi `Tuần này` ↔ `Tháng này`, hover/tap vào từng ô Heatmap hiển thị đúng ngày và số thói quen hoàn thành. |
| `TC-20` | 4 | Bấm vào 1 thói quen cụ thể → mở `/habits/:id` hiển thị đúng Current Streak, Longest Streak, tỷ lệ 30 ngày và Heatmap riêng. |
| `TC-21` | 5 | Tài khoản mới chưa có thói quen → hiển thị Empty State với 3 chip tạo nhanh 1 chạm; bấm 1 chip tạo ngay thói quen mẫu. |
| `TC-22` | 5 | Kiểm tra 4 trạng thái (`loading`, `empty`, `error`, `populated`) + font tiếng Việt không vỡ dấu + điều hướng bàn phím (`Tab`/`Enter`/`Esc`) trên Modal. |
| `TC-23` | 5 | Build Docker production (`docker build`) thành công, chạy container kết nối PostgreSQL, bộ nhớ RAM runtime đo bằng `docker stats` đạt `< 100 MiB`. |
| `TC-24` | 5 | Kiểm tra `manifest.webmanifest` hợp lệ trên trình duyệt (đủ điều kiện cài đặt PWA lên màn hình chính điện thoại). |
