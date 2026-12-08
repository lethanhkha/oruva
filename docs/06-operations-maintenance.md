# Pha 8 — Tài Liệu Vận Hành & Bảo Trì (Operations & Maintenance): Oruva

> **Cập nhật ngày:** 05/12/2026  
> **Môi trường Production:** VPS ZCloudViet (`180.93.102.228`) · Tên miền: `https://oruva.lethanhkha.id.vn`

---

## 1. Kiến Trúc Triển Khai Trên VPS

Oruva chạy dưới dạng **Single-container Monolith** trên mạng Docker `web_net`, dùng chung hạ tầng PostgreSQL 16 và Caddy 2 sẵn có trên VPS:

| Thành phần | Tên / Đường dẫn trên VPS | Vai trò |
| :--- | :--- | :--- |
| **App Container** | `app-oruva-web` (cổng nội bộ `:3100`, `mem_limit: 192m`) | Hono API (`/api/v1/*`) + Static React SPA (`client/dist`) + Auto Migration |
| **Mã nguồn & Env** | `/opt/apps/oruva-web/` & `/opt/apps/oruva-web/.env` (`chmod 600`) | Chứa mã nguồn đóng gói sạch và biến môi trường production |
| **Compose** | `/opt/apps/docker-compose.yml` (service `oruva-web`) | Quản lý vòng đời container `app-oruva-web` |
| **Database** | `infra-postgres` → DB `oruva_db`, role `oruva_user` | Lưu trữ `users`, `sessions`, `habits`, `habit_logs` |
| **Reverse Proxy** | `infra-caddy` (`/opt/infra/Caddyfile`) | Định tuyến HTTPS `oruva.lethanhkha.id.vn` → `app-oruva-web:3100` + Auto-SSL |
| **Backup** | `/opt/scripts/backup.sh` → `/opt/backups/oruva_db_*.sql.gz` | Sao lưu tự động `oruva_db` (giữ 7 ngày trên VPS, sync về Windows) |

---

## 2. Cấu Hình DNS (Cloudflare)

Để Caddy tự động cấp chứng chỉ SSL Let's Encrypt và người dùng truy cập được `https://oruva.lethanhkha.id.vn`, cần đảm bảo có bản ghi sau trên Cloudflare DNS (`lethanhkha.id.vn`):

| Type | Name | Content / IPv4 | Proxy status |
| :---: | :--- | :--- | :--- |
| `A` | `oruva` | `180.93.102.228` | **DNS only** (mây xám, để Caddy tự cấp SSL giống `vendora` và `api-flux`) |

Kiểm tra DNS từ Windows:
```powershell
nslookup oruva.lethanhkha.id.vn 1.1.1.1
curl.exe -I https://oruva.lethanhkha.id.vn/api/v1/health
```

---

## 3. Biến Môi Trường Production (`/opt/apps/oruva-web/.env`)

File `.env` thật đặt tại `/opt/apps/oruva-web/.env` với quyền `chmod 600` (không bao giờ commit lên Git):

| Biến | Giá trị mẫu / Quy ước | Ghi chú |
| :--- | :--- | :--- |
| `NODE_ENV` | `production` | Bật `Secure` cookie và tối ưu runtime |
| `PORT` | `3100` | Cổng lắng nghe nội bộ khớp với Caddyfile & Healthcheck |
| `DATABASE_URL` | `postgresql://oruva_user:<STRONG_PASSWORD>@infra-postgres:5432/oruva_db` | Kết nối qua mạng Docker `web_net` |
| `SESSION_COOKIE_NAME` | `oruva_session` | Tên cookie phiên đăng nhập |
| `SESSION_TTL_DAYS` | `30` | Thời hạn phiên (ngày) |

---

## 4. Quy Trình Deploy & Cập Nhật 1-Click

Sau khi chỉnh sửa mã nguồn trên Windows và kiểm thử xong (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build`):

```powershell
# 1. Commit & push lịch sử lên GitHub (nếu cần)
git status
git push origin main

# 2. Deploy 1-click lên VPS (tự giữ nguyên .env production)
powershell -ExecutionPolicy Bypass -File T:\VPS_Backups\deploy_to_vps.ps1 -Service oruva-web
```

> **Lưu ý cho VPS 1 GB RAM:** Luôn deploy **từng service một**, không chạy `docker compose build` song song nhiều dịch vụ cùng lúc.

---

## 5. Quy Trình Migration Database An Toàn

Container `app-oruva-web` tự động chạy `node server/dist/db/migrate.js` trước khi khởi động server (`CMD` trong `Dockerfile`). Khi có thay đổi schema trong `server/src/db/schema.ts`:

1. Sinh file SQL migration mới ở local: `npm run db:generate` và kiểm tra kỹ file SQL trong `server/drizzle/`.
2. **Bắt buộc** sao lưu `oruva_db` trên VPS trước khi deploy bản mới:
   ```powershell
   ssh -n -o BatchMode=yes root@180.93.102.228 "docker exec infra-postgres pg_dump -U postgres --no-owner --no-privileges oruva_db | gzip > /opt/backups/oruva_db_pre_migrate_$(date +%Y%m%d_%H%M).sql.gz"
   ```
3. Chạy `deploy_to_vps.ps1 -Service oruva-web` và kiểm tra log migration bằng `docker logs --tail 30 app-oruva-web`.

---

## 6. Sao Lưu & Phục Hồi Dữ Liệu (Backup & Restore)

### 6.1. Sao lưu thủ công
Script `/opt/scripts/backup.sh` đã tích hợp `oruva_db`:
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

# Xem log ứng dụng
ssh -n -o BatchMode=yes root@180.93.102.228 "docker logs --tail 50 app-oruva-web"
```

---

## 8. Cẩm Nang Xử Lý Sự Cố (Troubleshooting)

| Triệu chứng | Nguyên nhân thường gặp | Cách xử lý |
| :--- | :--- | :--- |
| **Không truy cập được HTTPS / `ERR_NAME_NOT_RESOLVED`** | Chưa tạo bản ghi DNS A `oruva -> 180.93.102.228` trên Cloudflare | Thêm bản ghi A (DNS-only) trên Cloudflare, đợi 1–5 phút để Caddy cấp SSL |
| **`502 Bad Gateway` từ Caddy** | `app-oruva-web` đang khởi động lại hoặc crash khi migrate | Chạy `docker logs --tail 50 app-oruva-web` xem chi tiết lỗi |
| **Không đăng nhập được trên trình duyệt (cookie bị từ chối)** | Truy cập qua HTTP thường khi `NODE_ENV=production` (`Secure` cookie bật) | Luôn truy cập qua `https://oruva.lethanhkha.id.vn` |
| **Lỗi `429 Too Many Requests` khi đăng nhập/đăng ký** | Vượt ngưỡng rate-limit `10 lần / 15 phút` theo IP | Đợi hết cửa sổ 15 phút hoặc kiểm tra header `X-Forwarded-For` từ Caddy |
| **Container bị `OOMKilled` khi build** | Chạy build song song nhiều service trên VPS 1 GB RAM | Chạy `docker builder prune -f` và build lại riêng `oruva-web` |
