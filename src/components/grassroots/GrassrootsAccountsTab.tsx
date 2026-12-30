"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Download,
  Edit3,
  FileSpreadsheet,
  Lock,
  Plus,
  Search,
  Unlock,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { StateContainer } from "@/components/ui/StateContainer";
import {
  EA_SUP_VILLAGES,
  GRASSROOTS_ORGS,
  getGrassrootsOrgLabel,
  getVillageName,
} from "@/lib/constants/villages";
import type {
  GrassrootsImportResult,
  GrassrootsSessionUser,
  GrassrootsUserItem,
} from "./grassroots-types";

export interface GrassrootsAccountsTabProps {
  currentUser: GrassrootsSessionUser;
}

export function GrassrootsAccountsTab({
  currentUser,
}: GrassrootsAccountsTabProps) {
  const isExecutive = currentUser.role === "EXECUTIVE";
  const isDeputy = currentUser.role === "DEPUTY";

  const availableOrgs = isExecutive
    ? GRASSROOTS_ORGS
    : GRASSROOTS_ORGS.filter((o) => o.code === currentUser.orgCode);

  const [users, setUsers] = useState<GrassrootsUserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [villageFilter, setVillageFilter] = useState("ALL");
  const [orgFilter, setOrgFilter] = useState(
    isDeputy && availableOrgs.length === 1 ? availableOrgs[0].code : "ALL"
  );

  // Add / Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<GrassrootsUserItem | null>(
    null
  );
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [formVillageCode, setFormVillageCode] = useState<string>("THON_1");
  const [formOrgCode, setFormOrgCode] = useState<string>(
    availableOrgs[0]?.code ?? "BAN_CTMT"
  );
  const [formPosition, setFormPosition] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Excel import
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] =
    useState<GrassrootsImportResult | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/grassroots/users", { cache: "no-store" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error ?? "Không thể tải danh sách tài khoản cơ sở.");
      }
      const data = await res.json();
      setUsers(Array.isArray(data?.users) ? data.users : []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Lỗi kết nối khi tải tài khoản cơ sở."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  function openCreateModal() {
    setEditingUser(null);
    setFormName("");
    setFormEmail("");
    setFormPhone("");
    setFormPassword("");
    setFormVillageCode("THON_1");
    setFormOrgCode(availableOrgs[0]?.code ?? "BAN_CTMT");
    setFormPosition(availableOrgs[0]?.repTitle ?? "");
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(u: GrassrootsUserItem) {
    setEditingUser(u);
    setFormName(u.name);
    setFormEmail(u.email);
    setFormPhone(u.phone ?? "");
    setFormPassword("");
    setFormVillageCode(u.villageCode ?? "THON_1");
    setFormOrgCode(u.orgCode);
    setFormPosition(u.position);
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSaveUser(e: React.FormEvent) {
    e.preventDefault();
    if (!formName.trim() || !formEmail.trim()) {
      setFormError("Vui lòng nhập đầy đủ họ tên và email đăng nhập.");
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const url = editingUser
        ? `/api/grassroots/users/${editingUser.id}`
        : "/api/grassroots/users";
      const method = editingUser ? "PATCH" : "POST";

      const payload: Record<string, unknown> = {
        name: formName.trim(),
        email: formEmail.trim().toLowerCase(),
        phone: formPhone.trim() || undefined,
        villageCode: formVillageCode,
        orgCode: formOrgCode,
        position: formPosition.trim() || undefined,
      };
      if (formPassword.trim()) {
        payload.password = formPassword.trim();
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error ?? "Không thể lưu tài khoản cơ sở.");
      }

      setModalOpen(false);
      await fetchUsers();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Lỗi khi lưu tài khoản."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(u: GrassrootsUserItem) {
    try {
      if (u.isActive) {
        const res = await fetch(`/api/grassroots/users/${u.id}`, {
          method: "DELETE",
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          alert(err?.error ?? "Không thể khóa tài khoản.");
          return;
        }
      } else {
        const res = await fetch(`/api/grassroots/users/${u.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isActive: true }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          alert(err?.error ?? "Không thể mở khóa tài khoản.");
          return;
        }
      }
      await fetchUsers();
    } catch {
      alert("Lỗi kết nối khi cập nhật trạng thái tài khoản.");
    }
  }

  async function handleImportExcel(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setImporting(true);
    setImportError(null);
    setImportResult(null);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/grassroots/users/import", {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error ?? "Không thể nhập tệp Excel.");
      }
      setImportResult({
        created: data?.created ?? 0,
        updated: data?.updated ?? 0,
        skipped: data?.skipped ?? 0,
        errors: Array.isArray(data?.errors) ? data.errors : [],
      });
      await fetchUsers();
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : "Lỗi xử lý tệp Excel."
      );
    } finally {
      setImporting(false);
    }
  }

  const filteredUsers = users.filter((u) => {
    if (villageFilter !== "ALL" && u.villageCode !== villageFilter) {
      return false;
    }
    if (orgFilter !== "ALL" && u.orgCode !== orgFilter) {
      return false;
    }
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.phone ?? "").toLowerCase().includes(q) ||
      (u.villageName ?? "").toLowerCase().includes(q)
    );
  });

  if (isDeputy && availableOrgs.length === 0) {
    return (
      <div className="rounded-xl border border-stone-200 bg-surface-card p-6 text-center">
        <p className="text-sm font-bold text-stone-900">
          Chưa gán khối đoàn thể phụ trách
        </p>
        <p className="mt-1 text-xs text-stone-600">
          Tài khoản Phó Thủ trưởng của bạn chưa thuộc khối đoàn thể cơ sở nào
          (Nông dân, Phụ nữ, Đoàn TN, CCB) để quản lý tài khoản thôn/buôn.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-stone-200 bg-surface-card p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-extrabold text-stone-900">
            Quản lý tài khoản cơ sở (20 thôn, buôn)
          </h2>
          <p className="text-xs text-stone-600">
            {isExecutive
              ? "Thủ trưởng quản lý toàn bộ 05 khối (tối đa 100 tài khoản thôn/buôn)."
              : `Phó Thủ trưởng quản lý khối: ${availableOrgs.map((o) => o.label).join(", ")}.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isExecutive ? (
            <>
              <a
                href="/api/grassroots/users/template"
                download
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-stone-300 bg-surface-card px-3 text-xs font-semibold text-stone-800 transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:min-h-[38px]"
              >
                <Download className="h-3.5 w-3.5 text-accent" />
                <span>Tải file mẫu</span>
              </a>

              <Button
                variant="secondary"
                size="sm"
                loading={importing}
                onClick={() => fileInputRef.current?.click()}
                icon={<Upload className="h-3.5 w-3.5" />}
                className="min-h-[44px] sm:min-h-[38px]"
              >
                Nhập Excel
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                onChange={handleImportExcel}
                className="hidden"
              />
            </>
          ) : null}

          <Button
            variant="primary"
            size="sm"
            onClick={openCreateModal}
            icon={<Plus className="h-3.5 w-3.5" />}
            className="min-h-[44px] sm:min-h-[38px]"
          >
            Thêm tài khoản
          </Button>
        </div>
      </div>

      {/* Excel Import Summary */}
      {importError ? (
        <div
          role="alert"
          className="rounded-xl border border-accent/30 bg-accent-soft p-3 text-xs font-semibold text-accent"
        >
          {importError}
        </div>
      ) : null}

      {importResult ? (
        <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-stone-800">
          <div className="flex items-center gap-2 font-bold text-emerald-900">
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
            <span>Kết quả nhập danh sách Excel:</span>
          </div>
          <div className="flex flex-wrap gap-3">
            <span>
              Tạo mới: <strong>{importResult.created}</strong>
            </span>
            <span>
              Cập nhật: <strong>{importResult.updated}</strong>
            </span>
            <span>
              Bỏ qua: <strong>{importResult.skipped}</strong>
            </span>
          </div>
          {importResult.errors.length > 0 ? (
            <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-accent">
              {importResult.errors.slice(0, 8).map((err, i) => (
                <li key={i}>
                  {err.row ? `Dòng ${err.row}: ` : ""}
                  {err.email ? `${err.email} — ` : ""}
                  {err.message ?? err.error ?? "Lỗi dữ liệu"}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {/* Filters */}
      <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-stone-200 bg-surface-card p-3 sm:grid-cols-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm họ tên, email, SĐT..."
            className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-surface-warm pl-9 pr-3 text-xs text-stone-900 placeholder:text-stone-400 focus:border-accent focus:outline-none sm:min-h-[40px]"
          />
        </div>

        <select
          aria-label="Lọc theo thôn buôn"
          value={villageFilter}
          onChange={(e) => setVillageFilter(e.target.value)}
          className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-xs font-semibold text-stone-800 focus:border-accent focus:outline-none sm:min-h-[40px]"
        >
          <option value="ALL">Tất cả 20 thôn, buôn</option>
          {EA_SUP_VILLAGES.map((v) => (
            <option key={v.code} value={v.code}>
              {v.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Lọc theo khối cơ sở"
          value={orgFilter}
          onChange={(e) => setOrgFilter(e.target.value)}
          className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-xs font-semibold text-stone-800 focus:border-accent focus:outline-none sm:min-h-[40px]"
        >
          {isExecutive ? <option value="ALL">Tất cả 05 khối</option> : null}
          {availableOrgs.map((o) => (
            <option key={o.code} value={o.code}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      {/* User List */}
      <StateContainer
        loading={loading}
        error={error}
        empty={!loading && !error && filteredUsers.length === 0}
        emptyTitle="Chưa có tài khoản cơ sở nào phù hợp"
        emptyDescription="Thêm tài khoản mới hoặc nhập danh sách từ file Excel mẫu."
        onRetry={fetchUsers}
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredUsers.map((u) => (
            <div
              key={u.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-stone-200 bg-surface-card p-3.5"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-stone-900">
                    {u.name}
                  </h3>
                  <Badge tone={u.isActive ? "neutral" : "accent"}>
                    {u.isActive ? "Đang hoạt động" : "Đã khóa"}
                  </Badge>
                </div>
                <p className="text-xs font-semibold text-accent">
                  {u.villageName || getVillageName(u.villageCode) || "—"} ·{" "}
                  {getGrassrootsOrgLabel(u.orgCode) || u.orgCode}
                </p>
                <p className="text-xs text-stone-600">{u.position}</p>
                <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-stone-500">
                  <span>{u.email}</span>
                  {u.phone ? <span>SĐT: {u.phone}</span> : null}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-stone-100 pt-2.5">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => openEditModal(u)}
                  icon={<Edit3 className="h-3.5 w-3.5" />}
                  className="min-h-[44px] sm:min-h-[36px]"
                >
                  Sửa
                </Button>
                <Button
                  variant={u.isActive ? "danger" : "secondary"}
                  size="sm"
                  onClick={() => handleToggleActive(u)}
                  icon={
                    u.isActive ? (
                      <Lock className="h-3.5 w-3.5" />
                    ) : (
                      <Unlock className="h-3.5 w-3.5" />
                    )
                  }
                  className="min-h-[44px] sm:min-h-[36px]"
                >
                  {u.isActive ? "Khóa" : "Mở khóa"}
                </Button>
              </div>
            </div>
          ))}
        </div>
      </StateContainer>

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingUser ? "Cập nhật tài khoản cơ sở" : "Thêm tài khoản cơ sở"
        }
        subtitle="Tài khoản đại diện thôn/buôn chỉ truy cập Cổng cơ sở"
      >
        <form onSubmit={handleSaveUser} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-stone-800">
              Họ và tên <span className="text-accent">*</span>
            </label>
            <input
              type="text"
              required
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="VD: Nguyễn Văn A"
              className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-xs text-stone-900 focus:border-accent focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-800">
                Email đăng nhập <span className="text-accent">*</span>
              </label>
              <input
                type="email"
                required
                value={formEmail}
                onChange={(e) => setFormEmail(e.target.value)}
                placeholder="thon1.nongdan@easupso.com"
                className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-xs text-stone-900 focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-stone-800">
                Số điện thoại
              </label>
              <input
                type="tel"
                value={formPhone}
                onChange={(e) => setFormPhone(e.target.value)}
                placeholder="09xxxxxxxx"
                className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-xs text-stone-900 focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-800">
                Thôn / Buôn
              </label>
              <select
                value={formVillageCode}
                onChange={(e) => setFormVillageCode(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-xs font-semibold text-stone-900 focus:border-accent focus:outline-none"
              >
                {EA_SUP_VILLAGES.map((v) => (
                  <option key={v.code} value={v.code}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-stone-800">
                Khối cơ sở
              </label>
              <select
                value={formOrgCode}
                onChange={(e) => {
                  const code = e.target.value;
                  setFormOrgCode(code);
                  const found = GRASSROOTS_ORGS.find((o) => o.code === code);
                  if (found && !editingUser) {
                    setFormPosition(found.repTitle);
                  }
                }}
                className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-xs font-semibold text-stone-900 focus:border-accent focus:outline-none"
              >
                {availableOrgs.map((o) => (
                  <option key={o.code} value={o.code}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-800">
                Chức danh
              </label>
              <input
                type="text"
                value={formPosition}
                onChange={(e) => setFormPosition(e.target.value)}
                placeholder="Chi hội trưởng..."
                className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-xs text-stone-900 focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-stone-800">
                {editingUser ? "Mật khẩu mới (nếu đổi)" : "Mật khẩu (mặc định EaSup@2026)"}
              </label>
              <input
                type="password"
                value={formPassword}
                onChange={(e) => setFormPassword(e.target.value)}
                placeholder={editingUser ? "Để trống nếu giữ nguyên" : "EaSup@2026"}
                className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-xs text-stone-900 focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          {formError ? (
            <p
              role="alert"
              className="rounded-lg border border-accent/25 bg-accent-soft px-3 py-2 text-xs font-semibold text-accent"
            >
              {formError}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 border-t border-stone-200 pt-3 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
              disabled={saving}
              className="min-h-[44px] w-full sm:w-auto"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={saving}
              className="min-h-[44px] w-full sm:w-auto"
            >
              {editingUser ? "Lưu thay đổi" : "Tạo tài khoản"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
