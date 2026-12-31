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
   - **Thư mục dự án trên VPS:** `/var/www/Congviec` — lệnh cập nhật chuẩn: `cd /var/www/Congviec && git pull origin main && docker compose up -d --build`.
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

---

## Trạng thái mở rộng Cơ sở 20 thôn/buôn & Tương tác xã hội (2026-12-30)

- **Tầng Cơ sở (`GRASSROOTS_VILLAGE` — 20 thôn/buôn x 05 khối = 100 tài khoản):**
  - `src/lib/constants/villages.ts`, `src/lib/auth/grassroots-guard.ts`, `prisma/schema.prisma`, `prisma/seed.ts`, `prisma/demo-store.ts`.
  - Cô lập Zero-Leak 2 tầng: `VILLAGE_REP` bị chặn `403` trên toàn bộ API nội bộ cơ quan (`/api/dashboard`, `/api/users`, `/api/reports/docx`, `/api/reports/xlsx`, `/api/tasks`, `/api/tasks/[id]`), không làm sai lệch KPI 10 cán bộ cơ quan, và không áp khóa cứng `T+1` cho báo cáo cơ sở.
  - Phạm vi 2 trục cho `VILLAGE_REP`: xem/tương tác công việc cùng `villageCode` HOẶC cùng `orgCode`; chặn `403` khi khác thôn và khác khối.
  - Phân cấp quản trị tài khoản & duyệt báo cáo cơ sở: `EXECUTIVE` quản đủ 05 khối (`BAN_CTMT`, `HOI_NONG_DAN`, `HOI_PHU_NU`, `DOAN_THANH_NIEN`, `HOI_CCB`); `DEPUTY` chỉ quản đúng `orgCode` đoàn thể mình phụ trách.
- **Tương tác xã hội & Thông báo:**
  - `src/app/api/tasks/[id]/comments/route.ts`, `src/app/api/tasks/[id]/reactions/route.ts`, `src/app/api/users/mentionable/route.ts`, `src/app/api/notifications/**`, `src/components/notifications/NotificationBell.tsx`, `src/components/social/TaskSocialPanel.tsx`, `src/app/(dashboard)/grassroots/page.tsx`.
- **Kiểm định nghiệm thu (2026-12-30):**
  - TypeScript (`node ./node_modules/typescript/bin/tsc --noEmit`): `exit code 0`.
  - ESLint (`node ./node_modules/eslint/bin/eslint.js ... --max-warnings=0`): `exit code 0` (0 errors, 0 warnings).
  - Vitest (`node ./node_modules/vitest/vitest.mjs run`): **9/9 files, 59/59 tests PASS** (bao gồm `tests/grassroots-social-rbac.test.ts` 13/13 tests và `tests/staff-management-rbac.test.ts` 14/14 tests).
  - Next.js standalone build (`NEXT_TELEMETRY_DISABLED=1`): Biên dịch toàn bộ route (`/dashboard`, `/grassroots`, `/login`, `/reports`, `/staff`, `/tasks`, `/tasks/new`, `/api/**`) và xuất `.next/standalone/server.js` + `.next/BUILD_ID` thành công (trên Windows sandbox tiến trình con không tự thoát sau khi in bảng route).

---

## Trạng thái bổ sung Dashboard Công khai 20 thôn, buôn (`/cong-khai` — 2026-12-31)

- **API Công khai Zero-Leak:** `src/lib/grassroots/public-dashboard.ts`, `src/app/api/public/grassroots-dashboard/route.ts` (`GET` không cần đăng nhập, chỉ đọc `taskLayer = GRASSROOTS_VILLAGE` theo UTC+7, lọc sạch 100% PII & dữ liệu cơ quan xã, gắn `Cache-Control: public, s-maxage=30, stale-while-revalidate=60`, chặn method khác trả `405`).
- **Giao diện Công khai Mobile-First (`/cong-khai`):** `src/app/cong-khai/page.tsx`, `src/components/public/GrassrootsPublicDashboard.tsx`, `src/components/public/VillageDetailDrawer.tsx` (06 kỳ `Ngày / Tuần / Tháng / Quý / Năm / Tùy chọn`, 02 chế độ `Theo 20 Thôn, Buôn` & `Theo 05 Tổ chức`, gắn nút dẫn nhanh tại `/login` và `DashboardShell.tsx`).
- **Kiểm định (2026-12-31):**
  - `node ./node_modules/typescript/bin/tsc --noEmit`: `exit code 0`.
  - `node ./node_modules/eslint/bin/eslint.js ... --max-warnings=0`: `exit code 0`.
  - `node ./node_modules/vitest/vitest.mjs run tests/public-grassroots-dashboard.test.ts --pool=forks --no-file-parallelism`: **1/1 file, 4/4 tests PASS**.

---

## Trạng thái bổ sung Thông báo đẩy Web Push (PWA + Service Worker + VAPID — 2026-12-31)

- **Gói, Schema & PWA Service Worker:** Cài `web-push` & `@types/web-push`; thêm `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` (server-only), `VAPID_SUBJECT` vào `.env.example`; tạo `scripts/generate-vapid-keys.mjs`; thêm model `PushSubscription` (`@@index([userId, isActive])`) vào `prisma/schema.prisma` & `prisma/demo-store.ts` (`prisma generate` exit code `0`); tạo `src/app/manifest.ts` (`/manifest.webmanifest`), bổ sung Apple Web App meta trong `src/app/layout.tsx`, và `public/sw.js` xử lý `push` (icon, rung, gom `tag`) + `notificationclick` (mở/focus đúng `data.url`).
- **Backend Push Dispatcher, API & Hook tự động:** `src/lib/push/web-push.ts` (lazy VAPID config, không crash khi thiếu key, tự xóa subscription lỗi `404`/`410`, không lộ `VAPID_PRIVATE_KEY`), 03 route `GET /api/push/config`, `POST/DELETE /api/push/subscribe` (chặn `GUEST` `403`, chống IDOR trên `DELETE`), `POST /api/push/test` (trả `503` khi thiếu VAPID); gắn hook non-blocking `dispatchPushInBackground` tại `/api/tasks`, `/api/tasks/[id]/comments`, `/api/grassroots/tasks`, `/api/grassroots/tasks/[id]/review`, và `/api/chat/rooms/[roomCode]/messages` (`COMMUNE_AGENCY_GROUP` gom theo `tag: "chat-commune"`, `GRASSROOTS_ALL_GROUP` chỉ push khi bị `@nhắc tên`).
- **UI & Logout Zero-Leak:** `src/components/notifications/PushNotificationToggle.tsx` gắn trong `NotificationBell.tsx` (công tắc 1 chạm `Bật thông báo đẩy điện thoại`, nút `Gửi thử thông báo`, hướng dẫn 3 bước cho iPhone Safari chưa Add to Home Screen, ẩn với `GUEST`), và `DashboardShell.tsx` gọi `DELETE /api/push/subscribe` + `sub.unsubscribe()` best-effort trước khi đăng xuất.
- **Kiểm định (2026-12-31):**
  - `node ./node_modules/vitest/vitest.mjs run tests/web-push-notifications.test.ts --pool=forks --no-file-parallelism`: **1/1 file, 5/5 tests PASS** (40ms, exit code `0`).
  - `NEXT_TELEMETRY_DISABLED=1 npm run build`: **Compiled successfully in 15.0s**, vượt qua bước `Linting and checking validity of types`, **42/42 static pages**, xuất đủ `/api/push/config`, `/api/push/subscribe`, `/api/push/test`, `/manifest.webmanifest`, `.next/BUILD_ID` và `.next/standalone/server.js` (trên Windows sandbox tiến trình con không tự thoát sau khi in bảng route).
  - Lưu ý: `node ./node_modules/typescript/bin/tsc --noEmit` độc lập bị treo trên Windows sandbox (cả có và không có `--incremental false`), tuy nhiên bước typecheck & lint bên trong `next build` đã chạy qua sạch sẽ không báo lỗi.
