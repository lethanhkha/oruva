# Pha 3 — Kiến Trúc Thông Tin, Luồng Trải Nghiệm & Wireframes: Oruva

> **Phiên bản:** 1.0  
> **Ngày lập:** 04/12/2026  
> **Trạng thái:** Đã duyệt **Gate 3** (04/12/2026) — Chốt cặp giao diện **Fresh Mint Light × Cozy Midnight Dark** (Stitch Project `14118999447641798001`)  
> **Tham chiếu:** [01-product-prd.md](file:///t:/Website/Oruva/docs/01-product-prd.md) · [02-system-architecture.md](file:///t:/Website/Oruva/docs/02-system-architecture.md)

---

## 1. Tham Chiếu Pattern Thực Tế & Định Hướng Thẩm Mỹ (Bước 3.1)

*(Ghi chú: Mobbin MCP yêu cầu gói trả phí nên phần tham chiếu tập trung phân tích 3 sản phẩm habit/productivity đã kiểm chứng ngoài thực tế).*

| Sản phẩm tham chiếu | Pattern học hỏi cho Oruva | Lý do phù hợp với Gen Z |
| :--- | :--- | :--- |
| **Habitify** | Thanh chọn 7 ngày trong tuần cố định trên đầu trang + tách rõ nhóm *Cần làm* và *Đã xong* | Check-in cực nhanh bằng 1 tay trên mobile, đổi ngày check-in bù trong 1 chạm |
| **Streaks (Apple Design Award)** | Vòng tiến độ (progress ring) xúc giác, phản hồi thị giác mạnh khi hoàn thành, số streak rõ ràng (`tabular-nums`) | Tạo cảm giác "đã tay", kích thích dopamine lành mạnh mà không cần gamification rối rắm |
| **Things 3 / Linear** | Nền trung tính sạch (85–90%), phân lớp bằng độ tương phản bề mặt & viền mảnh 1px, khoảng trắng thoáng, typography rõ thứ bậc | Dịu mắt khi dùng cả ngày lẫn tối (Light & Dark mode), hiện đại, không bị "AI slop" |

### Chốt Gu Thẩm Mỹ Oruva
- **Mật độ thông tin:** Thoáng sạch trên Mobile (ưu tiên vùng chạm tối thiểu `44×44px`), cân bằng 2 cột trên Desktop (cột trái: danh sách Hôm nay; cột phải: vòng tiến độ ngày + mini heatmap/streak).
- **Tông màu:** Hỗ trợ đầy đủ **Light Mode** (nền trắng ấm dịu mắt `#F8F8FA` / `#FFFFFF`) và **Dark Mode** (nền than trầm `#0F1115` / `#171A21`, không dùng đen tuyền `#000000` gây chói chữ). Màu nhấn chính (Primary Accent) tươi trẻ, hiện đại, dễ chịu — kết hợp bảng màu định danh thói quen tông pastel/mineral tinh tế (chỉ dùng cho dữ liệu & thẻ thói quen, không trang trí lòe loẹt).
- **Sắc thái thương hiệu:** Năng động, ấm áp, tích cực, không gây áp lực ("Hôm nay nhẹ nhàng 4/6 thói quen rồi!").

---

## 2. Kiến Trúc Thông Tin & Điều Hướng (Information Architecture)

```mermaid
flowchart LR
    Auth["Đăng nhập / Đăng ký<br/>(/login, /register)"] --> Shell["App Shell"]
    Shell --> Today["1. Hôm nay<br/>(/)"]
    Shell --> Insights["2. Thống kê<br/>(/insights)"]
    Shell --> Habits["3. Thói quen<br/>(/habits)"]
    Shell --> Settings["4. Cài đặt<br/>(/settings)"]
    Today -->|Bấm + Tạo mới| Modal["Sheet / Modal Tạo & Sửa thói quen"]
    Habits -->|Bấm 1 thói quen| Detail["Chi tiết thói quen<br/>(/habits/:id · Streak & Heatmap riêng)"]
```

- **Mobile (`< 768px`):** Bottom Navigation Bar 4 tab cố định (`Hôm nay`, `Thống kê`, `Thói quen`, `Cài đặt`) + nút nổi `+` (hoặc nút `+` ở header góc trên phải) mở Bottom Sheet tạo thói quen.
- **Desktop (`>= 1024px`):** Sidebar mảnh bên trái (`240px`) gồm logo **Oruva**, 4 mục điều hướng, nút `Tạo thói quen mới`, và nút chuyển nhanh Light/Dark ở đáy sidebar.

---

## 3. Wireframe Các Màn Hình Trọng Yếu

### 3.1. Màn hình 1 — Hôm nay (`/` — Màn hình lõi)
```text
+-------------------------------------------------------------------+
|  [Oruva]  Thứ Sáu, 4 Thg 12          [Sun/Moon]  [+ Tạo mới]      |
+-------------------------------------------------------------------+
|  [ T2 30 ] [ T3 1 ] [ T4 2 ] [ T5 3 ] [*T6 4*] [ T7 5 ] [ CN 6 ]  |
+-------------------------------------------------------------------+
|  +-------------------------------------------------------------+  |
|  |  ( 67% )   Hôm nay: 4 / 6 thói quen                         |  |
|  |            Chuỗi hoàn hảo hiện tại: 5 ngày liên tiếp        |  |
|  +-------------------------------------------------------------+  |
|                                                                   |
|  CẦN LÀM (2)                                                      |
|  +-------------------------------------------------------------+  |
|  | [Icon]  Uống đủ nước                         🔥 12 ngày     |  |
|  |         1.500 / 2.000 ml   [=========>    ]  [-250] [+250]  |  |
|  +-------------------------------------------------------------+  |
|  | [Icon]  Đọc sách buổi tối                    🔥 4 ngày      |  |
|  |         10 / 20 trang      [======>       ]  [-5]   [+5]    |  |
|  +-------------------------------------------------------------+  |
|                                                                   |
|  ĐÃ HOÀN THÀNH (4)                                                |
|  +-------------------------------------------------------------+  |
|  | [✓]     Thiền 10 phút buổi sáng              🔥 19 ngày     |  |
|  +-------------------------------------------------------------+  |
|  | [✓]     Tập thể dục 30 phút                  🔥 7 ngày      |  |
|  +-------------------------------------------------------------+  |
+-------------------------------------------------------------------+
```
*(Trên Desktop `>= 1024px`, thẻ Tiến độ ngày + Mini Heatmap tuần nằm cố định ở cột phải `340px`, danh sách thói quen nằm ở cột chính bên trái để không phải cuộn nhiều).*

### 3.2. Màn hình 2 — Thống kê (`/insights`)
- **Bộ lọc trên đầu:** Chuyển nhanh `Tuần này` / `Tháng này`.
- **3 thẻ KPI gọn gàng (số `tabular-nums`):** Tỷ lệ hoàn thành (%), Ngày đạt 100%, Chuỗi dài nhất.
- **Lịch Heatmap tổng quan:** Lưới các ô ngày với 5 mức cường độ màu (0%, 1–25%, 26–50%, 51–75%, 76–100%), hover/tap hiện tooltip *"04/12/2026: 4/6 thói quen (67%)"*.
- **Biểu đồ cột tỷ lệ hoàn thành** theo từng ngày trong tuần hoặc từng tuần trong tháng.
- **Xếp hạng thói quen đều đặn nhất:** Danh sách gọn gồm tên, % hoàn thành và streak hiện tại (bấm vào mở chi tiết thói quen).

### 3.3. Màn hình 3 — Tạo / Sửa Thói Quen (Modal trên Desktop / Bottom Sheet trên Mobile)
- **Tên thói quen** (bắt buộc) + mô tả ngắn (tùy chọn).
- **Chọn loại (Segmented Control):** `Check-in (Có/Không)` | `Đo lường (Mục tiêu số)`.
  - Nếu chọn `Đo lường`: mở thêm 3 ô cùng hàng gọn gàng: `Mục tiêu` (vd `2000`), `Đơn vị` (vd `ml`), `Bước cộng nhanh` (vd `250`).
- **Lịch lặp theo thứ:** 7 nút tròn `T2 T3 T4 T5 T6 T7 CN` + nút chọn nhanh `Hàng ngày` / `T2–T6`.
- **Màu sắc & Biểu tượng:** 8 chấm màu dịu mắt từ bảng token + lưới 16 icon Lucide phổ biến.

### 3.4. Màn hình 4 — Đăng nhập / Đăng ký & Cài đặt
- **Đăng nhập / Đăng ký:** Card căn giữa thoáng sạch, logo Oruva, form tối giản Email + Mật khẩu (+ Tên hiển thị khi đăng ký), thông báo lỗi tiếng Việt rõ ràng ngay dưới từng ô.
- **Cài đặt (`/settings`):** Hồ sơ (tên hiển thị), Giao diện (`Theo hệ thống` / `Sáng` / `Tối`), Múi giờ (`Asia/Ho_Chi_Minh`), Đổi mật khẩu, nút Đăng xuất.

---

## 4. Ma Trận 4 Trạng Thái Bắt Buộc Cho Mọi Màn Hình

| Màn hình | `Loading` | `Empty` | `Error` | `Populated` |
| :--- | :--- | :--- | :--- | :--- |
| **Hôm nay (`/`)** | Skeleton cho thanh ngày, thẻ tiến độ và 4 thẻ thói quen | Minh họa nhẹ + lời chào + **3 chip tạo nhanh 1 chạm** (*Uống 2000 ml nước*, *Đọc 20 trang sách*, *Thiền 10 phút*) + nút `Tự tạo thói quen` | Banner lỗi dịu mắt + nút `Thử lại`; khi lỗi check-in thì rollback UI + Toast có nút `Thử lại` | Thẻ tiến độ + nhóm `Cần làm` và `Đã hoàn thành` + dữ liệu thật tiếng Việt |
| **Thống kê (`/insights`)** | Skeleton cho 3 thẻ KPI, lưới Heatmap và biểu đồ cột | Hướng dẫn ngắn *"Check-in vài ngày đầu tiên để Oruva vẽ bản đồ thói quen cho bạn"* + nút quay về `Hôm nay` | Khung thông báo không tải được dữ liệu thống kê + nút `Tải lại` | KPI `tabular-nums`, Heatmap 5 cấp độ màu, biểu đồ tuần/tháng, top thói quen |
| **Quản lý Thói quen (`/habits`)** | Skeleton danh sách thẻ | Trống kèm nút `Tạo thói quen đầu tiên` (và tab `Đã lưu trữ` hiển thị thông báo riêng khi trống) | Thông báo lỗi kết nối + nút `Thử lại` | Danh sách thói quen đang chạy & tab `Đã lưu trữ` có nút Sửa / Lưu trữ / Khôi phục |
| **Đăng nhập / Đăng ký** | Nút submit chuyển trạng thái loading (`Đang đăng nhập...`) và disable double-submit | Form sạch sẵn sàng nhập | Lỗi inline dưới từng input (Zod) hoặc alert gọn ở đầu form (sai mật khẩu / email trùng) | Điều hướng mượt vào `/` |
