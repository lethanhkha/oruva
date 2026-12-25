# Tài Liệu Vận Hành & Bảo Trì (Operations & Maintenance): Oruva v3.0

> **Cập nhật ngày:** 25/12/2026 (Oruva v3.0 — Hoàn tất 4/4 Phase & Zero-Downtime CI/CD)  
> **Môi trường Production:** Single VPS Linux (`<VPS_HOST>`) · Tên miền: `https://oruva.lethanhkha.id.vn`  
> **Lưu ý bảo mật:** Tài liệu công khai không lưu IP thật, mật khẩu, API key, SSH key hay đường dẫn bí mật nội bộ.

---

## 1. Kiến Trúc Triển Khai Trên VPS

Oruva chạy dưới dạng **Single-container Monolith** trên mạng Docker `web_net`, dùng chung hạ tầng PostgreSQL 16 và Caddy 2 trên VPS:

| Thành phần | Tên / Đường dẫn trên VPS | Vai trò |
| :--- | :--- | :--- |
| **App Service** | Compose service `oruva-web` (`ghcr.io/lethanhkha/oruva:latest`, cổng `:3100`, `mem_limit: 192m`) | Hono API (`/api/v1/*`) + Static React SPA (`client/dist`) + Auto Migration + Push Scheduler (60s). Bỏ `container_name` để hỗ trợ `docker rollout`. |
| **Env** | `/opt/apps/oruva-web/.env` (`chmod 600`) | Biến môi trường production (không bao giờ commit lên Git) |
| **Compose** | `/opt/apps/docker-compose.yml` | Quản lý vòng đời service `oruva-web` bằng `image:` pull từ GHCR |
| **Database** | `infra-postgres` → DB `oruva_db` | 9 bảng: `users`, `sessions`, `auth_tokens`, `oauth_accounts`, `habits`, `habit_logs`, `habit_streak_freezes`, `push_subscriptions`, `ai_coach_reports` |
| **Reverse Proxy** | `infra-caddy` (`/opt/infra/Caddyfile`) | Định tuyến HTTPS `oruva.lethanhkha.id.vn` → `reverse_proxy oruva-web:3100` (Docker DNS load-balancing) |
| **Backup** | `/opt/backups/oruva_db_*.sql.gz` | Sao lưu tự động `oruva_db` trước mỗi lần deploy (giữ 5 bản pre-deploy gần nhất) + cron backup hằng ngày |

---

## 2. Cấu Hình DNS (Cloudflare)

| Type | Name | Content / IPv4 | Proxy status |
| :---: | :--- | :--- | :--- |
| `A` | `oruva` | `<VPS_IP>` | **DNS only** (để Caddy tự cấp và gia hạn SSL Let's Encrypt) |

Kiểm tra nhanh:
```powershell
nslookup oruva.lethanhkha.id.vn 1.1.1.1
curl.exe -I https://oruva.lethanhkha.id.vn/api/v1/health
```

---

## 3. Biến Môi Trường Production (`/opt/apps/oruva-web/.env`)

| Biến | Giá trị mẫu / Quy ước | Bắt buộc | Ghi chú |
| :--- | :--- | :---: | :--- |
| `NODE_ENV` | `production` | Có | Bật `Secure` cookie và tối ưu runtime |
| `PORT` | `3100` | Có | Cổng lắng nghe nội bộ khớp với Caddyfile & Healthcheck |
| `DATABASE_URL` | `postgresql://<DB_USER>:<STRONG_PASSWORD>@infra-postgres:5432/oruva_db` | Có | Kết nối qua mạng Docker `web_net` |
| `SESSION_COOKIE_NAME` | `oruva_session` | Có | Tên cookie phiên đăng nhập |
| `SESSION_TTL_DAYS` | `30` | Có | Thời hạn phiên (ngày) |
| `APP_URL` | `https://oruva.lethanhkha.id.vn` | Có | URL gốc dùng cho link xác thực email, đặt lại mật khẩu và OAuth callback |
| `RESEND_API_KEY` | API key từ Resend | Tùy chọn | Gửi email Quên mật khẩu & Xác thực email |
| `EMAIL_FROM` | `Oruva <noreply@<verified-domain>>` | Tùy chọn | Địa chỉ người gửi đã xác minh domain trên Resend |
| `GOOGLE_CLIENT_ID` | OAuth Client ID từ Google Cloud Console | Tùy chọn | Bật nút Đăng nhập bằng Google |
| `GOOGLE_CLIENT_SECRET` | OAuth Client Secret | Tùy chọn | Bắt buộc nếu bật `GOOGLE_CLIENT_ID` |
| `VAPID_PUBLIC_KEY` | Sinh bằng `npx web-push generate-vapid-keys` | Tùy chọn | Bắt buộc nếu bật tính năng Web Push Notification |
| `VAPID_PRIVATE_KEY` | Sinh bằng `npx web-push generate-vapid-keys` | Tùy chọn | Khóa bí mật VAPID cho Push Scheduler |
| `VAPID_SUBJECT` | `mailto:<admin-email>` | Tùy chọn | Định danh liên hệ cho Push Service |
| `AI_BASE_URL` | `https://api.cerebras.ai/v1` | Tùy chọn | Base URL OpenAI-compatible cho Oruva AI Coach |
| `AI_API_KEY` | API key của nhà cung cấp AI | Tùy chọn | Nếu trống, Oruva AI Coach tự dùng Fallback thống kê thông minh |
| `AI_MODEL` | `qwen-3.8-27b` | Tùy chọn | Model chính cho AI Habit Coach |
| `AI_FALLBACK_BASE_URL` | `https://api.cerebras.ai/v1` | Tùy chọn | Base URL dự phòng khi gặp 429/5xx |
| `AI_FALLBACK_API_KEY` | API key dự phòng | Tùy chọn | Khóa API cho provider dự phòng |
| `AI_FALLBACK_MODEL` | `gpt-oss-120b` | Tùy chọn | Model dự phòng tự động |
| `LOG_LEVEL` | `info` | Tùy chọn | Ngưỡng log JSON (`info` \| `warn` \| `error`) |
| `ERROR_WEBHOOK_URL` | Discord / Slack webhook URL | Tùy chọn | Bắn cảnh báo async khi phát sinh lỗi 5xx |

---

## 4. Quy Trình Deploy & Zero-Downtime CI/CD

Quy trình được tự động hóa hoàn toàn trong `.github/workflows/ci-cd.yml`:

1. **Job `ci` (`Typecheck, Lint, Test & Build`):** Chạy `npm ci`, build `@oruva/shared`, `typecheck`, `lint`, `format:check`, `test` (Vitest) và `build`.
2. **Job `e2e` (`Playwright E2E Smoke Suite`):** Chỉ chạy khi kích hoạt thủ công qua `workflow_dispatch` với input `run_e2e: true`.
3. **Job `build-and-push` (chỉ khi push lên `main`):** Build Docker image bằng Buildx + GHA cache và push lên `ghcr.io/lethanhkha/oruva:latest` & `:${{ github.sha }}`.
4. **Job `deploy` (`Zero-Downtime Deploy to VPS`):**
   - Backup `oruva_db` bằng `pg_dump` trước deploy (giữ 5 bản gần nhất).
   - Lưu `PREV_IMAGE_ID` để rollback tự động nếu rollout thất bại.
   - Chạy `docker compose pull oruva-web` và `docker rollout oruva-web` (khởi động container mới → đợi `healthy` → tắt container cũ).
   - Chạy post-deploy smoke test kiểm tra HTTP `200` cho `/api/v1/health`, `/`, `/manifest.webmanifest` và `/sw.js` (xác nhận chứa `oruva-shell-v3`).

**GitHub Secrets cần cấu hình** (`Settings → Secrets and variables → Actions`):
- `VPS_HOST`: Địa chỉ IP hoặc domain của VPS
- `VPS_USER`: Tài khoản SSH có quyền chạy Docker
- `VPS_SSH_KEY`: Private key SSH riêng cho CI/CD (khớp public key trong `authorized_keys` trên VPS)
- `VPS_PORT` (tùy chọn): mặc định `22`

> **Lưu ý khi chỉnh sửa `/opt/infra/Caddyfile`:** Nếu dùng công cụ thay inode file (như `sed -i`) trên single-file bind mount, cần `cd /opt/infra && docker compose up -d --force-recreate caddy` để container Caddy nhận đúng file mới.

---

## 5. Quy Trình Migration Database An Toàn

Container `oruva-web` tự động chạy `node server/dist/db/migrate.js` trước khi khởi động server (`CMD` trong `Dockerfile`). Khi áp dụng zero-downtime rollout, luôn tuân thủ nguyên tắc **Expand & Contract** (chỉ thêm cột `NULL`/`DEFAULT` trước, xóa cột cũ ở đợt deploy sau).

Lịch sử migration hiện tại trong `server/drizzle/`:
- `0000`–`0003`: Core tables (`users`, `sessions`, `habits`, `habit_logs`, `note`, `time_of_day`).
- `0004_curious_abomination.sql`: Bảng `habit_streak_freezes` (Streak Freeze).
- `0005_typical_killraven.sql`: Cột `habits.reminder_time` & bảng `push_subscriptions` (Web Push).
- `0006_smooth_shadowcat.sql`: Bảng `ai_coach_reports` (AI Coach cache theo ngày).
- `0007_lyrical_rawhide_kid.sql`: Cột `habits.last_reminded_date` chống gửi trùng Web Push qua restart (v3.0 Phase 1).
- `0008_flawless_stingray.sql`: Bảng `auth_tokens`, `oauth_accounts`, `users.email_verified_at` và `users.password_hash` nullable (v3.0 Phase 2).
- `0009_clammy_silver_surfer.sql`: Các cột `frequency_type`, `weekly_target`, `goal_direction`, `category` trên bảng `habits` (v3.0 Phase 3).

---

## 6. Sao Lưu & Phục Hồi Dữ Liệu (Backup & Restore)

### 6.1. Phục hồi (Restore) từ file `.sql.gz`
```bash
# Trên VPS (nên dừng service oruva-web trước khi restore)
cd /opt/apps && docker compose stop oruva-web
gunzip -c /opt/backups/oruva_db_YYYYMMDD_HHMM.sql.gz | docker exec -i infra-postgres psql -U postgres -d oruva_db
docker compose start oruva-web
```

---

## 7. Giám Sát Hệ Thống

```bash
# Kiểm tra trạng thái container & healthcheck
docker ps --filter name=oruva-web --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}'

# Kiểm tra RAM thực tế của Oruva và toàn VPS
docker stats --no-stream --format 'table {{.Name}}\t{{.MemUsage}}\t{{.MemPerc}}' $(docker ps -q --filter name=oruva-web)
free -m | head -2
df -h / | tail -1

# Xem log JSON có X-Request-Id của ứng dụng
docker logs --tail 50 $(docker ps -q --filter name=oruva-web)
```

---

## 8. Cẩm Nang Xử Lý Sự Cố (Troubleshooting)

| Triệu chứng | Nguyên nhân thường gặp | Cách xử lý |
| :--- | :--- | :--- |
| **`502 Bad Gateway` từ Caddy** | Caddy còn trỏ tên container cũ (`app-oruva-web`) hoặc container mới đang crash khi migrate | Kiểm tra `docker logs infra-caddy --tail 20` và `docker logs <oruva-container> --tail 50` |
| **Web Push báo chưa cấu hình ở `/settings`** | Thiếu `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` trong `.env` | Sinh bằng `npx web-push generate-vapid-keys`, thêm vào `.env` rồi `docker rollout oruva-web` |
| **Oruva AI Coach hiển thị "Phân tích thông minh" thay vì "Oruva AI"** | Chưa gắn `AI_API_KEY` trong `.env` hoặc provider chính/dự phòng vượt quota tạm thời | Hệ thống tự fallback không lỗi; kiểm tra `AI_API_KEY` và `AI_FALLBACK_API_KEY` |
| **Không đăng nhập được (cookie bị từ chối)** | Truy cập qua HTTP thường khi `NODE_ENV=production` (`Secure` cookie bật) | Luôn truy cập qua `https://oruva.lethanhkha.id.vn` |
| **Cần truy vết 1 lỗi 500 từ người dùng** | Phát sinh lỗi bất ngờ | Lấy `requestId` từ payload lỗi / header `X-Request-Id` rồi lọc trong `docker logs` |
