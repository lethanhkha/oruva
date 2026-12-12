# Kế Hoạch Triển Khai Chi Tiết Bộ 3 Dự Án Đồ Án: Oruva → Tideway → Daybreak

> **Ngày lập:** 11/12/2026  
> **Phạm vi:** Lộ trình cuốn chiếu từ hoàn thiện **Oruva v2.0** → xây dựng mới **Tideway** → xây dựng mới **Daybreak**, kèm checklist nghiệm thu sau từng task để chủ dự án duyệt trước khi chuyển bước.  
> **Mục tiêu chất lượng:** Mỗi sản phẩm không chỉ dừng ở CRUD + biểu đồ cơ bản mà phải có **điểm nhấn kỹ thuật & AI thực tế** xứng tầm đồ án.

---

## 1. Tổng Quan Tiến Độ & Nguyên Tắc Vận Hành

| Giai đoạn | Dự án | Thời lượng dự kiến | Trạng thái đầu vào | Mục tiêu đầu ra |
| :---: | :--- | :---: | :--- | :--- |
| **1** | **Oruva** | **6 ngày** | Đã live v1.0, xong Đợt 1–4 / 12 (`docs/07-roadmap-v1.1-v1.2.md`) | Hoàn tất bản Đồ án v2.0 (Export/Import, Milestones + Streak Freeze, Offline Queue, Web Push, AI Habit Coach) & Deploy VPS |
| **2** | **Tideway** | **12 ngày** | Đã có PRD Gate 1 & Kiến trúc Gate 2, chưa code | Nâng cấp PRD bản đồ án (Multi-Currency + FX Engine, AI Quick-Entry/Receipt OCR, Recurring, Goals, Forecast, AI Advisor) → Fullstack → Deploy `tideway.lethanhkha.id.vn` |
| **3** | **Daybreak** | **10 ngày** | Đã có PRD Gate 1 & Kiến trúc Gate 2, chưa code | Nâng cấp PRD bản đồ án (AI Auto-Scheduler, Natural Language Quick-Add, Focus Timer Planned vs Actual, AI Daily Briefing) → Fullstack → Deploy `daybreak.lethanhkha.id.vn` |

**Tổng thời gian:** ~28 ngày (~4 tuần), nhịp độ **3 – 4 giờ/ngày**.

### Nguyên tắc làm việc (Gate & Approval)
1. **Làm cuốn chiếu từng dự án, từng task:** Hoàn thành trọn vẹn 1 task (hoặc 1 ngày) → bạn kiểm tra theo checklist → bấm **Duyệt** rồi mới chuyển sang task/dự án tiếp theo.
2. **Mỗi ngày 1 nhịp chuẩn (3–4 giờ):**
   - `30–45 phút`: Chốt/đọc đặc tả & thiết kế cho task trong ngày.
   - `2–2.5 giờ`: Code & viết test tự động (vertical slice: DB + API + UI).
   - `30 phút`: Chạy verify tự động + bạn tự test tay trên trình duyệt theo checklist.
3. **Trên VPS 1 GB RAM (`180.93.102.228`):** Luôn backup DB (`pg_dump`) trước khi chạy migration production và chỉ build từng service một.

---

## 2. Bộ Checklist Nghiệm Thu Chuẩn (Dùng Sau Mỗi Task)

### A. Task Viết Tài Liệu (PRD / Kiến trúc / Roadmap)
- [ ] Bài toán thực tế, đối tượng sử dụng và **điểm nhấn đồ án** đã đủ nổi bật, thuyết phục chưa?
- [ ] Các quy tắc nghiệp vụ (Business Rules) và nhánh ngoại lệ (mất mạng, múi giờ, làm tròn tiền, dữ liệu trùng/thiếu) đã chặt chẽ chưa?
- [ ] Schema DB, danh sách API và luồng dữ liệu đã đủ rõ để code thẳng mà không phải đoán mò chưa?
- [ ] **Chốt:** Chủ dự án duyệt **Gate** trước khi qua bước thiết kế UI hoặc code.

### B. Task Thiết Kế Giao Diện (UX Flow / Design System / UI Polish)
- [ ] Bố cục trên **Desktop** và **Mobile** gọn gàng, nhìn vào biết ngay thao tác chính ở đâu chưa?
- [ ] Màu sắc (Light/Dark), font chữ, khoảng cách, trạng thái rỗng/loading/lỗi có **ưng mắt** chưa?
- [ ] Thao tác chính (check-in, ghi thu/chi, xếp lịch) có thực hiện được trong **dưới 5 giây** không?
- [ ] **Chốt:** Chủ dự án xác nhận **ưng mắt** mới đóng khung giao diện.

### C. Task Code (Backend + Frontend theo Vertical Slice)
- [ ] `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` **xanh 100% không lỗi**.
- [ ] Mở trình duyệt test **happy path**: thao tác chính chạy mượt, tải lại trang (F5) dữ liệu vẫn giữ nguyên.
- [ ] Test **edge case**: nhập thiếu/sai định dạng, thao tác khi mạng chậm/lỗi, co trình duyệt về màn hình điện thoại (`375px`) không bị vỡ/tràn ngang.
- [ ] Mở DevTools → Console & Network tab không có lỗi đỏ `4xx/5xx` bất thường.

### D. Task Deploy Production (VPS)
- [ ] Đã chạy backup DB trước khi áp dụng migration mới.
- [ ] Đã chạy `deploy_to_vps.ps1 -Service <tên-service>` thành công, kiểm tra `https://<domain>/api/health` trả về `200 OK`.
- [ ] Kiểm tra `free -m` và `docker stats --no-stream` trên VPS vẫn trong ngưỡng an toàn.

---

## 3. Chiến Lược Điểm Nhấn Tầm Đồ Án (Vượt Xa CRUD)

| Dự án | Điểm nhấn kỹ thuật & AI nổi bật | Giá trị thực tế |
| :--- | :--- | :--- |
| **Oruva v2.0** | **1. Streak Freeze** (lá chắn bảo vệ chuỗi có giới hạn/tháng)<br>**2. Offline-First Queue** (IndexedDB tự đồng bộ khi có mạng)<br>**3. Web Push theo múi giờ**<br>**4. Oruva AI Habit Coach** (Gemini API + Fallback thống kê phân tích drop-off pattern) | Không bị mất dữ liệu khi mất mạng trên điện thoại; không gãy chuỗi oan khi ốm/bận; có báo cáo tuần gợi ý đổi lịch thông minh. |
| **Tideway** | **1. Đa tiền tệ thực thụ + FX Engine** (tỷ giá live cache Redis, chuyển khoản xuyên tiền tệ lưu tỷ giá snapshot chuẩn ACID)<br>**2. AI Quick-Entry & Quét hóa đơn (Receipt OCR)**<br>**3. Recurring + Savings Goals + Cashflow Forecast**<br>**4. AI Financial Advisor** (phát hiện chi tiêu bất thường) | Quản lý tiền VND lẫn ngoại tệ chính xác từng xu; nhập chi tiêu bằng 1 câu tiếng Việt hoặc chụp hóa đơn; biết trước nguy cơ cháy ví cuối tháng. |
| **Daybreak** | **1. AI Auto-Scheduler** (tự xếp lịch Time-blocking từ danh sách việc chưa lên lịch)<br>**2. Natural Language Quick-Add**<br>**3. Focus Timer (Pomodoro/Deep Work) + Planned vs Actual**<br>**4. AI Daily Briefing & Weekly Review** | Biến danh sách việc rối rắm thành lịch trình theo giờ chỉ với 1 chạm; đo độ chính xác ước lượng thời gian làm việc. |

---

## 4. GIAI ĐOẠN 1: ORUVA v2.0 (6 Ngày)

> **Hiện trạng đầu vào:** Đã hoàn thành Đợt 1 (`Active Sessions + 00:00 sync`), Đợt 2 (`Quick Note`), Đợt 3 (`time_of_day + sortOrder`), Đợt 4 (`So sánh kỳ trước trên /insights`).  
> **Đề xuất tinh gọn:** Chuyển 8 đợt còn lại (`Đợt 5–12` cũ) thành **5 đợt trọng tâm (`Đợt 5–9` mới)** — bỏ qua Quên mật khẩu SMTP, Google OAuth và Share Card để tập trung vào Offline Queue, Streak Freeze, Web Push và **AI Habit Coach**.

### Ngày 1 — Chốt Roadmap Oruva v2.0 + Đợt 5: Export / Import Dữ liệu
- **Task 1.1 (Tài liệu):** Cập nhật `docs/07-roadmap-v1.1-v1.2.md` theo cấu trúc 5 đợt tinh gọn (bổ sung đặc tả Streak Freeze & AI Habit Coach).
- **Task 1.2 (Backend):** Bổ sung `GET /api/v1/stats/export?format=csv|json` (CSV chuẩn UTF-8 BOM, JSON kèm metadata) và `POST /api/v1/stats/import` (khôi phục/nhập dữ liệu từ JSON có kiểm tra hợp lệ).
- **Task 1.3 (Frontend):** Gắn nút Tải xuống CSV / JSON và Khôi phục JSON tại `/insights` và `/settings`.
- **Checklist bạn kiểm tra cuối Ngày 1:**
  - [ ] Đọc & duyệt bản cập nhật `docs/07-roadmap-v1.1-v1.2.md`.
  - [ ] Tải file CSV mở bằng Microsoft Excel trên Windows: tiếng Việt có dấu hiển thị chuẩn, không lỗi font.
  - [ ] Xuất JSON rồi thử import lại vào tài khoản test: dữ liệu thói quen & lịch sử khớp 100%.
  - [ ] `npm run typecheck && npm run lint && npm test && npm run build` xanh.

### Ngày 2 — Đợt 6: Gamification (Milestones) & Lá Chắn Bảo Vệ Chuỗi (Streak Freeze)
- **Task 2.1 (Shared Engine & DB):**
  - Thêm cột/bảng lưu Streak Freeze (mặc định tối đa 2 lượt/tháng theo user) và bảng/trạng thái ngày được bảo vệ chuỗi.
  - Viết engine tính cột mốc huy hiệu trong `shared/` (chuỗi 7 / 21 / 30 / 100 ngày, tổng lượt check-in, ngày đạt 100%).
- **Task 2.2 (API & Frontend):**
  - API kích hoạt Streak Freeze cho ngày bị lỡ gần nhất & endpoint lấy danh sách huy hiệu.
  - Giao diện trưng bày Huy hiệu + thanh tiến độ mở khóa trên `/profile` và `/insights`, nút dùng Streak Freeze trên chi tiết thói quen.
- **Checklist bạn kiểm tra cuối Ngày 2:**
  - [ ] Giao diện huy hiệu & trạng thái Streak Freeze trên `/profile` và `/insights` nhìn gọn, ưng mắt.
  - [ ] Test kịch bản: giả lập 1 ngày bỏ lỡ làm đứt chuỗi → bấm dùng **Streak Freeze** → chuỗi được nối lại, số lượt Freeze còn lại giảm đúng 1.
  - [ ] Test hết lượt Freeze trong tháng thì hệ thống chặn không cho dùng thêm.

### Ngày 3 — Đợt 7: Offline-First Queue (IndexedDB)
- **Task 3.1 (IndexedDB Queue Layer):** Xây dựng module hàng đợi thao tác trong IndexedDB (`client/src/lib/offlineQueue.ts`) lưu các thao tác check-in/note khi mất mạng (kèm timestamp & idempotency key).
- **Task 3.2 (UI & Auto-Sync):**
  - Khi `navigator.onLine === false` hoặc request rớt mạng: ghi vào queue và cập nhật Optimistic UI thay vì rollback mất thao tác.
  - Khi sự kiện `online` kích hoạt: tự xả hàng đợi tuần tự lên server và hiển thị badge số thao tác đang chờ đồng bộ trên AppShell.
- **Checklist bạn kiểm tra cuối Ngày 3:**
  - [ ] Mở DevTools → Network → chọn **Offline**, bấm check-in 3 thói quen + ghi chú → giao diện vẫn nhận thao tác và hiện chỉ báo *"Đang chờ đồng bộ (3)"*.
  - [ ] Chuyển lại **Online** → badge tự chạy về `0`, F5 tải lại trang dữ liệu vẫn còn nguyên từ server.
  - [ ] `npm run typecheck && npm run lint && npm test` xanh.

### Ngày 4 — Đợt 8: Web Push Notification Theo Múi Giờ
- **Task 4.1 (Backend):** Thêm bảng `push_subscriptions`, cột `reminder_time` (`HH:mm`, nullable) vào `habits`, cấu hình VAPID keys và scheduler kiểm tra mỗi phút theo múi giờ từng user (chỉ nhắc thói quen chưa hoàn thành).
- **Task 4.2 (Service Worker & UI):**
  - Nâng cấp `client/public/sw.js` xử lý `push` và `notificationclick` mở thẳng màn hình Hôm nay.
  - Thêm nút Bật/Tắt thông báo đẩy tại `/settings` và chọn giờ nhắc trong `HabitFormModal`.
- **Checklist bạn kiểm tra cuối Ngày 4:**
  - [ ] Cấp quyền thông báo tại `/settings`, đặt giờ nhắc cho 1 thói quen sau 2 phút, đóng tab trình duyệt.
  - [ ] Kiểm tra thông báo đẩy nổ đúng giờ; bấm vào thông báo mở thẳng trang Hôm nay của Oruva.
  - [ ] Thói quen đã check-in rồi thì không bị gửi thông báo nhắc thừa.

### Ngày 5 — Đợt 9: Oruva AI Habit Coach (Điểm Nhấn Đồ Án)
- **Task 5.1 (Backend Analysis + Gemini API):**
  - Tổng hợp dữ liệu 14–30 ngày gần nhất của user (tỷ lệ theo thứ, buổi Sáng/Chiều/Tối, chuỗi, các ghi chú ngắn `note`).
  - Tích hợp Gemini API sinh **Báo cáo phong độ tuần & Đề xuất điều chỉnh lịch cụ thể** + cơ chế **Fallback phân tích thống kê thông minh** khi không có API key hoặc AI quá tải.
  - Cache kết quả theo ngày/tuần trong Redis hoặc DB để tiết kiệm token và phản hồi nhanh.
- **Task 5.2 (Frontend):** Dựng thẻ **Trợ lý Oruva AI** trên `/insights` (hiển thị nhận xét, điểm yếu theo thứ/buổi, nút làm mới phân tích).
- **Checklist bạn kiểm tra cuối Ngày 5:**
  - [ ] Mở `/insights`, bấm chạy phân tích AI → nội dung tư vấn bám sát dữ liệu check-in thật (nhắc đúng tên thói quen, đúng thứ/buổi hay bỏ lỡ).
  - [ ] Thử ngắt API key Gemini → hệ thống vẫn trả về phân tích thống kê fallback mạch lạc, không văng lỗi 500.
  - [ ] Giao diện thẻ AI hài hòa cả Light Mode (Fresh Mint) và Dark Mode (Cozy Midnight).

### Ngày 6 — QA Tổng Thể, Deploy VPS & Đóng Gói Hồ Sơ Oruva
- **Task 6.1:** Chạy full `npm run typecheck && npm run lint && npm test && npm run build` và cập nhật `docs/05-qa-report.md`, `docs/06-operations-maintenance.md`, `README.md`.
- **Task 6.2:** Backup `oruva_db` trên VPS → chạy migration mới → deploy qua `T:\VPS_Backups\deploy_to_vps.ps1 -Service oruva-web`.
- **Checklist bạn kiểm tra cuối Ngày 6:**
  - [ ] Mở `https://oruva.lethanhkha.id.vn` trên cả **PC** và **điện thoại thật** (cài PWA ra màn hình chính), test lại các luồng mới.
  - [ ] Xác nhận `/api/health` trả về `200 OK`, RAM VPS ổn định.
  - [ ] Cập nhật trạng thái **Oruva** trên Notion sang `Maintenance` (`100%`), chuyển sang **Tideway**!

---

## 5. GIAI ĐOẠN 2: TIDEWAY (12 Ngày)

> **Thư mục dự án:** `T:\Website\Tideway`  
> **Domain mục tiêu:** `https://tideway.lethanhkha.id.vn` · **DB:** `tideway_db` trên `infra-postgres`

### Ngày 1 — Viết Lại PRD Bản Đồ Án (`docs/01-product-prd.md`)
- **Task 1.1:** Nâng cấp `docs/01-product-prd.md` thành bản hoàn chỉnh tầm đồ án:
  - Đa ví & **Đa đơn vị tiền tệ (Multi-Currency + Live FX Engine + Chuyển khoản xuyên tiền tệ lưu tỷ giá snapshot chuẩn ACID)**.
  - **AI Quick-Entry** (nhập câu tiếng Việt tách đa giao dịch) & **Receipt OCR** (quét ảnh hóa đơn).
  - **Giao dịch định kỳ (Recurring)**, **Quỹ mục tiêu (Savings Goals)**, **Dự báo dòng tiền (Cashflow Forecast & Burn Rate)**.
  - **AI Financial Advisor** (phát hiện chi tiêu bất thường & gợi ý tối ưu ngân sách).
- **Checklist bạn kiểm tra cuối Ngày 1 (Gate 1):**
  - [ ] Đọc kỹ PRD: mọi tính năng đều có giá trị thực tế, không rườm rà.
  - [ ] Quy tắc làm tròn & quy đổi đa tiền tệ (`decimal.js`, tỷ giá snapshot) rõ ràng.
  - [ ] **Duyệt Gate 1** để chuyển sang Kiến trúc & Thiết kế UI.

### Ngày 2 — Cập Nhật Kiến Trúc (`docs/02`) & Thiết Kế UX / Design System (`docs/03`, `DESIGN.md`)
- **Task 2.1:** Cập nhật `docs/02-system-architecture.md` (bổ sung bảng `fx_rates`, `recurring_rules`, `savings_goals`, `goal_contributions`, luồng cache tỷ giá Redis, adapter Gemini Vision/Text).
- **Task 2.2:** Viết `docs/03-ux-flows-wireframes.md` và `docs/DESIGN.md` (phong cách tài chính tinh gọn, bảng màu Light/Dark, layout Desktop đa cột & Mobile 1 chạm).
- **Checklist bạn kiểm tra cuối Ngày 2 (Gate 2 & 3):**
  - [ ] Schema DB và API contract đã đầy đủ, sạch sẽ.
  - [ ] Wireframe màn hình Tổng quan, Nhập giao dịch nhanh (< 5s), Ví đa tiền tệ và Ngân sách nhìn **ưng mắt**.
  - [ ] **Duyệt Gate 2 & 3** để bắt đầu dựng code.

### Ngày 3 — Khởi Tạo Monorepo, DB Schema, Auth & Cài Đặt Cá Nhân
- **Task 3.1:** Dựng monorepo (`shared/`, `server/`, `client/`), cấu hình Drizzle ORM + `tideway_db` + Redis client + Vitest + ESLint.
- **Task 3.2:** Code Auth (Đăng ký + seed 9 danh mục mặc định, Đăng nhập, Đăng xuất, quản lý phiên) và Trang Cài đặt (đồng tiền gốc `baseCurrency`, múi giờ, theme Sáng/Tối/Hệ thống).
- **Checklist bạn kiểm tra cuối Ngày 3:**
  - [ ] Đăng ký tài khoản mới → tự có 9 danh mục mặc định, F5 không mất đăng nhập.
  - [ ] Đổi đồng tiền gốc & theme hoạt động tức thì; `typecheck/lint/test` xanh.

### Ngày 4 — Đa Ví & Hệ Thống Đa Tiền Tệ (Wallets + Live FX Engine)
- **Task 4.1 (FX Engine):** Xây dựng `FxService` lấy tỷ giá tham chiếu (cache Redis 6–12h + bảng `fx_rates` fallback), hỗ trợ cập nhật tỷ giá thủ công khi cần.
- **Task 4.2 (Wallets CRUD & Net Worth):** CRUD 5 loại ví (`cash`, `bank`, `e_wallet`, `savings`, `credit`) với `currency` riêng từng ví, cờ `include_in_net_worth`, Archive/Restore ví, và tính Tổng tài sản ròng quy đổi về `baseCurrency`.
- **Checklist bạn kiểm tra cuối Ngày 4:**
  - [ ] Tạo 1 ví `VND` và 1 ví `USD`, kiểm tra thẻ Tổng tài sản ròng quy đổi đúng theo tỷ giá hiện tại.
  - [ ] Thử Archive ví đã chọn mặc định → hệ thống tự chuyển mặc định sang ví khác.

### Ngày 5 — Sổ Giao Dịch Chuẩn ACID (Thu / Chi / Chuyển Khoản Xuyên Tiền Tệ)
- **Task 5.1 (Backend ACID):** Code tạo/sửa/xóa giao dịch với `SELECT ... FOR UPDATE` + `decimal.js`, hỗ trợ **Chuyển khoản xuyên tiền tệ** (VD: ví USD → ví VND, lưu `exchange_rate` snapshot và `destination_amount`).
- **Task 5.2 (Frontend):** Modal/Drawer nhập giao dịch tối ưu tốc độ (< 5 giây), gom nhóm danh sách theo ngày, hiển thị rõ số tiền gốc & số tiền quy đổi.
- **Checklist bạn kiểm tra cuối Ngày 5:**
  - [ ] Test chuyển tiền từ ví `USD` sang ví `VND`, rồi thử **Sửa** số tiền và **Xóa** giao dịch → kiểm tra số dư cả 2 ví hoàn tác chính xác tuyệt đối, không lệch 0.01.
  - [ ] Viết & chạy pass integration test cho tình huống trừ/chuyển quá số dư.

### Ngày 6 — Danh Mục Tùy Chỉnh, Bộ Lọc Đa Tầng, Filter Insight & Export CSV
- **Task 6.1:** CRUD & Archive danh mục (không cho trùng tên cùng loại, bảo toàn giao dịch cũ).
- **Task 6.2:** Bộ lọc đa tầng (Kỳ / Khoảng ngày / Ví / Loại / Danh mục / Từ khóa) + thẻ **Filter Insight** động + xuất **CSV UTF-8 BOM** theo bộ lọc.
- **Checklist bạn kiểm tra cuối Ngày 6:**
  - [ ] Lọc kết hợp nhiều điều kiện → thẻ Filter Insight tính đúng tổng thu/chi, trung bình và % tỷ trọng.
  - [ ] Mở file CSV xuất ra bằng Excel: hiển thị chuẩn tiếng Việt và đủ cột tiền tệ/tỷ giá.

### Ngày 7 — Ngân Sách Tháng (Monthly Budgets) & Cảnh Báo 3 Ngưỡng
- **Task 7.1:** API & UI đặt hạn mức theo danh mục chi trong tháng, quy đổi chi tiêu đa tiền tệ về `baseCurrency` của user, nút **"Sao chép hạn mức từ tháng trước"**.
- **Task 7.2:** Thanh tiến độ 3 ngưỡng (`<80%` An toàn, `80–99%` Sắp chạm trần, `>=100%` Vượt ngân sách).
- **Checklist bạn kiểm tra cuối Ngày 7:**
  - [ ] Thêm khoản chi làm ngân sách nhảy qua mốc 80% và 100% → thanh tiến độ & cảnh báo đổi màu ngay lập tức.
  - [ ] Test nút sao chép hạn mức từ tháng trước sang tháng hiện tại.

### Ngày 8 — Giao Dịch Định Kỳ, Quỹ Mục Tiêu & Dự Báo Dòng Tiền
- **Task 8.1:** **Recurring Transactions** (hằng ngày/tuần/tháng — tự nhắc hoặc tự ghi sổ cho tiền nhà, lương, gói cước).
- **Task 8.2:** **Savings Goals** (tạo quỹ mục tiêu, nạp/rút liên kết ví) + **Cashflow Forecast** (tính *Burn Rate* hằng ngày, dự báo số dư cuối tháng và cảnh báo ngày dự kiến vượt ngân sách).
- **Checklist bạn kiểm tra cuối Ngày 8:**
  - [ ] Tạo mục tiêu tiết kiệm và nạp tiền thử → số dư ví và tiến độ quỹ cập nhật đồng bộ.
  - [ ] Xem thẻ Dự báo dòng tiền: con số Burn Rate và dự đoán cuối tháng hợp lý, dễ hiểu.

### Ngày 9 — AI Quick-Entry (Tiếng Việt Tự Nhiên) & Quét Hóa Đơn (Receipt OCR)
- **Task 9.1 (Backend AI):** Endpoint nhận text tự nhiên (*"Sáng ăn phở 45k tiền mặt, chiều đổ xăng 100k MoMo"*) hoặc ảnh hóa đơn → Gemini API bóc tách thành mảng đề xuất giao dịch (số tiền, loại, ví gợi ý, danh mục gợi ý, ngày) + parser fallback cho text đơn giản.
- **Task 9.2 (Frontend):** Giao diện nhập nhanh AI 1 ô gõ / tải ảnh hóa đơn → màn hình xem trước cho phép chỉnh nhanh rồi bấm **Lưu tất cả**.
- **Checklist bạn kiểm tra cuối Ngày 9:**
  - [ ] Thử gõ 3–4 câu tiếng Việt đời thường (có cả `50k`, `1tr2`, nhiều khoản trong 1 câu) → bóc tách chuẩn.
  - [ ] Tải 1 ảnh hóa đơn thật (siêu thị/quán ăn) → nhận diện đúng tổng tiền và gợi ý đúng danh mục.

### Ngày 10 — Dashboard Tổng Quan, Biểu Đồ & AI Financial Advisor
- **Task 10.1:** Dựng Dashboard hoàn chỉnh (Net Worth, Tóm tắt kỳ, Donut cơ cấu chi, Biểu đồ 6 tháng Thu/Chi, Tiến độ Quỹ & Ngân sách).
- **Task 10.2:** Tích hợp **AI Financial Advisor** phân tích bất thường chi tiêu (Anomaly Detection) và gợi ý điều chỉnh ngân sách tháng tới.
- **Checklist bạn kiểm tra cuối Ngày 10:**
  - [ ] Duyệt toàn diện giao diện Dashboard trên Desktop & Mobile (Light/Dark): bố cục thoáng, biểu đồ sắc nét, **ưng mắt**.
  - [ ] Chạy AI Advisor trên dữ liệu test có khoản chi đột biến → AI chỉ ra đúng danh mục bất thường.

### Ngày 11 — Responsive Polish, PWA & Bộ Test Tự Động Toàn Diện
- **Task 11.1:** Cấu hình PWA (`manifest`, `sw.js`, icons), tối ưu mobile thumb-zone, hoàn thiện trạng thái rỗng/loading/lỗi.
- **Task 11.2:** Hoàn tất bộ test Unit (`decimal.js`, FX), Integration (ACID transaction + cô lập `user_id`), và E2E Playwright (desktop + mobile).
- **Checklist bạn kiểm tra cuối Ngày 11:**
  - [ ] Toàn bộ `typecheck`, `lint`, `test`, `test:e2e`, `build` **xanh 100%**.
  - [ ] Mở ở màn hình `375px` nhập thử 1 khoản chi mới: hoàn thành trong **dưới 5 giây**.

### Ngày 12 — Deploy VPS (`tideway.lethanhkha.id.vn`) & Cấu Hình Backup
- **Task 12.1:** Tạo `tideway_db` trên `infra-postgres`, thêm `tideway-web` vào `/opt/apps/docker-compose.yml` & `Caddyfile`, cập nhật `deploy_to_vps.ps1` và `/opt/scripts/backup.sh`.
- **Task 12.2:** Deploy production, chạy thử backup `tideway_db` & viết `README.md`, `docs/05-qa-report.md`, `docs/06-operations-maintenance.md`.
- **Checklist bạn kiểm tra cuối Ngày 12:**
  - [ ] Truy cập `https://tideway.lethanhkha.id.vn` live `200 OK`, dùng thử tạo ví/giao dịch/AI trên điện thoại thật.
  - [ ] Kiểm tra `/opt/backups/` có file `tideway_db_*.sql.gz`.
  - [ ] Cập nhật Notion **Tideway** → `Maintenance` (`100%`), chuyển sang **Daybreak**!

---

## 6. GIAI ĐOẠN 3: DAYBREAK (10 Ngày)

> **Thư mục dự án:** `T:\Website\Daybreak`  
> **Domain mục tiêu:** `https://daybreak.lethanhkha.id.vn` · **DB:** `daybreak_db` trên `infra-postgres`

### Ngày 1 — Viết Lại PRD Bản Đồ Án (`docs/01-product-prd.md`)
- **Task 1.1:** Nâng cấp `docs/01-product-prd.md` thành bản đồ án:
  - Tasks + Subtasks (deadline riêng) + Kanban + Weekly Planner + Time-blocking Timeline + Reminders.
  - **AI Auto-Scheduler** (tự xếp lịch các việc chưa lên lịch vào khung giờ trống dựa theo ưu tiên, deadline, thời lượng & khung giờ làm việc).
  - **Natural Language Quick-Add** (*"Làm slide đồ án 2 tiếng tối mai ưu tiên cao nhắc trước 15p"*).
  - **Focus Timer (Pomodoro / Deep Work)** gắn với Time-block + thống kê **Planned vs Actual**.
  - **AI Daily Briefing & Weekly Review**.
- **Checklist bạn kiểm tra cuối Ngày 1 (Gate 1):**
  - [ ] Đọc kỹ PRD: quy tắc lặp lại, quy tắc chồng lấn time-block, thuật toán ưu tiên xếp lịch AI đã chặt chẽ chưa.
  - [ ] **Duyệt Gate 1**.

### Ngày 2 — Cập Nhật Kiến Trúc (`docs/02`) & Thiết Kế UX / Design System (`docs/03`, `DESIGN.md`)
- **Task 2.1:** Cập nhật `docs/02-system-architecture.md` (bảng `tasks`, `subtasks`, `time_blocks`, `focus_sessions`, `reminders`, `tags`, kiến trúc AI Auto-Scheduler).
- **Task 2.2:** Viết `docs/03-ux-flows-wireframes.md` và `docs/DESIGN.md` (thiết kế Timeline kéo thả mượt, Weekly Planner 7 ngày + Unscheduled, Focus Timer nổi).
- **Checklist bạn kiểm tra cuối Ngày 2 (Gate 2 & 3):**
  - [ ] Duyệt schema DB, wireframe Timeline/Kanban/Today Command Center có gọn, dễ thao tác và **ưng mắt** không.
  - [ ] **Duyệt Gate 2 & 3**.

### Ngày 3 — Khởi Tạo Monorepo, Auth, Tasks, Subtasks, Tags & Undo Xóa
- **Task 3.1:** Dựng monorepo (`shared/`, `server/`, `client/`), Drizzle ORM (`daybreak_db`), Auth + Cài đặt cá nhân (`workday_start_hour`, `workday_end_hour`, múi giờ, theme).
- **Task 3.2:** CRUD Tasks + Subtasks (deadline riêng, thanh % tiến độ) + Tags (`TASK`/`REMINDER`) + Toast **Hoàn tác xóa (6 giây)**.
- **Checklist bạn kiểm tra cuối Ngày 3:**
  - [ ] Tạo task, thêm 3 subtasks có hạn chót khác nhau, thử xóa task rồi bấm **Hoàn tác** trong 6s → khôi phục nguyên vẹn.

### Ngày 4 — Đa Góc Nhìn: List View + Kanban Board + Weekly Planner
- **Task 4.1:** List View (lọc nhanh, lọc đa thẻ, tìm kiếm tức thì, Focus Mode) + Kanban Board (3 cột `TODO` / `IN_PROGRESS` / `DONE`).
- **Task 4.2:** Weekly Planner (7 ngày trong tuần + cột *Chưa lên lịch*, ẩn ngày đã qua) với kéo thả Optimistic UI (tự rollback nếu lỗi API).
- **Checklist bạn kiểm tra cuối Ngày 4:**
  - [ ] Kéo thả task qua lại giữa các cột Kanban và các ngày trong tuần → mượt, F5 giữ nguyên trạng thái.

### Ngày 5 — Time-Blocking Timeline (Ngày & Tuần)
- **Task 5.1:** Lưới Timeline bước nhảy 15 phút (hỗ trợ cả chế độ Ngày và Tuần), kéo task từ cột Unscheduled thả vào khung giờ, hoặc tạo khối thời gian độc lập (*Deep Work*, *Họp*).
- **Task 5.2:** Kéo giãn cạnh dưới để đổi thời lượng, kéo di chuyển đổi giờ/ngày, chia cột song song và **cảnh báo trực quan khi trùng lịch**.
- **Checklist bạn kiểm tra cuối Ngày 5:**
  - [ ] Kéo task vào khung `09:00`, kéo giãn thành `10:30`, thử xếp 1 khối khác đè lên → chia cột rõ ràng và hiện cảnh báo trùng giờ.

### Ngày 6 — Nhắc Nhở Thông Minh (Reminders), Chuông Web Audio & Lặp Lại
- **Task 6.1:** CRUD Reminders (`scheduled_at`, `remind_before`, liên kết `task_id`), Timeline nhắc nhở theo 4 trạng thái (`SCHEDULED`, `SNOOZED`, `COMPLETED`, `MISSED`).
- **Task 6.2:** Engine chuông Web Audio + `RingingReminderModal` (Hoãn 5/10/15p, Hoàn thành, Tắt chuông) + tự sinh kỳ kế tiếp cho Task & Reminder lặp lại (`DAILY`/`WEEKLY`/`MONTHLY`).
- **Checklist bạn kiểm tra cuối Ngày 6:**
  - [ ] Đặt nhắc nhở sau 2 phút → chuông kêu đúng giờ, modal nổi lên; test **Hoãn 5 phút** và test hoàn thành task lặp lại sinh đúng ngày kỳ sau.

### Ngày 7 — Focus Timer (Deep Work) & Thống Kê Planned vs Actual
- **Task 7.1:** Bộ đếm Focus Timer (Pomodoro 25/5 hoặc theo thời lượng của Time-block đang chạy), lưu `focus_sessions` gắn với `time_block_id` / `task_id`.
- **Task 7.2:** Trang/Thẻ thống kê **Planned vs Actual** (tổng giờ dự kiến vs giờ tập trung thực tế, tỷ lệ chính xác ước lượng *Estimation Accuracy*).
- **Checklist bạn kiểm tra cuối Ngày 7:**
  - [ ] Bấm Focus trực tiếp trên 1 Time-block → đếm giờ mượt, hoàn thành phiên → biểu đồ Planned vs Actual cập nhật đúng số phút.

### Ngày 8 — AI Auto-Scheduler, Natural Language Quick-Add & AI Briefing
- **Task 8.1:** **AI Auto-Scheduler** (thuật toán tìm slot trống trong khung giờ làm việc + Gemini tinh chỉnh theo ưu tiên/deadline/năng lượng) → trả về lịch đề xuất (Preview) để user xem trước rồi bấm **Áp dụng 1 chạm**.
- **Task 8.2:** **Natural Language Quick-Add** (1 ô gõ tiếng Việt tạo Task/Time-block/Reminder) + **AI Daily Briefing / Weekly Review** (gợi ý Top 3 việc quan trọng nhất trong ngày).
- **Checklist bạn kiểm tra cuối Ngày 8:**
  - [ ] Để 6–8 việc chưa xếp lịch (khác độ ưu tiên & deadline), bấm **Tự động xếp lịch AI** → lịch đề xuất không đè lên các khối đã có và hợp lý về mặt thời gian.
  - [ ] Gõ *"Ôn thi CSDL 90 phút tối mai 20h nhắc trước 15p"* → tạo chuẩn Task + Time-block + Reminder.

### Ngày 9 — Today Command Center, Polish Mobile PWA & Test Tự Động
- **Task 9.1:** Hoàn thiện màn hình **Hôm nay (Today Command Center)**: Timeline hôm nay + Top 5 việc ưu tiên + Nhắc nhở sắp tới + AI Briefing gọn trên 1 màn hình.
- **Task 9.2:** Cấu hình PWA (`manifest`, `sw.js`), kiểm tra giao diện mobile (`375px`), chạy full Unit + Integration + E2E Playwright.
- **Checklist bạn kiểm tra cuối Ngày 9:**
  - [ ] Mở Today Command Center trên điện thoại & PC: bố cục sạch, đẹp, **ưng mắt**.
  - [ ] Toàn bộ `typecheck`, `lint`, `test`, `test:e2e`, `build` **xanh 100%**.

### Ngày 10 — Deploy VPS (`daybreak.lethanhkha.id.vn`) & Hoàn Tất Bộ 3 Đồ Án
- **Task 10.1:** Tạo `daybreak_db` trên `infra-postgres`, thêm `daybreak-web` vào `/opt/apps/docker-compose.yml` & `Caddyfile`, cập nhật `deploy_to_vps.ps1` và `/opt/scripts/backup.sh`.
- **Task 10.2:** Deploy production, chạy thử backup `daybreak_db`, viết `README.md`, `docs/05-qa-report.md`, `docs/06-operations-maintenance.md`, và cập nhật Portfolio (`https://lethanhkha.id.vn`) + Notion.
- **Checklist bạn kiểm tra cuối Ngày 10:**
  - [ ] Truy cập `https://daybreak.lethanhkha.id.vn` live `200 OK`, test AI Auto-Scheduler & Focus Timer trên bản live.
  - [ ] Kiểm tra cron backup VPS đã có đủ `oruva_db`, `tideway_db`, `daybreak_db`.
  - [ ] Cập nhật Notion **Daybreak** → `Maintenance` (`100%`). Hoàn thành trọn vẹn bộ 3 sản phẩm đồ án!

---

## 7. Lệnh Khởi Chạy Nhanh Khi Mở Workspace Oruva

Khi bạn mở workspace `T:\Website\Oruva` để làm tiếp **Ngày 1**, chỉ cần nhắn:
> *"Đọc `docs/08-ke-hoach-trien-khai-chi-tiet.md` và bắt đầu Ngày 1 của Oruva: cập nhật `docs/07-roadmap-v1.1-v1.2.md` để tôi duyệt trước khi code Đợt 5."*
