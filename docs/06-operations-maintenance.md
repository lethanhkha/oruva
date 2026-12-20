# Tài Liệu Vận Hành & Bảo Trì (Operations & Maintenance): Oruva v3.0

> **Cập nhật ngày:** 20/12/2026 (Oruva v3.0 — Phase 1 & Phase 2 Production)  
> **Môi trường Production:** VPS ZCloudViet (`180.93.102.228`) · Tên miền: `https://oruva.lethanhkha.id.vn`

---

## 1. Kiến Trúc Triển Khai Trên VPS

Oruva chạy dưới dạng **Single-container Monolith** trên mạng Docker `web_net`, dùng chung hạ tầng PostgreSQL 16 và Caddy 2 sẵn có trên VPS:

| Thành phần | Tên / Đường dẫn trên VPS | Vai trò |
| :--- | :--- | :--- |
| **App Container** | `app-oruva-web` (cổng nội bộ `:3100`, `mem_limit: 192m`) | Hono API (`/api/v1/*`) + Static React SPA (`client/dist`) + Auto Migration + Push Reminder Scheduler (60s) |
| **Mã nguồn & Env** | `/opt/apps/oruva-web/` & `/opt/apps/oruva-web/.env` (`chmod 600`) | Chứa mã nguồn đóng gói sạch và biến môi trường production |
| **Compose** | `/opt/apps/docker-compose.yml` (service `oruva-web`) | Quản lý vòng đời container `app-oruva-web` |
| **Database** | `infra-postgres` → DB `oruva_db`, role `oruva_user` | 9 bảng: `users`, `sessions`, `auth_tokens`, `oauth_accounts`, `habits`, `habit_logs`, `habit_streak_freezes`, `push_subscriptions`, `ai_coach_reports` |
| **Reverse Proxy** | `infra-caddy` (`/opt/infra/Caddyfile`) | Định tuyến HTTPS `oruva.lethanhkha.id.vn` → `app-oruva-web:3100` + Auto-SSL |
| **Backup** | `/opt/scripts/backup.sh` → `/opt/backups/oruva_db_*.sql.gz` | Sao lưu tự động `oruva_db` (giữ 7 ngày trên VPS, sync về Windows) |

---

## 2. Cấu Hình DNS (Cloudflare)

| Type | Name | Content / IPv4 | Proxy status |
| :---: | :--- | :--- | :--- |
| `A` | `oruva` | `180.93.102.228` | **DNS only** (mây xám, để Caddy tự cấp SSL Let's Encrypt) |

Kiểm tra nhanh từ Windows:
```powershell
nslookup oruva.lethanhkha.id.vn 1.1.1.1
curl.exe -I https://oruva.lethanhkha.id.vn/api/v1/health
```

---

## 3. Biến Môi Trường Production (`/opt/apps/oruva-web/.env`)

File `.env` thật đặt tại `/opt/apps/oruva-web/.env` với quyền `chmod 600` (không bao giờ commit lên Git):

| Biến | Giá trị mẫu / Quy ước | Bắt buộc | Ghi chú |
| :--- | :--- | :---: | :--- |
| `NODE_ENV` | `production` | Có | Bật `Secure` cookie và tối ưu runtime |
| `PORT` | `3100` | Có | Cổng lắng nghe nội bộ khớp với Caddyfile & Healthcheck |
| `DATABASE_URL` | `postgresql://oruva_user:<STRONG_PASSWORD>@infra-postgres:5432/oruva_db` | Có | Kết nối qua mạng Docker `web_net` |
| `SESSION_COOKIE_NAME` | `oruva_session` | Có | Tên cookie phiên đăng nhập |
| `SESSION_TTL_DAYS` | `30` | Có | Thời hạn phiên (ngày) |
| `VAPID_PUBLIC_KEY` | Sinh bằng `npx web-push generate-vapid-keys` | Tùy chọn | Bắt buộc nếu bật tính năng Web Push Notification |
| `VAPID_PRIVATE_KEY` | Sinh bằng `npx web-push generate-vapid-keys` | Tùy chọn | Khóa bí mật VAPID cho Push Scheduler |
| `VAPID_SUBJECT` | `mailto:admin@oruva.app` | Tùy chọn | Định danh liên hệ cho Push Service |
| `GEMINI_API_KEY` | API key từ Google AI Studio | Tùy chọn | Nếu để trống, Oruva AI Coach tự dùng Fallback thống kê thông minh |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Tùy chọn | Model mặc định của Oruva AI Habit Coach |
| `APP_URL` | `https://oruva.lethanhkha.id.vn` | Có (v3.0) | URL gốc dùng cho link xác thực email, đặt lại mật khẩu và OAuth callback |
| `RESEND_API_KEY` | API key từ Resend (`re_...`) | Tùy chọn | Gửi email Quên mật khẩu & Xác thực email (nếu trống sẽ log link ở dev) |
| `EMAIL_FROM` | `Oruva <noreply@oruva.lethanhkha.id.vn>` | Tùy chọn | Địa chỉ người gửi đã xác minh domain trên Resend |
| `GOOGLE_CLIENT_ID` | OAuth Client ID từ Google Cloud Console | Tùy chọn | Bật nút Đăng nhập bằng Google |
| `GOOGLE_CLIENT_SECRET` | OAuth Client Secret | Tùy chọn | Bắt buộc nếu bật `GOOGLE_CLIENT_ID` |

---

## 4. Quy Trình Deploy & CI/CD

### 4.1. Tự động CI/CD qua GitHub Actions (`.github/workflows/ci-cd.yml`)
Mỗi khi `push` hoặc tạo `pull_request` vào nhánh `main`:
1. **Job `ci`:** Chạy `npm ci`, `npm run build -w @oruva/shared`, `npm run typecheck`, `npm run lint`, `npm test` và `npm run build`.
2. **Job `deploy` (chỉ khi push lên `main`):** Đóng gói mã nguồn sạch, tự động `pg_dump` backup `oruva_db`, giữ nguyên `/opt/apps/oruva-web/.env`, build lại container `oruva-web` trên VPS và kiểm tra `https://oruva.lethanhkha.id.vn/api/v1/health` trả về `200`.

**GitHub Secrets cần cấu hình** (`Settings → Secrets and variables → Actions`):
- `VPS_HOST`: `180.93.102.228`
- `VPS_USER`: `root`
- `VPS_SSH_KEY`: Nội dung private key SSH có quyền truy cập VPS (nên tạo key riêng cho CI/CD và thêm public key vào `/root/.ssh/authorized_keys` trên VPS).
- `VPS_PORT` (tùy chọn): mặc định `22`.

### 4.2. Deploy thủ công 1-Click từ Windows (Dự phòng)

Sau khi kiểm thử sạch (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build`):

```powershell
# 1. Backup DB trước khi deploy nếu có migration mới
ssh -n -o BatchMode=yes root@180.93.102.228 "docker exec infra-postgres pg_dump -U postgres --no-owner --no-privileges oruva_db | gzip > /opt/backups/oruva_db_pre_migrate_$(date +%Y%m%d_%H%M).sql.gz"

# 2. Deploy 1-click lên VPS (tự giữ nguyên /opt/apps/oruva-web/.env)
powershell -ExecutionPolicy Bypass -File T:\VPS_Backups\deploy_to_vps.ps1 -Service oruva-web
```

> **Lưu ý cho VPS 1 GB RAM:** Luôn deploy **từng service một**, không chạy `docker compose build` song song nhiều dịch vụ cùng lúc.

---

## 5. Quy Trình Migration Database An Toàn

Container `app-oruva-web` tự động chạy `node server/dist/db/migrate.js` trước khi khởi động server (`CMD` trong `Dockerfile`).

Lịch sử migration hiện tại trong `server/drizzle/`:
- `0000`–`0003`: Core tables (`users`, `sessions`, `habits`, `habit_logs`, `note`, `time_of_day`).
- `0004_curious_abomination.sql`: Bảng `habit_streak_freezes` (Đợt 6 — Streak Freeze).
- `0005_typical_killraven.sql`: Cột `habits.reminder_time` & bảng `push_subscriptions` (Đợt 8 — Web Push).
- `0006_smooth_shadowcat.sql`: Bảng `ai_coach_reports` (Đợt 9 — AI Coach cache theo ngày).
- `0007_lyrical_rawhide_kid.sql`: Cột `habits.last_reminded_date` chống gửi trùng Web Push qua restart (v3.0 Phase 1).
- `0008_flawless_stingray.sql`: Bảng `auth_tokens`, `oauth_accounts`, `users.email_verified_at` và `users.password_hash` nullable (v3.0 Phase 2).

---

## 6. Sao Lưu & Phục Hồi Dữ Liệu (Backup & Restore)

### 6.1. Sao lưu thủ công
```powershell
ssh -n -o BatchMode=yes root@180.93.102.228 "/opt/scripts/backup.sh && ls -lh /opt/backups/oruva_db_*.sql.gz | tail -n 3"
```

### 6.2. Phục hồi (Restore) từ file `.sql.gz`
```bash
# Trên VPS (nên dừng app-oruva-web trước khi restore)
cd /opt/apps && docker compose stop oruva-web
gunzip -c /opt/backups/oruva_db_YYYYMMDD_HHMM.sql.gz | docker exec -i infra-postgres psql -U postgres -d oruva_db
docker compose start oruva-web
```

---

## 7. Giám Sát Hệ Thống

```powershell
# Kiểm tra trạng thái container & healthcheck
ssh -n -o BatchMode=yes root@180.93.102.228 "docker ps --filter name=app-oruva-web --format 'table {{.Names}}\t{{.Status}}'"

# Kiểm tra RAM thực tế của Oruva và toàn VPS
ssh -n -o BatchMode=yes root@180.93.102.228 "docker stats --no-stream --format 'table {{.Name}}\t{{.MemUsage}}\t{{.MemPerc}}' app-oruva-web; free -m | head -2; df -h / | tail -1"

# Xem log ứng dụng & migration
ssh -n -o BatchMode=yes root@180.93.102.228 "docker logs --tail 50 app-oruva-web"
```

---

## 8. Cẩm Nang Xử Lý Sự Cố (Troubleshooting)

| Triệu chứng | Nguyên nhân thường gặp | Cách xử lý |
| :--- | :--- | :--- |
| **`502 Bad Gateway` từ Caddy** | `app-oruva-web` đang khởi động lại hoặc crash khi migrate | Chạy `docker logs --tail 50 app-oruva-web` xem chi tiết lỗi |
| **Web Push báo chưa cấu hình ở `/settings`** | Thiếu `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` trong `/opt/apps/oruva-web/.env` | Chạy `npx web-push generate-vapid-keys`, thêm vào `.env` trên VPS rồi `docker compose up -d oruva-web` |
| **Oruva AI Coach hiển thị "Phân tích thông minh" thay vì "Gemini AI"** | Chưa gắn `GEMINI_API_KEY` trong `.env` hoặc Gemini vượt quota tạm thời | Hệ thống tự fallback không lỗi; thêm/kiểm tra `GEMINI_API_KEY` trong `.env` và restart container |
| **Không đăng nhập được (cookie bị từ chối)** | Truy cập qua HTTP thường khi `NODE_ENV=production` (`Secure` cookie bật) | Luôn truy cập qua `https://oruva.lethanhkha.id.vn` |
| **Container bị `OOMKilled` khi build** | Chạy build song song nhiều service trên VPS 1 GB RAM | Chạy `docker builder prune -f` và build lại riêng `oruva-web` |
