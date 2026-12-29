# Hướng dẫn triển khai VPS — `congviec.easupso.com`

**Đơn vị:** Cơ quan Ủy ban MTTQ Việt Nam xã Ea Súp (Mã cơ quan: `A15.131.04`)

---

## 1. Yêu cầu bảo mật hạ tầng (Bắt buộc)

- `docker-compose.yml` chỉ mở cổng **`127.0.0.1:3014:3000`** (không mở `0.0.0.0:3000`).
- PostgreSQL 16 (`postgres:16-alpine`) và Redis 7 (`redis:7-alpine`) **tuyệt đối không mở cổng `5432` hay `6379` ra ngoài host**, chỉ giao tiếp qua mạng nội bộ `internal_net`.
- Nginx virtual host **tuyệt đối không dùng `default_server`**.
- Không commit file `.env` lên Git.

---

## 2. Chuẩn bị biến môi trường

```bash
cp .env.example .env
# Sinh AUTH_SECRET:
openssl rand -base64 32
```

Cập nhật đầy đủ `POSTGRES_PASSWORD`, `DATABASE_URL`, `AUTH_SECRET`, `AUTH_KEYCLOAK_ID`, `AUTH_KEYCLOAK_SECRET` trong `.env`.

---

## 3. Khởi chạy Docker Compose & Nạp CSDL

```bash
# Build và chạy container ở chế độ nền
docker compose up -d --build

# Đồng bộ schema Prisma lên PostgreSQL 16
docker compose exec app npx prisma db push

# Áp dụng PostgreSQL Row-Level Security (RLS) chống IDOR
docker compose exec -T postgres psql -U congviec -d congviec_easup < prisma/rls.sql

# Nạp dữ liệu mẫu (10 tài khoản + 15 đầu việc chuẩn VTVL A15.131.04)
docker compose exec app npx tsx prisma/seed.ts
```

Kiểm tra cổng lắng nghe chỉ ở loopback:
```bash
ss -tlnp | grep 3014
# Phải hiển thị 127.0.0.1:3014
```

---

## 4. Cấu hình Nginx Reverse Proxy

Tạo `/etc/nginx/sites-available/congviec.easupso.com.conf` (**KHÔNG dùng `default_server`**):

```nginx
server {
    listen 80;
    server_name congviec.easupso.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name congviec.easupso.com;

    ssl_certificate     /etc/letsencrypt/live/congviec.easupso.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/congviec.easupso.com/privkey.pem;

    client_max_body_size 20M;

    location / {
        proxy_pass http://127.0.0.1:3014;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Kích hoạt và kiểm tra Nginx:
```bash
ln -s /etc/nginx/sites-available/congviec.easupso.com.conf /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx
```

---

## 5. Xác minh múi giờ & Cron `00:01` UTC+7

```bash
docker compose exec app date
# Phải hiển thị múi giờ +07 (Asia/Ho_Chi_Minh)
```
