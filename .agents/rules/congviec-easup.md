---
trigger: always_on
description: Quy tắc bất biến cho dự án congviec.easupso.com (Cơ quan Ủy ban MTTQ Việt Nam xã Ea Súp, mã A15.131.04)
---

# Quy tắc dự án `congviec.easupso.com`

**Đơn vị sử dụng:** Cơ quan Ủy ban MTTQ Việt Nam xã Ea Súp (Mã cơ quan: `A15.131.04`).
Mọi thay đổi mã nguồn, cơ sở dữ liệu, giao diện và hạ tầng triển khai bắt buộc tuân thủ 05 nhóm ràng buộc bất biến dưới đây.

---

## 1. Tech Stack & Múi giờ

- **Frontend / Fullstack:** Next.js 15 (App Router, TypeScript strict, Tailwind CSS, `output: "standalone"`).
- **Database & Cache:** PostgreSQL 16 + Prisma ORM + PostgreSQL Row-Level Security (RLS), Redis 7.
- **Xác thực & Định danh:** NextAuth v5 kết nối Keycloak 26 OIDC tại `https://sso.easupso.com/realms/easup`.
- **Múi giờ bắt buộc (`Asia/Ho_Chi_Minh`, UTC+7):**
  - Mọi phép tính ngày/giờ, mốc `today`, `dueAt`, `resultLockAt`, cron job, hiển thị UI và xuất báo cáo đều phải chuẩn hóa theo `Asia/Ho_Chi_Minh` (UTC+7).
  - Không dùng `new Date()` thô theo giờ hệ thống/UTC để so sánh ranh giới ngày nghiệp vụ nếu chưa quy đổi về UTC+7.

---

## 2. Phân quyền 4 cấp Zero-Trust & Chống IDOR

Hệ thống chỉ có 04 vai trò chuẩn:
1. `EXECUTIVE` — Thủ trưởng cơ quan
2. `DEPUTY` — Phó Thủ trưởng
3. `STAFF` — Cán bộ / Chuyên viên
4. `GUEST` — Khách (**Read-only 100%**, cấm mọi thao tác tạo/sửa/xóa/tải lên/xuất dữ liệu nhạy cảm nếu không được phép).

**Nguyên tắc Zero-Trust:**
- Không bao giờ tin tưởng kiểm tra quyền chỉ ở Client/UI.
- Mọi **Server Action** và **API Route** bắt buộc xác thực session từ server, kiểm tra vai trò (RBAC) và phạm vi sở hữu/giao việc.
- Mọi truy vấn DB (Prisma + RLS) bắt buộc gắn ràng buộc theo `userId` / `role` / phạm vi dữ liệu hợp lệ để **chống IDOR** tuyệt đối.

---

## 3. Bộ luật Thời gian cứng (Server-side Enforcement)

Mọi quy tắc thời gian phải được cưỡng chế ở **Server-side** (API Route / Server Action / DB), không chỉ vô hiệu hóa nút trên UI:

1. **Đăng ký & Giao việc:** Chỉ cho phép tạo/đăng ký và giao việc cho ngày hiện tại và các ngày trong tương lai (`scheduledDate >= today` theo UTC+7). Từ chối mọi yêu cầu tạo lùi ngày quá khứ.
2. **Khóa thông tin gốc nhiệm vụ (`dueAt`):** Khi `now() > dueAt`, khóa cứng và trả về `403 Forbidden` đối với mọi yêu cầu sửa hoặc xóa thông tin gốc của nhiệm vụ (tiêu đề, mô tả, hạn xử lý, người thực hiện gốc, v.v.).
3. **Cửa sổ cập nhật kết quả & minh chứng (`resultLockAt`):**
   - Cho phép cập nhật kết quả và minh chứng trong ngày thực hiện (`T`) và kéo dài tối đa đến `23:59:59` của ngày liền kề (`T+1`).
   - Cơ chế tính `T+1` phải hỗ trợ cấu hình theo `CALENDAR_DAY` (ngày dương lịch) hoặc `WORKING_DAY` (ngày làm việc).
   - Khi `now() > resultLockAt`, khóa cứng và trả về `403 Forbidden` đối với mọi sửa đổi kết quả hoặc minh chứng.
4. **Hiển thị & Chốt trạng thái quá hạn:**
   - Nhiệm vụ quá hạn phải hiển thị rõ thời gian quá hạn theo định dạng `Quá hạn XXg YYp` hoặc `Quá hạn N ngày`.
   - Phân định rạch ròi 02 trạng thái quá hạn:
     - `Hoàn thành (Quá hạn +...)`
     - `Không hoàn thành (Quá hạn +...)`
   - Cron job chạy lúc **`00:01` (UTC+7)** hàng ngày tự động quét và chốt cứng trạng thái `INCOMPLETE_OVERDUE` cho các nhiệm vụ đã quá hạn mà chưa hoàn thành.

---

## 4. Chuẩn báo cáo & Giao diện

### 4.1. Xuất báo cáo `.docx` & `.xlsx`
- **File `.docx` (Chuẩn Nghị định 30/2020/NĐ-CP):**
  - Định dạng **đen trắng** thuần túy.
  - Phông chữ **Times New Roman**, cỡ chữ **13pt** cho nội dung chính.
  - Danh sách gạch đầu dòng chỉ dùng dấu `-` và `+`, **tuyệt đối không dùng bullet tròn (`•`)**.
  - Quốc hiệu / Tên địa danh hành chính **`"XÃ EA SÚP"` phải xuống dòng riêng** đúng quy chuẩn trình bày văn bản hành chính.
- **File `.xlsx`:** Liên thông dữ liệu KPI theo Hướng dẫn `05-HD/TU` và Nghị định `335/2025/NĐ-CP`.

### 4.2. Giao diện (UI/UX)
- Tuân thủ chuẩn **Hallmark** (anti-AI-slop: bố cục gọn, rõ thứ bậc thông tin, không trang trí dư thừa, không hiệu ứng màu mè).
- Chỉ sử dụng **01 màu Accent duy nhất là đỏ cờ `#B91C1C`** trên nền trung tính.
- Thiết kế **PWA Mobile-first**, thao tác thuận tiện trên điện thoại và desktop.
- Mọi component tương tác/hiển thị dữ liệu phải xử lý đầy đủ **8 trạng thái**: `default`, `hover`, `active/pressed`, `focus`, `disabled`, `loading`, `empty`, `error`.

---

## 5. Hạ tầng VPS & Bảo mật triển khai

- **`docker-compose.yml`:**
  - Bắt buộc khóa cổng ứng dụng về localhost: **`127.0.0.1:3014:3000`** (cấm viết `ports: - "3000:3000"` hoặc mở trực tiếp ra `0.0.0.0`).
  - **Không mở cổng `5432`** (PostgreSQL) ra ngoài host/internet.
- **Nginx:** Tuyệt đối **không dùng `default_server`** trong cấu hình virtual host của dự án.
- **Quản lý bí mật:** Tuyệt đối **không commit `.env`** hoặc thông tin bí mật (DB password, OIDC client secret, NextAuth secret) vào Git.
