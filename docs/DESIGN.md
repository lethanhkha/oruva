# Design System: Oruva — Personal Habit Tracker

- **Stitch Project ID:** `14118999447641798001` (`Oruva — Habit Tracker`)
- **Stitch Design System Asset:** `assets/2edbbe56b13a45e3a84a6b8a6b353525`
- **Các màn hình chuẩn trên Stitch:**
  - `8e4395b1960245b4b9dc7d7f684d7f51` — Hôm nay (Desktop · Fresh Mint Light)
  - `44f11be028554d80b84270e0a6b5b9f5` — Hôm nay (Desktop · Cozy Midnight Dark)
  - Đồng bộ thêm: Thống kê & Heatmap (Desktop Light) + Hôm nay (Mobile PWA Dark)
- **Trạng thái:** Đã khóa làm **Single Source of Truth** cho toàn bộ Pha 5–8.

---

## 1. Visual Theme & Atmosphere (Bản Sắc Thẩm Mỹ)

**Oruva** hướng tới trải nghiệm quản lý thói quen cá nhân dành cho Gen Z: **thoáng sạch, hiện đại, sinh động nhưng êm dịu cho mắt** khi sử dụng mỗi sáng và trước khi đi ngủ.

- **Triết lý thẩm mỹ:** Kết hợp độ sắc sảo kiến trúc tối giản (nhiều khoảng trắng, phân lớp bằng độ tương phản bề mặt và viền mảnh `1px`) với chuyển động vi mô giàu xúc giác (*tactile micro-interactions*) khi check-in và cộng bước mục tiêu số.
- **Song hành 2 chế độ giao diện chuẩn:**
  1. **Fresh Mint Light:** Nền trắng ngà ấm giảm chói (`#F7F8F6`) phối thẻ trắng tinh (`#FFFFFF`) và điểm nhấn xanh ngọc lục bảo tươi dịu (`#0F9D78`).
  2. **Cozy Midnight Dark:** Nền than trầm ánh xanh nhẹ (`#0F1216`, tuyệt đối không dùng đen tuyền `#000000`) phối thẻ nổi (`#171B22`) và điểm nhấn bạc hà sáng dịu (`#34D399`).

---

## 2. Semantic Color Palette & Tokens (Bảng Màu Ngữ Nghĩa)

> **Quy tắc 85–90% trung tính:** Nền, bề mặt thẻ, viền và chữ chiếm 85–90% diện tích màn hình. Chỉ có **1 màu nhấn chính (Primary Accent)** cho CTA & trạng thái hoàn thành; màu **Cam San Hô / Hổ Phách** dùng riêng cho Streak; màu trạng thái chỉ dùng cho dữ liệu.

### 2.1. Core Tokens (Light & Dark CSS Variables)

| Token CSS | Tên mô tả (Light / Dark) | Fresh Mint Light | Cozy Midnight Dark | Vai trò chức năng |
| :--- | :--- | :---: | :---: | :--- |
| `--bg-canvas` | Warm Off-White / Deep Charcoal-Slate | `#F7F8F6` | `#0F1216` | Nền trang chính toàn ứng dụng |
| `--bg-surface` | Crisp White / Elevated Midnight | `#FFFFFF` | `#171B22` | Bề mặt thẻ (Card), Modal, Sidebar, Bottom Nav |
| `--bg-surface-muted` | Soft Mist / Deep Slate Muted | `#F0F2EE` | `#1F2530` | Thẻ đã hoàn thành, nền nút phụ, input hover |
| `--border-subtle` | Hairline Sage-Gray / Crisp Slate Edge | `#E6E8E4` | `#262C36` | Viền mảnh `1px` phân lớp mọi container |
| `--border-hover` | Muted Pebble / Soft Steel | `#D1D5CE` | `#363F4D` | Viền khi hover thẻ hoặc nút phụ |
| `--text-primary` | Deep Forest Ink / Soft Cloud White | `#181A18` | `#F1F5F3` | Tiêu đề, tên thói quen, nội dung chính |
| `--text-secondary` | Muted Sage Gray / Cool Mist Gray | `#5C635E` | `#94A39B` | Nhãn phụ, mô tả ngắn, ngày tháng |
| `--text-muted` | Quiet Stone / Dim Slate | `#868E88` | `#64746B` | Placeholder, chú thích nhỏ, mục không lịch hôm nay |
| `--accent-primary` | Calm Emerald-Teal / Luminous Mint | `#0F9D78` | `#34D399` | CTA chính, hoàn thành thói quen, progress bar, tab active |
| `--accent-primary-hover` | Deep Emerald / Bright Mint | `#0C8565` | `#22C58B` | Trạng thái hover cho CTA chính |
| `--accent-primary-soft` | Pale Mint Wash / Translucent Mint | `rgba(15, 157, 120, 0.10)` | `rgba(52, 211, 153, 0.14)` | Nền nhẹ cho chip active, badge đạt mục tiêu |
| `--accent-on-primary` | Pure White / Deep Pine | `#FFFFFF` | `#06281E` | Chữ/icon đặt trên nền `--accent-primary` |
| `--streak-accent` | Warm Coral-Amber / Glowing Amber | `#F97316` | `#FB923C` | Riêng cho huy hiệu Streak & kỷ lục chuỗi ngày |
| `--streak-soft` | Soft Apricot Wash / Warm Amber Tint | `rgba(249, 115, 22, 0.11)` | `rgba(251, 146, 60, 0.15)` | Nền pill Streak badge |
| `--status-danger` | Crisp Crimson / Soft Coral Red | `#DC2626` | `#F87171` | Báo lỗi form, xác nhận xóa vĩnh viễn |
| `--status-danger-soft` | Pale Rose / Dark Crimson Tint | `rgba(220, 38, 38, 0.10)` | `rgba(248, 113, 113, 0.14)` | Nền cảnh báo lỗi |

### 2.2. Thang màu Heatmap (5 mức cường độ)
| Cấp độ | Tỷ lệ hoàn thành | Fresh Mint Light | Cozy Midnight Dark |
| :---: | :--- | :---: | :---: |
| `0` | `0%` (Chưa check-in) | `#ECEFE9` | `#1E242D` |
| `1` | `1% – 25%` | `#C7EFE2` | `#133A2E` |
| `2` | `26% – 50%` | `#84DFC1` | `#18614A` |
| `3` | `51% – 75%` | `#34C096` | `#229B74` |
| `4` | `76% – 100%` | `#0F9D78` | `#34D399` |

### 2.3. Bảng 8 Màu Định Danh Thói Quen (Habit Color Tokens)
Chỉ dùng cho biểu tượng thói quen và thanh tiến độ riêng của từng thẻ thói quen:
- `emerald` (`#0F9D78` / `#34D399`), `sky` (`#0284C7` / `#38BDF8`), `amber` (`#D97706` / `#FBBF24`), `coral` (`#EA580C` / `#FB923C`), `rose` (`#E11D48` / `#FB7185`), `indigo` (`#4F46E5` / `#818CF8`), `teal` (`#0D9488` / `#2DD4BF`), `slate` (`#475569` / `#94A3B8`).

---

## 3. Typography Rules (Hệ Thống Chữ Tiếng Việt)

- **Font chính (Heading & Body UI):** `Plus Jakarta Sans` (tải đủ subset `vietnamese`, weights `400, 500, 600, 700`) — nét tròn hiện đại, dấu tiếng Việt sắc nét không bị dính hay lệch chiều cao.
- **Font số liệu (Numbers, Streaks, Percentages):** `JetBrains Mono` (weights `500, 600`) kết hợp bắt buộc `font-variant-numeric: tabular-nums` để số liệu thẳng hàng tuyệt đối khi nhảy số `+250 ml` hoặc đếm phần trăm.

| Style Token | Font | Size (Desktop / Mobile) | Weight | Line-height | Tracking | Ứng dụng |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `headline-lg` | Plus Jakarta Sans | `30px` / `24px` | `700` | `1.25` | `-0.02em` | Lời chào màn Hôm nay, tiêu đề trang |
| `headline-md` | Plus Jakarta Sans | `20px` / `18px` | `600` | `1.35` | `-0.015em` | Tiêu đề modal, tiêu đề section lớn |
| `body-lg` | Plus Jakarta Sans | `16px` | `500` | `1.5` | `0` | Tên thói quen trên thẻ check-in |
| `body-md` | Plus Jakarta Sans | `14px` | `400` | `1.45` | `0` | Mô tả phụ, text trong form, cài đặt |
| `label-sm` | Plus Jakarta Sans | `12px` | `600` | `1.35` | `+0.04em` | Nhãn nhóm (`CẦN LÀM · 2`, `ĐÃ HOÀN THÀNH · 4`) |
| `stat-lg` | JetBrains Mono | `28px` | `600` | `1.15` | `-0.02em` | Phần trăm vòng tiến độ (`67%`), KPI lớn |
| `stat-sm` | JetBrains Mono | `12px–13px` | `500` | `1.35` | `0` | Streak (`12 ngày`), tiến độ (`1.500 / 2.000 ml`) |

---

## 4. Layout, Spacing, Shape & Elevation

- **Thang khoảng cách (4px / 8px):** `4px`, `8px`, `12px`, `16px`, `24px`, `32px`.
- **Khung trang (Max-width):** `1380px` căn giữa trên Desktop; sidebar trái rộng cố định `240px`; vùng nội dung màn Hôm nay chia 2 cột bất đối xứng (`minmax(0, 1fr)` cho danh sách thói quen + `350px–380px` sticky cho cột Vòng tiến độ & Mini Heatmap).
- **Hình khối & Bo góc (Shape Language):**
  - Thẻ lớn & Modal (`Card`): bo góc mềm mại `16px` (`rounded-2xl`).
  - Nút bấm, Input, Dải chọn ngày: bo góc gọn `10px–12px` (`rounded-xl` / `rounded-lg`).
  - Streak Badge, Chip gợi ý, Checkbox tròn: bo tròn hoàn toàn (`9999px`, pill-shaped).
- **Độ nổi (Elevation):** Ưu tiên phẳng với viền `1px solid var(--border-subtle)`. Chỉ dùng bóng rất nhẹ (`0 4px 16px rgba(15, 18, 22, 0.06)` ở Light / `0 8px 24px rgba(0, 0, 0, 0.35)` ở Dark) cho Modal, Popover và Toast.

---

## 5. Component & Motion Spec (Hiệu Ứng Gen Z Mượt Mà)

- **Iconography:** 100% dùng **Lucide Icons** (`strokeWidth={1.75}`), không dùng emoji làm icon UI chính.
- **Vùng chạm (Touch Target):** Mọi nút check-in, nút `+step`/`-step`, nút chọn ngày đều có vùng chạm tối thiểu `44×44px` trên Mobile.
- **Quy tắc Motion (`motion/react`):**
  - Bọc toàn ứng dụng trong `<MotionConfig reducedMotion="user">` để tôn trọng cài đặt giảm chuyển động của hệ điều hành.
  - **Check-in hoàn thành:** Vòng tròn check nảy nhẹ (`spring: stiffness 420, damping 24`) + đường SVG checkmark vẽ mượt (`0.22s`), thẻ trượt mượt sang nhóm *Đã hoàn thành* (`layout` animation).
  - **Thói quen đo lường:** Thanh tiến độ lướt mượt khi bấm `+250 ml` (`0.25s ease-out`), số liệu cập nhật tức thì nhờ Optimistic UI.
  - **Chuyển tab / mở Modal:** Fade + translateY nhẹ `8px` (`0.18s`), không giật cục, không lạm dụng hiệu ứng bay nhảy rườm rà làm chậm thao tác.

---

## 6. 4 Trạng Thái Bắt Buộc Cho Mọi Màn Hình

1. **Loading:** Skeleton khớp hình dáng thật (nhấp nháy nhẹ trên `--bg-surface-muted`), không dùng spinner xoay đơn điệu che kín màn hình.
2. **Empty:** Minh họa vector đơn giản + lời nhắn thân thiện tiếng Việt + hành động chính rõ ràng (ở màn Hôm nay có 3 chip tạo thói quen mẫu chỉ với 1 chạm).
3. **Error:** Khung báo lỗi dịu mắt dùng `--status-danger-soft` + giải thích rõ nguyên nhân tiếng Việt + nút `Thử lại`.
4. **Populated:** Dữ liệu sát thực tế người dùng Việt Nam, tuyệt đối không dùng "Lorem ipsum".

---

## 7. Danh Sách Cấm — Anti-AI-Slop Guardrails

- **CẤM** gradient tím-xanh mặc định (`from-indigo-500 to-purple-600`) hoặc nền neon lòe loẹt.
- **CẤM** lạm dụng `backdrop-blur` / glassmorphism tràn lan làm giảm độ tương phản chữ.
- **CẤM** bố cục 3 card rập khuôn chứa icon tròn nền màu mè vô nghĩa.
- **CẤM** dùng emoji làm icon điều hướng hoặc icon nút chính (chỉ dùng `lucide-react`).
- **CẤM** hardcode mã màu hex hay spacing tùy tiện trong component — mọi màu sắc phải đi qua CSS variables trong `client/src/styles/tokens.css`.
- **CẤM** lồng card trong card không có mục đích phân cấp rõ ràng.
