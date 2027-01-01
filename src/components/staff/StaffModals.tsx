"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  KeyRound,
  ShieldCheck,
  Trash2,
  UserPlus,
} from "lucide-react";
import type { DeputyPermissions, Role, UserItem } from "@/components/types";
import { getRoleLabel } from "@/components/utils/time";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import {
  DEFAULT_DEPUTY_PERMISSIONS,
  ORG_OPTIONS,
} from "@/components/staff/staff-constants";

/* ==================== ADD / EDIT STAFF MODAL ==================== */
export function StaffFormModal({
  open,
  staff,
  onClose,
  onSaved,
}: {
  open: boolean;
  staff: UserItem | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const isEdit = Boolean(staff);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [position, setPosition] = useState("");
  const [vtvlCode, setVtvlCode] = useState("");
  const [orgCode, setOrgCode] = useState("MTTQ");
  const [role, setRole] = useState<Role>("STAFF");
  const [weeklyHoursQuota, setWeeklyHoursQuota] = useState(40);
  const [isActive, setIsActive] = useState(true);
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (staff) {
      setName(staff.name);
      setEmail(staff.email ?? "");
      setPosition(staff.position);
      setVtvlCode(staff.vtvlCode ?? "");
      setOrgCode(staff.orgCode ?? "MTTQ");
      setRole(staff.role);
      setWeeklyHoursQuota(staff.weeklyHoursQuota ?? 40);
      setIsActive(staff.isActive !== false);
      setPassword("");
    } else {
      setName("");
      setEmail("");
      setPosition("");
      setVtvlCode("");
      setOrgCode("MTTQ");
      setRole("STAFF");
      setWeeklyHoursQuota(40);
      setIsActive(true);
      setPassword("");
    }
    setError(null);
  }, [open, staff]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !position.trim() || (!isEdit && !email.trim())) {
      setError("Vui lòng nhập đầy đủ Họ tên, Email và Chức danh.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const url = isEdit && staff ? `/api/users/${staff.id}` : "/api/users";
      const method = isEdit ? "PATCH" : "POST";

      const body: Record<string, unknown> = {
        name: name.trim(),
        position: position.trim(),
        vtvlCode: vtvlCode.trim() || null,
        orgCode,
        role,
        weeklyHoursQuota: Number(weeklyHoursQuota) || 40,
      };

      if (isEdit) {
        body.isActive = isActive;
      } else {
        body.email = email.trim().toLowerCase();
        if (password.trim()) {
          body.password = password.trim();
        }
        if (role === "DEPUTY") {
          body.permissions = DEFAULT_DEPUTY_PERMISSIONS;
        }
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(payload?.error ?? "Không thể lưu thông tin cán bộ.");
        return;
      }

      onSaved(
        isEdit
          ? `Đã cập nhật hồ sơ cán bộ ${name.trim()}.`
          : `Đã thêm cán bộ ${name.trim()} thành công.`
      );
      onClose();
    } catch {
      setError("Lỗi kết nối máy chủ khi lưu thông tin cán bộ.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? `Sửa hồ sơ: ${staff?.name}` : "Thêm cán bộ mới"}
      subtitle={
        isEdit
          ? "Cập nhật thông tin định danh, VTVL và vai trò hệ thống"
          : "Mật khẩu mặc định EaSup@2026 nếu để trống"
      }
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-accent/30 bg-accent-soft p-3 text-xs text-accent"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-800">
              Họ và tên <span className="text-accent">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="VD: Nguyễn Văn A"
              className="min-h-[42px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-800">
              Email đăng nhập <span className="text-accent">*</span>
            </label>
            <input
              type="email"
              required={!isEdit}
              disabled={isEdit}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="canbo@gmail.com"
              className="min-h-[42px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:bg-surface-muted disabled:text-stone-500"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-stone-800">
            Chức danh / Chức vụ <span className="text-accent">*</span>
          </label>
          <input
            type="text"
            required
            value={position}
            onChange={(e) => setPosition(e.target.value)}
            placeholder="VD: Chuyên viên Cơ quan Ủy ban MTTQ Việt Nam xã"
            className="min-h-[42px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-800">
              Khối tổ chức
            </label>
            <select
              value={orgCode}
              onChange={(e) => setOrgCode(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            >
              {ORG_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-800">
              Mã VTVL
            </label>
            <input
              type="text"
              value={vtvlCode}
              onChange={(e) => setVtvlCode(e.target.value)}
              placeholder="VD: A15.131.04.CM.01"
              className="min-h-[42px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 font-mono text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-800">
              Vai trò hệ thống
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
              className="min-h-[42px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            >
              <option value="EXECUTIVE">Thủ trưởng (EXECUTIVE)</option>
              <option value="DEPUTY">Phó Thủ trưởng (DEPUTY)</option>
              <option value="STAFF">Cán bộ / Chuyên viên (STAFF)</option>
              <option value="GUEST">Khách - Chỉ xem (GUEST)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-800">
              Định mức giờ / tuần
            </label>
            <input
              type="number"
              min={8}
              max={60}
              step={1}
              value={weeklyHoursQuota}
              onChange={(e) => setWeeklyHoursQuota(Number(e.target.value))}
              className="min-h-[42px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </div>
        </div>

        {!isEdit ? (
          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-800">
              Mật khẩu khởi tạo (tùy chọn)
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Để trống sẽ dùng mặc định: EaSup@2026"
              className="min-h-[42px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </div>
        ) : (
          <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-lg border border-stone-200 bg-surface-warm px-3 py-2">
            <div>
              <span className="block text-xs font-bold text-stone-900">
                Trạng thái hoạt động
              </span>
              <span className="block text-[11px] text-stone-500">
                Tắt để tạm khóa đăng nhập của tài khoản này
              </span>
            </div>
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-5 w-5 accent-accent"
            />
          </label>
        )}

        <div className="flex flex-col-reverse gap-2 border-t border-stone-200 pt-3 sm:flex-row sm:justify-end">
          <Button
            variant="secondary"
            size="md"
            onClick={onClose}
            disabled={loading}
            className="w-full sm:w-auto"
          >
            Hủy
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="md"
            loading={loading}
            icon={<UserPlus className="h-4 w-4" />}
            className="w-full sm:w-auto"
          >
            {isEdit ? "Lưu thay đổi" : "Tạo tài khoản"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/* ==================== DEPUTY PERMISSIONS MODAL ==================== */
export function DeputyPermissionsModal({
  staff,
  onClose,
  onSaved,
}: {
  staff: UserItem | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [permissions, setPermissions] = useState<DeputyPermissions>(
    DEFAULT_DEPUTY_PERMISSIONS
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (staff) {
      const baseDefaults: DeputyPermissions =
        staff.role === "DEPUTY"
          ? DEFAULT_DEPUTY_PERMISSIONS
          : {
              scope: "ORG",
              canApprove: false,
              canExportReport: false,
              canAssignAll: false,
              canManageStaffTasks: false,
              canViewAll: false,
            };
      setPermissions({
        ...baseDefaults,
        ...(staff.permissions ?? {}),
      });
      setError(null);
    }
  }, [staff]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!staff) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/users/${staff.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ permissions }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(payload?.error ?? "Không thể cập nhật phân quyền.");
        return;
      }
      onSaved(`Đã cập nhật quyền chi tiết cho ${staff.name}.`);
      onClose();
    } catch {
      setError("Lỗi kết nối khi lưu phân quyền.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={Boolean(staff)}
      onClose={onClose}
      title={
        staff
          ? staff.role === "DEPUTY"
            ? "Phân quyền Phó Thủ trưởng"
            : "Phân quyền Cán bộ"
          : ""
      }
      subtitle={staff ? `${staff.name} — ${staff.position}` : undefined}
    >
      <form onSubmit={handleSave} className="space-y-4">
        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-accent/30 bg-accent-soft p-3 text-xs text-accent"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wide text-stone-600">
            Phạm vi quản lý (scope)
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label
              className={`flex min-h-[48px] cursor-pointer items-start gap-2.5 rounded-lg border p-3 transition-colors ${
                permissions.scope === "ORG"
                  ? "border-accent bg-accent-soft/50"
                  : "border-stone-200 bg-surface-warm"
              }`}
            >
              <input
                type="checkbox"
                checked={permissions.scope === "ORG"}
                onChange={() =>
                  setPermissions((prev) => ({ ...prev, scope: "ORG" }))
                }
                className="mt-0.5 h-4 w-4 accent-accent"
              />
              <div>
                <span className="block text-xs font-bold text-stone-900">
                  Theo khối (ORG)
                </span>
                <span className="block text-[11px] text-stone-600">
                  Chỉ quản lý cán bộ thuộc khối tổ chức được phân công
                </span>
              </div>
            </label>

            <label
              className={`flex min-h-[48px] cursor-pointer items-start gap-2.5 rounded-lg border p-3 transition-colors ${
                permissions.scope === "ALL"
                  ? "border-accent bg-accent-soft/50"
                  : "border-stone-200 bg-surface-warm"
              }`}
            >
              <input
                type="checkbox"
                checked={permissions.scope === "ALL"}
                onChange={() =>
                  setPermissions((prev) => ({ ...prev, scope: "ALL" }))
                }
                className="mt-0.5 h-4 w-4 accent-accent"
              />
              <div>
                <span className="block text-xs font-bold text-stone-900">
                  Toàn cơ quan (ALL)
                </span>
                <span className="block text-[11px] text-stone-600">
                  Theo dõi &amp; điều phối công việc toàn cơ quan
                </span>
              </div>
            </label>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wide text-stone-600">
            Quyền nghiệp vụ
          </p>

          <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-lg border border-stone-200 bg-surface-card px-3.5 py-2.5 hover:bg-surface-warm">
            <div>
              <span className="block text-xs font-bold text-stone-900">
                Duyệt công việc (canApprove)
              </span>
              <span className="block text-[11px] text-stone-600">
                Phê duyệt hoặc trả lại kết quả công việc của cán bộ
              </span>
            </div>
            <input
              type="checkbox"
              checked={permissions.canApprove}
              onChange={(e) =>
                setPermissions((prev) => ({
                  ...prev,
                  canApprove: e.target.checked,
                }))
              }
              className="h-5 w-5 shrink-0 accent-accent"
            />
          </label>

          <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-lg border border-stone-200 bg-surface-card px-3.5 py-2.5 hover:bg-surface-warm">
            <div>
              <span className="block text-xs font-bold text-stone-900">
                Xuất báo cáo (canExportReport)
              </span>
              <span className="block text-[11px] text-stone-600">
                Cho phép tải báo cáo .docx NĐ 30 và .xlsx KPI
              </span>
            </div>
            <input
              type="checkbox"
              checked={permissions.canExportReport}
              onChange={(e) =>
                setPermissions((prev) => ({
                  ...prev,
                  canExportReport: e.target.checked,
                }))
              }
              className="h-5 w-5 shrink-0 accent-accent"
            />
          </label>

          <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-lg border border-stone-200 bg-surface-card px-3.5 py-2.5 hover:bg-surface-warm">
            <div>
              <span className="block text-xs font-bold text-stone-900">
                Giao việc toàn cơ quan (canAssignAll)
              </span>
              <span className="block text-[11px] text-stone-600">
                Giao nhiệm vụ cho cán bộ thuộc các khối tổ chức khác
              </span>
            </div>
            <input
              type="checkbox"
              checked={permissions.canAssignAll}
              onChange={(e) =>
                setPermissions((prev) => ({
                  ...prev,
                  canAssignAll: e.target.checked,
                }))
              }
              className="h-5 w-5 shrink-0 accent-accent"
            />
          </label>

          <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-lg border border-stone-200 bg-surface-card px-3.5 py-2.5 hover:bg-surface-warm">
            <div>
              <span className="block text-xs font-bold text-stone-900">
                Chỉnh sửa, thêm, bớt công việc cho cán bộ (canManageStaffTasks)
              </span>
              <span className="block text-[11px] text-stone-600">
                Cho phép thêm, sửa hoặc xóa công việc của cán bộ khi còn trong thời hạn xử lý
              </span>
            </div>
            <input
              type="checkbox"
              checked={Boolean(permissions.canManageStaffTasks)}
              onChange={(e) =>
                setPermissions((prev) => ({
                  ...prev,
                  canManageStaffTasks: e.target.checked,
                }))
              }
              className="h-5 w-5 shrink-0 accent-accent"
            />
          </label>

          {staff && staff.role !== "DEPUTY" ? (
            <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-lg border border-stone-200 bg-surface-card px-3.5 py-2.5 hover:bg-surface-warm">
              <div>
                <span className="block text-xs font-bold text-stone-900">
                  Xem toàn hệ thống (canViewAll)
                </span>
                <span className="block text-[11px] text-stone-600">
                  Cho phép xem bảng điều khiển, tiến độ và công việc toàn cơ quan tương tự Thủ trưởng / Phó Thủ trưởng
                </span>
              </div>
              <input
                type="checkbox"
                checked={Boolean(permissions.canViewAll)}
                onChange={(e) =>
                  setPermissions((prev) => ({
                    ...prev,
                    canViewAll: e.target.checked,
                  }))
                }
                className="h-5 w-5 shrink-0 accent-accent"
              />
            </label>
          ) : null}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-stone-200 pt-3 sm:flex-row sm:justify-end">
          <Button
            variant="secondary"
            size="md"
            onClick={onClose}
            disabled={loading}
            className="w-full sm:w-auto"
          >
            Hủy
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="md"
            loading={loading}
            icon={<ShieldCheck className="h-4 w-4" />}
            className="w-full sm:w-auto"
          >
            Lưu phân quyền
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/* ==================== RESET PASSWORD MODAL ==================== */
export function ResetPasswordModal({
  staff,
  onClose,
  onResetDone,
}: {
  staff: UserItem | null;
  onClose: () => void;
  onResetDone: (message: string) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
  }, [staff]);

  async function handleConfirm() {
    if (!staff) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/users/${staff.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resetPassword: true }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(payload?.error ?? "Không thể đặt lại mật khẩu.");
        return;
      }
      onResetDone(
        `Đã đặt lại mật khẩu cho ${staff.name} về mặc định: EaSup@2026`
      );
      onClose();
    } catch {
      setError("Lỗi kết nối khi đặt lại mật khẩu.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={Boolean(staff)}
      onClose={onClose}
      title="Xác nhận đặt lại mật khẩu"
      subtitle={staff ? `${staff.name} (${staff.email ?? ""})` : undefined}
    >
      <div className="space-y-4">
        <p className="text-sm text-stone-700">
          Mật khẩu đăng nhập của cán bộ sẽ được đặt lại về{" "}
          <code className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-xs font-bold text-accent">
            EaSup@2026
          </code>{" "}
          và yêu cầu đổi mật khẩu ở lần đăng nhập kế tiếp.
        </p>

        {error ? (
          <div
            role="alert"
            className="rounded-lg border border-accent/30 bg-accent-soft p-3 text-xs text-accent"
          >
            {error}
          </div>
        ) : null}

        <div className="flex flex-col-reverse gap-2 border-t border-stone-200 pt-3 sm:flex-row sm:justify-end">
          <Button
            variant="secondary"
            size="md"
            onClick={onClose}
            disabled={loading}
            className="w-full sm:w-auto"
          >
            Hủy
          </Button>
          <Button
            variant="primary"
            size="md"
            loading={loading}
            onClick={handleConfirm}
            icon={<KeyRound className="h-4 w-4" />}
            className="w-full sm:w-auto"
          >
            Đặt lại về EaSup@2026
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/* ==================== LOCK / DELETE STAFF MODAL ==================== */
export function DeleteStaffModal({
  staff,
  onClose,
  onDeleted,
}: {
  staff: UserItem | null;
  onClose: () => void;
  onDeleted: (message: string) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
  }, [staff]);

  async function handleDelete() {
    if (!staff) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/users/${staff.id}`, {
        method: "DELETE",
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(payload?.error ?? "Không thể khóa/xóa tài khoản này.");
        return;
      }
      const fallbackMsg =
        payload?.mode === "SOFT_DELETED"
          ? `Đã khóa mềm tài khoản ${staff.name} (giữ lại lịch sử công việc).`
          : `Đã xóa vĩnh viễn tài khoản ${staff.name}.`;
      onDeleted(payload?.message ?? fallbackMsg);
      onClose();
    } catch {
      setError("Lỗi kết nối khi khóa/xóa tài khoản.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={Boolean(staff)}
      onClose={onClose}
      title="Xác nhận Khóa / Xóa tài khoản"
      subtitle={staff ? `${staff.name} — ${staff.position}` : undefined}
    >
      <div className="space-y-4">
        <p className="text-sm text-stone-700">
          Nếu cán bộ đã phát sinh công việc hoặc nhật ký hệ thống, tài khoản sẽ
          được <strong>khóa mềm</strong> để bảo toàn dữ liệu KPI. Nếu chưa có dữ
          liệu liên quan, tài khoản sẽ được xóa khỏi hệ thống.
        </p>

        {error ? (
          <div
            role="alert"
            className="rounded-lg border border-accent/30 bg-accent-soft p-3 text-xs text-accent"
          >
            {error}
          </div>
        ) : null}

        <div className="flex flex-col-reverse gap-2 border-t border-stone-200 pt-3 sm:flex-row sm:justify-end">
          <Button
            variant="secondary"
            size="md"
            onClick={onClose}
            disabled={loading}
            className="w-full sm:w-auto"
          >
            Hủy
          </Button>
          <Button
            variant="danger"
            size="md"
            loading={loading}
            onClick={handleDelete}
            icon={<Trash2 className="h-4 w-4" />}
            className="w-full sm:w-auto"
          >
            Xác nhận Khóa / Xóa
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/* ==================== REORDER STAFF MODAL ==================== */
export function ReorderStaffModal({
  open,
  users,
  onClose,
  onSaved,
}: {
  open: boolean;
  users: UserItem[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [orderedList, setOrderedList] = useState<UserItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setOrderedList(users.filter((u) => u.role !== "EXECUTIVE"));
      setError(null);
    }
  }, [open, users]);

  function moveItem(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= orderedList.length) return;
    setOrderedList((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return next;
    });
  }

  async function handleSave() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/users/reorder", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderedIds: orderedList.map((u) => u.id),
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(payload?.error ?? "Không thể lưu thứ tự danh sách.");
        return;
      }
      onSaved("Đã cập nhật thứ tự hiển thị danh sách toàn cơ quan.");
      onClose();
    } catch {
      setError("Lỗi kết nối khi lưu thứ tự.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Sắp xếp thứ tự danh sách toàn cơ quan"
      subtitle="Thủ trưởng đơn vị luôn cố định ở vị trí đầu tiên; sắp xếp thứ tự cho các thành viên còn lại"
    >
      <div className="space-y-3">
        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-accent/30 bg-accent-soft p-3 text-xs text-accent"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="max-h-[400px] space-y-1.5 overflow-y-auto pr-1">
          {orderedList.map((item, idx) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-stone-200 bg-surface-warm px-3 py-2"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-stone-200 text-[11px] font-bold text-stone-800">
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-stone-900">
                    {item.name}{" "}
                    <span className="font-normal text-stone-500">
                      ({getRoleLabel(item.role)})
                    </span>
                  </p>
                  <p className="truncate text-[11px] text-stone-600">
                    {item.position}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveItem(idx, -1)}
                  aria-label={`Đưa ${item.name} lên`}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-stone-300 bg-surface-card text-stone-700 hover:bg-surface-muted disabled:opacity-35"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={idx === orderedList.length - 1}
                  onClick={() => moveItem(idx, 1)}
                  aria-label={`Đưa ${item.name} xuống`}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-stone-300 bg-surface-card text-stone-700 hover:bg-surface-muted disabled:opacity-35"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-stone-200 pt-3 sm:flex-row sm:justify-end">
          <Button
            variant="secondary"
            size="md"
            onClick={onClose}
            disabled={loading}
            className="w-full sm:w-auto"
          >
            Hủy
          </Button>
          <Button
            variant="primary"
            size="md"
            loading={loading}
            onClick={handleSave}
            icon={<ArrowUpDown className="h-4 w-4" />}
            className="w-full sm:w-auto"
          >
            Lưu thứ tự
          </Button>
        </div>
      </div>
    </Modal>
  );
}
