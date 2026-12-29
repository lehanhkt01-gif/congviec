"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpDown,
  CheckCircle2,
  Edit3,
  KeyRound,
  Lock,
  PlusCircle,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import type { Role, UserItem, UserProfile } from "@/components/types";
import { getRoleLabel } from "@/components/utils/time";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { StateContainer } from "@/components/ui/StateContainer";
import {
  ORG_OPTIONS,
  getOrgLabel,
  getRoleBadgeTone,
  summarizeDeputyPermissions,
} from "@/components/staff/staff-constants";
import {
  DeleteStaffModal,
  DeputyPermissionsModal,
  ReorderStaffModal,
  ResetPasswordModal,
  StaffFormModal,
} from "@/components/staff/StaffModals";

export default function StaffManagementPage() {
  const [me, setMe] = useState<UserProfile | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [users, setUsers] = useState<UserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [orgFilter, setOrgFilter] = useState<string>("ALL");
  const [roleFilter, setRoleFilter] = useState<"ALL" | Role>("ALL");
  const [toast, setToast] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<UserItem | null>(null);
  const [permStaff, setPermStaff] = useState<UserItem | null>(null);
  const [resetStaff, setResetStaff] = useState<UserItem | null>(null);
  const [deleteStaff, setDeleteStaff] = useState<UserItem | null>(null);
  const [reorderOpen, setReorderOpen] = useState(false);

  const [autoApproveSelf, setAutoApproveSelf] = useState<boolean>(false);
  const [savingSettings, setSavingSettings] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    async function checkMe() {
      try {
        setCheckingAuth(true);
        const res = await fetch("/api/me", { cache: "no-store" });
        if (res.ok) {
          const payload = await res.json();
          if (!cancelled && payload?.user) {
            setMe(payload.user);
          }
        }
      } finally {
        if (!cancelled) setCheckingAuth(false);
      }
    }
    checkMe();
    return () => {
      cancelled = true;
    };
  }, []);

  const isExecutive = me?.role === "EXECUTIVE";

  const fetchUsers = useCallback(async () => {
    if (!isExecutive) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/users", { cache: "no-store" });
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        throw new Error(
          payload?.error ?? "Không thể tải danh sách cán bộ cơ quan."
        );
      }
      const json = await res.json();
      setUsers(Array.isArray(json?.users) ? json.users : []);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Lỗi kết nối khi tải danh sách cán bộ."
      );
    } finally {
      setLoading(false);
    }
  }, [isExecutive]);

  useEffect(() => {
    if (isExecutive) {
      fetchUsers();
      fetch("/api/settings", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (typeof data?.autoApproveSelfRegistered === "boolean") {
            setAutoApproveSelf(data.autoApproveSelfRegistered);
          }
        })
        .catch(() => {});
    }
  }, [isExecutive, fetchUsers]);

  async function handleToggleAutoApprove() {
    const nextValue = !autoApproveSelf;
    setSavingSettings(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ autoApproveSelfRegistered: nextValue }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setToast(payload?.error ?? "Không thể cập nhật thiết lập phê duyệt.");
        return;
      }
      setAutoApproveSelf(Boolean(payload.autoApproveSelfRegistered));
      setToast(
        payload.autoApproveSelfRegistered
          ? "Đã BẬT chế độ tự động phê duyệt công việc do cán bộ tự đăng ký."
          : "Đã TẮT chế độ tự động phê duyệt (chuyển về quy trình Lãnh đạo duyệt)."
      );
    } catch {
      setToast("Lỗi kết nối khi cập nhật thiết lập.");
    } finally {
      setSavingSettings(false);
    }
  }

  function showSuccessToast(message: string) {
    setToast(message);
    fetchUsers();
  }

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (orgFilter !== "ALL" && (u.orgCode ?? "MTTQ") !== orgFilter) {
        return false;
      }
      if (roleFilter !== "ALL" && u.role !== roleFilter) {
        return false;
      }
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        (u.email ?? "").toLowerCase().includes(q) ||
        u.position.toLowerCase().includes(q) ||
        (u.vtvlCode ?? "").toLowerCase().includes(q)
      );
    });
  }, [users, orgFilter, roleFilter, search]);

  if (checkingAuth) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-xl border border-stone-200 bg-surface-card" />
        <div className="h-64 animate-pulse rounded-xl border border-stone-200 bg-surface-card" />
      </div>
    );
  }

  if (!isExecutive) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-accent/30 bg-surface-card p-6 text-center shadow-sm">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-lg font-extrabold text-stone-900">
          Không có quyền truy cập
        </h1>
        <p className="mt-1.5 text-sm text-stone-600">
          Trang Quản lý cán bộ &amp; Phân quyền chỉ dành riêng cho Thủ trưởng cơ
          quan (EXECUTIVE).
        </p>
        <div className="mt-5 flex justify-center">
          <Link href="/dashboard">
            <Button variant="primary" size="md">
              Quay về Bảng điều khiển
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 overflow-x-hidden">
      {/* Header */}
      <div className="flex flex-col gap-3 rounded-xl border border-stone-200 bg-surface-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
            <h1 className="text-lg font-extrabold tracking-tight text-stone-900">
              Quản lý Cán bộ &amp; Phân quyền
            </h1>
          </div>
          <p className="mt-0.5 text-xs text-stone-600">
            Quản trị tài khoản, mã VTVL, khối tổ chức và quyền hạn Phó Thủ
            trưởng
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setReorderOpen(true)}
            disabled={loading || users.length < 2}
            icon={<ArrowUpDown className="h-3.5 w-3.5" />}
            className="w-full sm:w-auto"
          >
            Sắp xếp thứ tự
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={fetchUsers}
            loading={loading}
            icon={<RefreshCw className="h-3.5 w-3.5" />}
            className="w-full sm:w-auto"
          >
            Làm mới
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setEditingStaff(null);
              setFormOpen(true);
            }}
            icon={<PlusCircle className="h-3.5 w-3.5" />}
            className="w-full sm:w-auto"
          >
            Thêm cán bộ
          </Button>
        </div>
      </div>

      {toast ? (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-xl border border-stone-300 bg-surface-card px-4 py-3 text-xs font-semibold text-stone-900 shadow-sm"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" />
            <span>{toast}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-xs font-bold text-stone-500 hover:text-stone-900"
          >
            Đóng
          </button>
        </div>
      ) : null}

      {/* Executive Operational Setting: Auto-approve self-registered tasks */}
      <div className="flex flex-col gap-3 rounded-xl border border-stone-200 bg-surface-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <h2 className="text-sm font-bold text-stone-900">
              Tự động phê duyệt công việc do cán bộ đăng ký
            </h2>
            <Badge tone={autoApproveSelf ? "solid-accent" : "neutral"}>
              {autoApproveSelf ? "Đang BẬT" : "Đang TẮT"}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-stone-600">
            Khi bật, công việc do cán bộ tự đăng ký cho bản thân sẽ tự động chốt
            Hoàn thành ngay khi nộp kết quả (vẫn tính quá hạn nếu trễ). Công việc
            do Lãnh đạo giao vẫn qua bước duyệt.
          </p>
        </div>
        <Button
          variant={autoApproveSelf ? "secondary" : "primary"}
          size="sm"
          loading={savingSettings}
          onClick={handleToggleAutoApprove}
          className="min-h-[42px] shrink-0 sm:min-h-[38px]"
        >
          {autoApproveSelf ? "Tắt tự động duyệt" : "Bật tự động duyệt"}
        </Button>
      </div>

      {/* Search & Filter */}
      <div className="space-y-3 rounded-xl border border-stone-200 bg-surface-card p-3.5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo họ tên, email, chức danh, mã VTVL..."
              aria-label="Tìm kiếm cán bộ"
              className="min-h-[40px] w-full rounded-lg border border-stone-300 bg-surface-warm pl-9 pr-3 text-xs text-stone-900 placeholder:text-stone-400 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </div>

          <select
            aria-label="Lọc theo vai trò"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as "ALL" | Role)}
            className="min-h-[40px] rounded-lg border border-stone-300 bg-surface-card px-3 text-xs font-semibold text-stone-800 focus:border-accent focus:outline-none"
          >
            <option value="ALL">Tất cả vai trò</option>
            <option value="EXECUTIVE">Thủ trưởng (EXECUTIVE)</option>
            <option value="DEPUTY">Phó Thủ trưởng (DEPUTY)</option>
            <option value="STAFF">Cán bộ (STAFF)</option>
            <option value="GUEST">Khách (GUEST)</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap pb-1">
          <button
            type="button"
            onClick={() => setOrgFilter("ALL")}
            className={`min-h-[34px] shrink-0 rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
              orgFilter === "ALL"
                ? "bg-stone-900 text-white"
                : "bg-surface-muted text-stone-700 hover:bg-stone-200"
            }`}
          >
            Tất cả khối ({users.length})
          </button>
          {ORG_OPTIONS.map((org) => (
            <button
              key={org.value}
              type="button"
              onClick={() => setOrgFilter(org.value)}
              className={`min-h-[34px] shrink-0 rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                orgFilter === org.value
                  ? "bg-stone-900 text-white"
                  : "bg-surface-muted text-stone-700 hover:bg-stone-200"
              }`}
            >
              {org.shortLabel}
            </button>
          ))}
        </div>
      </div>

      {/* Staff List: Desktop Table + Mobile Card View */}
      <StateContainer
        loading={loading}
        error={error}
        empty={!loading && !error && filteredUsers.length === 0}
        emptyTitle="Không tìm thấy cán bộ phù hợp"
        emptyDescription="Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc khối tổ chức."
        onRetry={fetchUsers}
      >
        {/* Desktop Table (>= 768px) */}
        <div className="hidden overflow-hidden rounded-xl border border-stone-200 bg-surface-card md:block">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200 bg-surface-muted/70 text-[11px] font-bold uppercase tracking-wide text-stone-600">
                  <th className="px-4 py-3">Họ tên &amp; Email</th>
                  <th className="px-4 py-3">Chức danh &amp; Mã VTVL</th>
                  <th className="px-4 py-3">Khối tổ chức</th>
                  <th className="px-4 py-3">Vai trò</th>
                  <th className="px-4 py-3">Quyền chi tiết</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {filteredUsers.map((staff) => {
                  const active = staff.isActive !== false && !staff.deletedAt;
                  const canGrantPerm =
                    staff.role === "DEPUTY" || staff.role === "STAFF";
                  const permTags =
                    staff.role === "DEPUTY" ||
                    (staff.role === "STAFF" && Boolean(staff.permissions))
                      ? summarizeDeputyPermissions(staff.permissions)
                      : [];
                  return (
                    <tr
                      key={staff.id}
                      className={`transition-colors hover:bg-surface-warm/70 ${
                        !active ? "opacity-65" : ""
                      }`}
                    >
                      <td className="px-4 py-3 align-top">
                        <p className="text-sm font-bold text-stone-900">
                          {staff.name}
                        </p>
                        <p className="text-[11px] text-stone-500">
                          {staff.email ?? "—"}
                        </p>
                      </td>
                      <td className="max-w-[240px] px-4 py-3 align-top">
                        <p className="font-medium text-stone-800">
                          {staff.position}
                        </p>
                        {staff.vtvlCode ? (
                          <span className="mt-1 inline-block rounded border border-stone-200 bg-surface-warm px-1.5 py-0.5 font-mono text-[10px] font-semibold text-stone-700">
                            {staff.vtvlCode}
                          </span>
                        ) : (
                          <span className="text-[11px] text-stone-400">
                            Chưa gắn VTVL
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top font-semibold text-stone-800">
                        {getOrgLabel(staff.orgCode)}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <Badge tone={getRoleBadgeTone(staff.role)}>
                          {getRoleLabel(staff.role)}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 align-top">
                        {permTags.length > 0 ? (
                          <div className="flex max-w-[200px] flex-wrap gap-1">
                            {permTags.map((tag) => (
                              <span
                                key={tag}
                                className="rounded bg-surface-muted px-1.5 py-0.5 text-[10px] font-semibold text-stone-700"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[11px] text-stone-400">
                            Theo vai trò chuẩn
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top">
                        {active ? (
                          <Badge tone="neutral">Đang công tác</Badge>
                        ) : (
                          <Badge tone="accent">
                            <Lock className="h-3 w-3" />
                            <span>Đã khóa</span>
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setEditingStaff(staff);
                              setFormOpen(true);
                            }}
                            icon={<Edit3 className="h-3 w-3" />}
                          >
                            Sửa
                          </Button>
                          {canGrantPerm ? (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setPermStaff(staff)}
                              icon={<ShieldCheck className="h-3 w-3" />}
                            >
                              Phân quyền
                            </Button>
                          ) : null}
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setResetStaff(staff)}
                            icon={<KeyRound className="h-3 w-3" />}
                          >
                            Đặt lại MK
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => setDeleteStaff(staff)}
                            icon={<Trash2 className="h-3 w-3" />}
                          >
                            Khóa/Xóa
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Mobile Card View (< 768px) */}
        <div className="space-y-3 md:hidden">
          {filteredUsers.map((staff) => {
            const active = staff.isActive !== false && !staff.deletedAt;
            const canGrantPerm =
              staff.role === "DEPUTY" || staff.role === "STAFF";
            const permTags =
              staff.role === "DEPUTY" ||
              (staff.role === "STAFF" && Boolean(staff.permissions))
                ? summarizeDeputyPermissions(staff.permissions)
                : [];
            return (
              <article
                key={staff.id}
                className={`rounded-xl border border-stone-200 bg-surface-card p-3.5 ${
                  !active ? "opacity-75" : ""
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h2 className="break-words text-sm font-bold text-stone-900">
                      {staff.name}
                    </h2>
                    <p className="break-all text-[11px] text-stone-500">
                      {staff.email ?? "—"}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <Badge tone={getRoleBadgeTone(staff.role)}>
                      {getRoleLabel(staff.role)}
                    </Badge>
                    {active ? (
                      <Badge tone="neutral">Đang công tác</Badge>
                    ) : (
                      <Badge tone="accent">Đã khóa</Badge>
                    )}
                  </div>
                </div>

                <div className="mt-2.5 space-y-1 border-t border-stone-100 pt-2.5 text-xs text-stone-700">
                  <p className="break-words font-medium">{staff.position}</p>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-stone-600">
                    <span>
                      Khối:{" "}
                      <strong className="text-stone-900">
                        {getOrgLabel(staff.orgCode)}
                      </strong>
                    </span>
                    {staff.vtvlCode ? (
                      <span className="rounded border border-stone-200 bg-surface-warm px-1.5 py-0.5 font-mono text-[10px] font-semibold">
                        {staff.vtvlCode}
                      </span>
                    ) : null}
                  </div>
                  {permTags.length > 0 ? (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {permTags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded bg-surface-muted px-1.5 py-0.5 text-[10px] font-semibold text-stone-700"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-stone-100 pt-3">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setEditingStaff(staff);
                      setFormOpen(true);
                    }}
                    icon={<Edit3 className="h-3.5 w-3.5" />}
                    className="min-h-[44px] w-full"
                  >
                    Sửa
                  </Button>
                  {canGrantPerm ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setPermStaff(staff)}
                      icon={<ShieldCheck className="h-3.5 w-3.5" />}
                      className="min-h-[44px] w-full"
                    >
                      Phân quyền
                    </Button>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setResetStaff(staff)}
                      icon={<KeyRound className="h-3.5 w-3.5" />}
                      className="min-h-[44px] w-full"
                    >
                      Đặt lại MK
                    </Button>
                  )}
                  {canGrantPerm ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setResetStaff(staff)}
                      icon={<KeyRound className="h-3.5 w-3.5" />}
                      className="min-h-[44px] w-full"
                    >
                      Đặt lại MK
                    </Button>
                  ) : null}
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => setDeleteStaff(staff)}
                    icon={<Trash2 className="h-3.5 w-3.5" />}
                    className={`min-h-[44px] w-full ${
                      !canGrantPerm ? "col-span-2" : ""
                    }`}
                  >
                    Khóa / Xóa
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      </StateContainer>

      {/* Modals / Mobile Bottom Sheets */}
      <StaffFormModal
        open={formOpen}
        staff={editingStaff}
        onClose={() => {
          setFormOpen(false);
          setEditingStaff(null);
        }}
        onSaved={showSuccessToast}
      />

      <DeputyPermissionsModal
        staff={permStaff}
        onClose={() => setPermStaff(null)}
        onSaved={showSuccessToast}
      />

      <ResetPasswordModal
        staff={resetStaff}
        onClose={() => setResetStaff(null)}
        onResetDone={showSuccessToast}
      />

      <DeleteStaffModal
        staff={deleteStaff}
        onClose={() => setDeleteStaff(null)}
        onDeleted={showSuccessToast}
      />

      <ReorderStaffModal
        open={reorderOpen}
        users={users}
        onClose={() => setReorderOpen(false)}
        onSaved={showSuccessToast}
      />
    </div>
  );
}
