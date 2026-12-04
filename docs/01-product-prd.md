# Pha 1 — Tài Liệu Đặc Tả Sản Phẩm (PRD): Oruva

> **Phiên bản:** 1.0 (MVP)  
> **Ngày lập:** 04/12/2026  
> **Trạng thái:** Đã duyệt **Gate 1** (04/12/2026)  
> **Sản phẩm:** **Oruva** — Ứng dụng web quản lý thói quen cá nhân (`https://oruva.lethanhkha.id.vn`)

---

## 1. Bài Toán & Giá Trị Cốt Lõi (Problem & Value Proposition)

### 1.1. Hiện trạng & Nỗi đau người dùng
- Người dùng trẻ (Gen Z: sinh viên, người mới đi làm) thường ghi chép thói quen rải rác trên ứng dụng Ghi chú (Notes), bảng tính, hoặc các app nước ngoài quá phức tạp, nhiều quảng cáo, hoặc khóa các tính năng cơ bản (như tạo trên 3 thói quen, xem thống kê, đồng bộ nhiều thiết bị) sau tường phí (paywall).
- Nhiều app truyền thống mang giao diện khô khan, nặng nề khiến việc mở app mỗi ngày trở thành "gánh nặng", dẫn đến bỏ dở sau 3–7 ngày.
- Nhiều app chỉ hỗ trợ tick Có/Không mà không hỗ trợ tốt các thói quen cần tích lũy nhiều lần trong ngày (như uống 2000 ml nước, đọc 20 trang sách, tập 30 phút), hoặc tính chuỗi ngày (Streak) cứng nhắc làm gãy chuỗi vào ngày nghỉ đã định trước.

### 1.2. Giá trị cốt lõi của Oruva
1. **Check-in dưới 5 giây, có cảm giác "đã tay":** Mở lên thấy ngay việc cần làm hôm nay, chạm 1 lần để hoàn thành hoặc bấm nhanh bước nhảy (`+250 ml`, `+5 trang`) kèm phản hồi chuyển động mượt mà, sinh động.
2. **Thấu hiểu nhịp sống thật (Smart Streak):** Hỗ trợ lịch lặp linh hoạt theo các thứ trong tuần; ngày không nằm trong lịch sẽ không làm gãy chuỗi.
3. **Nhìn thấy sự tiến bộ rõ ràng:** Heatmap trực quan và biểu đồ tỷ lệ hoàn thành tuần/tháng giúp duy trì động lực tự nhiên mà không gây áp lực độc hại.
4. **Dùng mượt mọi nơi, đồng bộ tức thì:** Giao diện tiếng Việt chuẩn đẹp, hỗ trợ Light/Dark mode dịu mắt, chạy tốt trên cả điện thoại (PWA) lẫn máy tính, dữ liệu đồng bộ thời gian thực qua tài khoản cá nhân.

---

## 2. Đối Tượng Người Dùng & Phân Quyền (Target Audience & Roles)

### 2.1. Chân dung người dùng mục tiêu (Primary Persona)
- **Độ tuổi & bối cảnh:** 18–28 tuổi (Gen Z), sinh viên đại học hoặc nhân sự trẻ.
- **Thói quen sử dụng:**
  - **Buổi sáng / Trong ngày (Mobile):** Mở nhanh trên điện thoại để check-in uống nước, tập thể dục, học ngoại ngữ, đọc sách (thao tác bằng 1 tay).
  - **Cuối tuần / Buổi tối (PC hoặc Mobile):** Xem lại Heatmap, tỷ lệ hoàn thành tuần/tháng, điều chỉnh mục tiêu hoặc thêm thói quen mới.
- **Kỳ vọng thẩm mỹ:** Hiện đại, sáng tạo, gọn gàng, sinh động nhưng dễ chịu cho mắt (đặc biệt khi dùng buổi tối với Dark Mode).

### 2.2. Vai trò & Phân quyền (Roles & Permissions)
Ở bản MVP v1, hệ thống có 2 trạng thái người dùng đơn giản, rõ ràng:

| Vai trò | Được phép làm | Không được phép làm |
| :--- | :--- | :--- |
| **Khách (Guest — chưa đăng nhập)** | Xem trang chào mừng/đăng nhập, đăng ký tài khoản mới, đăng nhập | Xem/tạo/sửa bất kỳ dữ liệu thói quen nào |
| **Thành viên (Authenticated User)** | Toàn quyền CRUD thói quen, ghi nhận check-in, xem streak/heatmap/thống kê, đổi theme & múi giờ **của chính mình** | Xem, sửa hoặc xóa dữ liệu của người dùng khác (cô lập tuyệt đối theo `user_id`) |

*(Chưa cần vai trò Admin phức tạp ở MVP v1; quản trị hạ tầng/DB thực hiện trực tiếp qua VPS).*

---

## 3. Bối Cảnh Sử Dụng (Context of Use)

- **Thiết bị:** Mobile-first Responsive Web App (hỗ trợ cài đặt như PWA lên màn hình chính iOS/Android) và tối ưu bố cục 2 cột rộng thoáng trên Desktop.
- **Kết nối:** Online-first với **Optimistic UI** (chạm là phản hồi ngay lập tức, đồng bộ ngầm lên server và tự rollback nếu mạng lỗi).
- **Ngôn ngữ:** Tiếng Việt 100% (tự nhiên, gần gũi, không dịch máy).
- **Múi giờ:** Mặc định `Asia/Ho_Chi_Minh` (UTC+7), cho phép người dùng đổi trong Cài đặt để tính ngày check-in chính xác theo giờ địa phương.
- **Giao diện Sáng / Tối:** Hỗ trợ 3 chế độ `Theo hệ thống` / `Sáng` / `Tối`, đồng bộ theo tài khoản.

---

## 4. Khoanh Vùng Phạm Vi MVP (In-Scope vs Out-of-Scope)

### 4.1. Phải có ở Bản 1 — MVP (In-Scope)
1. **Tài khoản & Đồng bộ đa thiết bị:**
   - Đăng ký (Email, Mật khẩu, Tên hiển thị), Đăng nhập, Đăng xuất.
   - Giữ phiên đăng nhập an toàn trên nhiều thiết bị cùng lúc (PC & Mobile).
   - Trang Cài đặt cơ bản: đổi tên hiển thị, đổi mật khẩu, chọn múi giờ, chọn chế độ Sáng/Tối.
2. **Quản lý Thói quen (2 loại):**
   - **Loại Check-in (Có/Không):** vd *Thiền 10 phút*, *Không lướt mạng trước khi ngủ*, *Dọn bàn làm việc*.
   - **Loại Đo lường (Mục tiêu số):** có mục tiêu (`target_value`), đơn vị (`unit`: `ml`, `trang`, `phút`, `km`, `lần`...), và bước nhảy nhanh (`step_value`: vd `250`, `5`, `10`).
   - Chọn **lịch lặp theo thứ trong tuần** (vd: Hàng ngày, Thứ 2–Thứ 6, hoặc chọn tự do các thứ T2–CN).
   - Chọn **màu sắc** (từ bảng màu dịu mắt có sẵn trong Design System) và **biểu tượng** (icon Lucide).
   - Sửa thói quen, **Lưu trữ (Archive)** / Khôi phục thói quen cũ (giữ nguyên lịch sử), và Xóa vĩnh viễn (có xác nhận).
3. **Màn hình Hôm nay (Today Dashboard — Luồng lõi):**
   - Thanh chọn ngày trong tuần (chuyển nhanh sang hôm qua hoặc các ngày trước để check-in bù nếu quên).
   - Thẻ tóm tắt tiến độ trong ngày (số thói quen đã xong / tổng số thói quen có lịch hôm đó + thanh/vòng tiến độ).
   - Danh sách thói quen hôm nay phân nhóm rõ ràng (*Cần làm* và *Đã hoàn thành*), tách nhẹ hoặc ẩn gọn các thói quen không có lịch hôm nay (có nút xem thêm nếu muốn làm vượt lịch).
   - Check-in 1 chạm cho loại Có/Không; nút cộng nhanh `+step` / trừ `-step` / nhập số trực tiếp cho loại Đo lường.
   - Hiệu ứng hoàn thành sinh động (micro-interaction mượt, tôn trọng `prefers-reduced-motion`).
4. **Streak, Heatmap & Thống kê:**
   - Hiển thị **Chuỗi hiện tại (Current Streak)** và **Chuỗi dài nhất (Longest Streak)** cho từng thói quen và tổng quan.
   - **Lịch Heatmap** (tổng quan mức độ hoàn thành các ngày trong 3–6 tháng gần nhất trên mobile / 6–12 tháng trên desktop, và Heatmap riêng khi bấm vào chi tiết từng thói quen).
   - **Thống kê Tuần & Tháng:** tỷ lệ hoàn thành (%), số ngày đạt 100%, so sánh nhanh theo tuần/tháng, xếp hạng thói quen đều đặn nhất.

### 4.2. Để sau — Backlog (Out-of-Scope cho v1)
- Thông báo đẩy (Web Push Notification / Email nhắc nhở).
- Đăng nhập bằng Google / GitHub OAuth (sẽ cân nhắc ở v1.1).
- Chế độ Offline hoàn toàn (IndexedDB queue đồng bộ khi có mạng lại).
- Nhật ký dài / Ghi chú chi tiết kèm ảnh cho từng ngày check-in.
- Gamification phức tạp (XP, cấp độ, cửa hàng vật phẩm, bảng xếp hạng bạn bè).
- Chia sẻ công khai trang cá nhân hoặc tạo nhóm thói quen với bạn bè.
- Xuất file CSV/PDF báo cáo (có thể thêm ở v1.1).

---

## 5. Quy Tắc Nghiệp Vụ Cốt Lõi (Business Rules)

### 5.1. Quy tắc hoàn thành trong ngày
- **Thói quen Có/Không (`boolean`):** Hoàn thành khi `value >= 1` (`completed = true`). Chạm lần nữa sẽ bỏ hoàn thành (`value = 0`, `completed = false`).
- **Thói quen Đo lường (`measurable`):** Hoàn thành khi `value >= target_value` (`completed = true`).
  - Cho phép ghi nhận vượt mục tiêu (vd: mục tiêu `2000 ml`, uống `2500 ml` → vẫn tính hoàn thành 100% và hiển thị `2500 / 2000 ml`).
  - Không cho phép giá trị âm (`value >= 0`).

### 5.2. Quy tắc tính Streak thông minh (Smart Streak)
- Mỗi thói quen có tập ngày lặp `schedule_days` (ví dụ `[1, 2, 3, 4, 5]` là Thứ 2 đến Thứ 6; `1 = T2 ... 7 = CN`).
- **Ngày không thuộc lịch lặp (Ngày nghỉ):**
  - Nếu người dùng **không check-in** vào ngày nghỉ → **KHÔNG làm gãy Streak**.
  - Nếu người dùng **vẫn check-in** vào ngày nghỉ (làm thêm) → được cộng thưởng `+1` vào Streak.
- **Ngày hôm nay (Current Day):**
  - Nếu hôm nay thuộc lịch lặp nhưng người dùng **chưa check-in** → Current Streak **chưa bị reset về 0** trong suốt ngày hôm nay; nó vẫn hiển thị chuỗi liên tiếp tính đến ngày lịch gần nhất trước đó (giúp tạo động lực "giữ chuỗi" thay vì làm nản lòng).
  - Nếu hôm nay đã qua (sang ngày mới theo múi giờ người dùng) mà ngày lịch gần nhất trước đó không được hoàn thành → Current Streak reset về `0`.
- **Thói quen đã lưu trữ (Archived):** Dừng tính tiếp từ ngày lưu trữ nhưng giữ nguyên `Longest Streak` và lịch sử Heatmap trước đó.

### 5.3. Quy tắc sửa đổi thói quen không phá hỏng lịch sử
- Khi người dùng đổi `target_value` (vd: tăng mục tiêu đọc sách từ `10 trang` lên `20 trang`) hoặc đổi `schedule_days`:
  - Trạng thái `completed` đã ghi nhận của các ngày **trong quá khứ** được giữ nguyên (không bị đột ngột biến thành "chưa hoàn thành").
  - Mục tiêu mới áp dụng cho **từ hôm nay trở đi**.

---

## 6. Luồng Nghiệp Vụ Chính & Các Nhánh Ngoại Lệ

### 6.1. Luồng người dùng lần đầu (Onboarding → First Check-in)
```mermaid
flowchart TD
    A["Mở oruva.lethanhkha.id.vn"] --> B{"Đã có phiên đăng nhập?"}
    B -- Có --> C["Màn hình Hôm nay (Today)"]
    B -- Không --> D["Màn hình Đăng nhập / Đăng ký"]
    D -->|Đăng ký thành công| E{"Đã có thói quen nào?"}
    E -- Chưa (Empty State) --> F["Hiển thị Empty State kèm gợi ý mẫu nhanh<br/>(Uống nước 2000ml, Đọc sách 20 trang, Tập thể dục)"]
    F -->|Chọn mẫu hoặc tự tạo| G["Lưu thói quen đầu tiên"]
    G --> C
    E -- Đã có --> C
```

### 6.2. Luồng Check-in & Các nhánh ngoại lệ
```mermaid
flowchart TD
    T["Màn hình Hôm nay"] --> Act{"Thao tác người dùng"}
    Act -->|Chạm thói quen Có/Không| B1["Optimistic toggle + Hiệu ứng hoàn thành"]
    Act -->|Bấm +step / nhập số thói quen Đo lường| M1["Cập nhật progress bar tức thì"]
    M1 --> M2{"value >= target_value?"}
    M2 -- Có --> M3["Kích hoạt trạng thái Hoàn thành + Streak +1"]
    M2 -- Chưa --> M4["Lưu tiến độ dở dang"]
    B1 & M3 & M4 --> API["Gọi API đồng bộ server"]
    API -->|Thành công| OK["Cập nhật đồng bộ Streak & Tiến độ ngày"]
    API -->|Lỗi mạng / 5xx| ERR["Rollback UI về trạng thái trước + Toast lỗi có nút Thử lại"]
    API -->|401 Phiên hết hạn| AUTH["Thông báo hết phiên + Điều hướng Đăng nhập"]
```

### 6.3. Bảng xử lý các trường hợp biên (Edge Cases)
| Tình huống | Hành vi chuẩn của Oruva |
| :--- | :--- |
| **Chạm nhầm hoàn thành** | Bấm lại 1 lần để bỏ tick (hoặc nút `-step` / sửa số về `0` với loại đo lường); tiến độ và streak tự tính lại chính xác. |
| **Đóng form Tạo/Sửa giữa chừng** | Nếu chưa nhập gì → đóng ngay; nếu đã nhập dở → hỏi xác nhận nhẹ hoặc đóng an toàn không tạo bản ghi rác. |
| **Đăng ký bằng email đã tồn tại** | Báo lỗi rõ ràng bằng tiếng Việt (*"Email này đã được sử dụng"*) ngay dưới ô Email, không xóa dữ liệu người dùng vừa nhập. |
| **Xóa thói quen có nhiều lịch sử** | Mặc định đề xuất **Lưu trữ (Archive)** để không mất Heatmap/Streak; chỉ Xóa vĩnh viễn khi người dùng bấm chọn rõ ràng và xác nhận. |
| **Dữ liệu trống (Empty State)** | Hiển thị minh họa gọn gàng + 3–4 chip gợi ý thói quen phổ biến để tạo chỉ với 1 chạm, không để màn hình trắng trơn. |
| **Chuyển ngày lúc 00:00** | Dựa trên `timezone` của user (`Asia/Ho_Chi_Minh`) để xác định ngày "Hôm nay", tránh lệch ngày khi server VPS chạy giờ UTC. |

---

## 7. Tiêu Chí Nghiệm Thu Sản Phẩm (Success Criteria cho MVP v1)

Bản MVP v1 được coi là hoàn thành và sẵn sàng dùng thật khi đạt đủ 6 tiêu chí sau:
1. Người dùng đăng ký tài khoản mới và tạo được cả 2 loại thói quen (**Có/Không** và **Đo lường**) trong dưới 1 phút.
2. Check-in trên điện thoại và tải lại trên máy tính (cùng tài khoản) hiển thị khớp 100% trạng thái, tiến độ số, Streak và Heatmap.
3. Thuật toán Smart Streak vượt qua toàn bộ ca kiểm thử biên (ngày nghỉ theo lịch, check-in bù ngày hôm qua, vượt mục tiêu số, giữ chuỗi trong ngày hôm nay).
4. Giao diện tiếng Việt hiển thị sắc nét trên cả Mobile (`390×844`) và Desktop (`1440×900`), chuyển đổi Light/Dark mode mượt mà, không tràn layout, đủ 4 trạng thái (`loading`, `empty`, `error`, `populated`).
5. Hai tài khoản khác nhau hoàn toàn không thể truy cập chéo dữ liệu của nhau qua cả UI lẫn API.
6. Triển khai chạy ổn định trên `https://oruva.lethanhkha.id.vn` (`200 OK`, HTTPS tự động) với mức tiêu thụ RAM container nằm trong ngưỡng an toàn (< 100 MiB) cho VPS 1 GB RAM.
