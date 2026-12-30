# AGENTS.md — Mỏ neo dự án `congviec.easupso.com`

**Hệ thống:** Quản lý công việc & đánh giá KPI — Cơ quan Ủy ban MTTQ Việt Nam xã Ea Súp (Mã cơ quan: `A15.131.04`).
**Tên miền sản xuất:** `congviec.easupso.com`
**Bộ quy tắc chi tiết:** [.agents/rules/congviec-easup.md](.agents/rules/congviec-easup.md)

---

## Ràng buộc bất biến (Invariant Constraints)

1. **Tech Stack & Múi giờ:**
   - Next.js 15 (App Router, TypeScript, Tailwind CSS, `standalone`), PostgreSQL 16 + Prisma ORM + RLS, Redis 7, NextAuth v5 + Keycloak 26 OIDC (`https://sso.easupso.com/realms/easup`).
   - Bắt buộc chuẩn hóa mọi xử lý thời gian theo múi giờ **`Asia/Ho_Chi_Minh` (UTC+7)**.

2. **Phân quyền 4 cấp Zero-Trust:**
   - `EXECUTIVE` (Thủ trưởng), `DEPUTY` (Phó Thủ trưởng), `STAFF` (Cán bộ), `GUEST` (Khách — Read-only 100%).
   - Kiểm tra quyền bắt buộc tại **Server Action / API Route** và **DB query (Prisma + RLS)** để chống IDOR.

3. **Bộ luật Thời gian cứng (Server-side enforcement):**
   - Chỉ cho phép đăng ký và giao việc với `scheduledDate >= today` (UTC+7).
   - Khi `now() > dueAt`: khóa cứng (`403 Forbidden`) sửa/xóa thông tin gốc nhiệm vụ.
   - Cập nhật kết quả & minh chứng hợp lệ trong ngày thực hiện (`T`) đến `23:59:59` ngày liền kề (`T+1`, cấu hình `CALENDAR_DAY` hoặc `WORKING_DAY`); quá `resultLockAt` khóa cứng (`403 Forbidden`).
   - Quá hạn hiển thị rõ `Quá hạn XXg YYp` / `Quá hạn N ngày`; phân định rõ `Hoàn thành (Quá hạn +...)` và `Không hoàn thành (Quá hạn +...)`; Cron `00:01` UTC+7 tự chốt cứng `INCOMPLETE_OVERDUE`.

4. **Chuẩn báo cáo & Giao diện:**
   - Xuất `.docx` chuẩn Nghị định 30/2020/NĐ-CP: đen trắng, Times New Roman 13pt, chỉ dùng `-` và `+`, tuyệt đối không dùng bullet tròn, `"XÃ EA SÚP"` xuống dòng riêng.
   - Xuất `.xlsx` liên thông KPI `05-HD/TU` & NĐ `335/2025/NĐ-CP`.
   - Giao diện chuẩn Hallmark (anti-AI-slop, 01 màu Accent đỏ cờ `#B91C1C`, PWA Mobile-first, đầy đủ 8 trạng thái component).

5. **Hạ tầng VPS:**
   - `docker-compose.yml` khóa cổng `127.0.0.1:3014:3000` (cấm viết `ports: - "3000"`).
   - Không mở cổng `5432` ra ngoài.
   - Nginx tuyệt đối không dùng `default_server`.
   - Không commit `.env`.
   - **Cấu hình Trợ lý AI công vụ (Server-side only):** Sử dụng `AI_PROVIDER`, `AI_MODEL`, `AI_CHAT_ENABLED` (cùng `AI_API_KEY`, `AI_BASE_URL`, `AI_RATE_LIMIT_PER_MIN`); tuyệt đối không dùng tiền tố `NEXT_PUBLIC_` cho cấu hình/khóa AI và không commit `AI_API_KEY` lên Git.

---

## Trạng thái hoàn tất & Nghiệm thu (2026-12-29)

- **Trạng thái:** Đã hoàn thiện 100% WebApp `congviec.easupso.com` theo 04 luồng chuyên trách (`@db-auth`, `@backend-engine`, `@frontend-ui`, `@qa-verifier`).
- **Hạ tầng & CSDL:** `prisma/schema.prisma`, `prisma/rls.sql`, `prisma/seed.ts` (10 cán bộ thật Cơ quan UBMTTQ Việt Nam xã Ea Súp: `lehanhkt01@gmail.com` `EXECUTIVE`, 4 `DEPUTY`, 5 `STAFF` + 01 `GUEST` `khach.danguy@easupso.com`; cùng 38 đầu việc chuẩn KPI/VTVL `CV-01`–`CV-38`: 06 EASY, 18 NORMAL, 14 HARD, tổng 189,0 giờ chuẩn), `src/lib/auth.ts` (NextAuth v5 + Keycloak 26 OIDC + local fallback), `src/lib/rbac.ts`, `Dockerfile` (`TZ=Asia/Ho_Chi_Minh`), `docker-compose.yml` (`127.0.0.1:3014:3000`), `.env.example`, `DEPLOY.md`.
- **Backend & Thời gian cứng:** `src/lib/time-guard.ts` (`Asia/Ho_Chi_Minh`, `dueAt` 403, `resultLockAt` `T+1` `CALENDAR_DAY`/`WORKING_DAY` 403), `src/jobs/auto-lock-cron.ts` (`*/15` & `00:01` chốt `INCOMPLETE_OVERDUE`), `src/lib/kpi-engine.ts` (`335/2025/NĐ-CP` & `05-HD/TU`), `src/lib/report-docx.ts` (NĐ `30/2020/NĐ-CP`), `src/lib/report-xlsx.ts`, `src/app/api/**` (bao gồm CRUD `/api/users` & `/api/users/[id]` chỉ `EXECUTIVE`, soft/hard-delete, chống tự khóa `EXECUTIVE` duy nhất, lọc `GUEST` & tài khoản khóa khỏi `/api/dashboard`).
- **Giao diện Hallmark PWA:** `src/app/(dashboard)/**`, `src/components/**`, `public/manifest.json` (nền `#FAF9F6`, accent `#B91C1C`, 2 chế độ Toàn cơ quan / Cá nhân, trang `/staff` quản trị & phân quyền cán bộ cho `EXECUTIVE`, tối ưu Mobile-First `360px–430px` với Bottom Navigation Bar, Card View, 2x2 KPI grid, tab Tiến độ/Nhiệt tải, 8 trạng thái component, `GUEST` read-only 100%).
- **Kiểm định (`tests/**`):** Vitest (`npm test` — 6 files, 36/36 tests, bao gồm `tests/staff-management-rbac.test.ts`), TypeScript (`npm run typecheck`), ESLint (`npm run lint`), và Next.js standalone build (`npm run build`) đều đạt `exit code 0`. (Lưu ý: máy trạm Windows hiện chưa cài `docker` CLI nên cấu hình `docker-compose.yml` được kiểm tra bằng bộ test YAML/bảo mật tự động trong `tests/infra-security.test.ts`).
