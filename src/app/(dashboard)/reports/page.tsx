"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Filter,
} from "lucide-react";
import type {
  DashboardMode,
  ReportPeriod,
  Role,
  UserProfile,
} from "@/components/types";
import { ORG_OPTIONS } from "@/components/staff/staff-constants";
import { getTodayVietnamISO } from "@/components/utils/time";
import { Button } from "@/components/ui/Button";
import { StateContainer } from "@/components/ui/StateContainer";

const PERIODS: { value: ReportPeriod; label: string; desc: string }[] = [
  { value: "day", label: "Báo cáo Ngày", desc: "Trong ngày hiện tại (UTC+7)" },
  { value: "week", label: "Báo cáo Tuần", desc: "Từ Thứ 2 đến Chủ nhật" },
  { value: "month", label: "Báo cáo Tháng", desc: "Tháng dương lịch hiện tại" },
  { value: "year", label: "Báo cáo Năm", desc: "Cả năm công tác hiện tại" },
  {
    value: "party_15",
    label: "Kỳ Đảng ủy (15)",
    desc: "Từ ngày 15 tháng trước đến ngày 15 tháng này",
  },
  {
    value: "mttq_13",
    label: "Kỳ MTTQ tỉnh (13)",
    desc: "Từ ngày 13 tháng trước đến ngày 12 tháng này",
  },
  {
    value: "ccb_10",
    label: "Kỳ Hội CCB (10)",
    desc: "Chốt số liệu ngày 10 hàng tháng",
  },
  {
    value: "custom",
    label: "Khoảng thời gian tùy chọn",
    desc: "Chọn ngày bắt đầu và kết thúc",
  },
];

export default function ReportsPage() {
  const [role, setRole] = useState<Role>("STAFF");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [mode, setMode] = useState<DashboardMode>("agency");
  const [period, setPeriod] = useState<ReportPeriod>("month");
  const [fromDate, setFromDate] = useState(() => getTodayVietnamISO());
  const [toDate, setToDate] = useState(() => getTodayVietnamISO());

  const [staffList, setStaffList] = useState<UserProfile[]>([]);
  const [selectedStaffIds, setSelectedStaffIds] = useState<string[] | null>(
    null
  );
  const [staffDropdownOpen, setStaffDropdownOpen] = useState(false);

  async function loadMe() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/me", { cache: "no-store" });
      if (!res.ok) throw new Error("Không thể xác thực người dùng.");
      const data = await res.json();
      if (data?.user?.role) {
        setRole(data.user.role as Role);
        if (
          data.user.role === "STAFF" &&
          !data.user.permissions?.canExportReport
        ) {
          setMode("personal");
        }
        if (data.user.role !== "GUEST") {
          fetch("/api/users", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((uJson) => {
              if (Array.isArray(uJson?.users)) {
                setStaffList(
                  uJson.users.filter((u: UserProfile) => u.role !== "GUEST")
                );
              }
            })
            .catch(() => {});
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lỗi tải thông tin.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMe();
  }, []);

  function toggleStaffSelection(userId: string) {
    const allIds = staffList.map((s) => s.id);
    const current = selectedStaffIds === null ? allIds : selectedStaffIds;
    const exists = current.includes(userId);
    const next = exists
      ? current.filter((id) => id !== userId)
      : [...current, userId];
    setSelectedStaffIds(next.length === allIds.length ? null : next);
  }

  function selectOrgGroup(orgCode: string) {
    const groupIds = staffList
      .filter((s) => (s.orgCode ?? "MTTQ") === orgCode)
      .map((s) => s.id);
    setSelectedStaffIds(groupIds);
  }

  function buildUrl(format: "docx" | "xlsx") {
    const params = new URLSearchParams({ mode, period });
    if (period === "custom") {
      params.set("from", fromDate);
      params.set("to", toDate);
    }
    if (
      mode === "agency" &&
      selectedStaffIds !== null &&
      selectedStaffIds.length > 0
    ) {
      params.set("assigneeIds", selectedStaffIds.join(","));
    }
    return `/api/reports/${format}?${params.toString()}`;
  }

  const isGuest = role === "GUEST";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-extrabold tracking-tight text-stone-900">
          Trung tâm Xuất Báo cáo
        </h1>
        <p className="text-xs text-stone-600">
          Xuất báo cáo hành chính (.docx NĐ 30/2020) và bảng điểm KPI (.xlsx
          05-HD/TU &amp; NĐ 335/2025)
        </p>
      </div>

      <StateContainer loading={loading} error={error} onRetry={loadMe}>
        {isGuest ? (
          <div className="rounded-xl border border-accent/30 bg-accent-soft p-6 text-center">
            <Eye className="mx-auto h-8 w-8 text-accent" aria-hidden="true" />
            <h2 className="mt-2 text-base font-bold text-stone-900">
              Chế độ Khách (Read-only 100%)
            </h2>
            <p className="mt-1 text-xs text-stone-700">
              Tài khoản Khách không được phép xuất báo cáo nội bộ nhạy cảm.
            </p>
            <div className="mt-4">
              <Link href="/dashboard">
                <Button variant="secondary" size="sm">
                  Quay lại Tổng quan
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Configuration */}
            <section className="rounded-xl border border-stone-200 bg-surface-card p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-bold text-stone-900">
                  1. Chọn phạm vi &amp; kỳ báo cáo
                </h2>

                <div className="flex flex-wrap items-center gap-2">
                  {mode === "agency" && staffList.length > 0 ? (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setStaffDropdownOpen((prev) => !prev)}
                        aria-expanded={staffDropdownOpen}
                        className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold transition-colors ${
                          selectedStaffIds !== null
                            ? "border-accent bg-accent-soft text-accent"
                            : "border-stone-300 bg-surface-card text-stone-800 hover:bg-surface-muted"
                        }`}
                      >
                        <Filter className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          Lọc cán bộ / Nhóm (
                          {selectedStaffIds === null
                            ? `Tất cả ${staffList.length}`
                            : `${selectedStaffIds.length}/${staffList.length}`}
                          )
                        </span>
                        <ChevronDown
                          className={`h-3.5 w-3.5 transition-transform ${
                            staffDropdownOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>

                      {staffDropdownOpen ? (
                        <div className="absolute right-0 z-30 mt-1.5 w-80 max-w-[90vw] rounded-xl border border-stone-200 bg-surface-card p-3 shadow-lg">
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-stone-800">
                              Chọn cán bộ / nhóm xuất báo cáo
                            </span>
                            <button
                              type="button"
                              onClick={() => setStaffDropdownOpen(false)}
                              className="rounded border border-stone-300 px-2 py-0.5 text-[11px] font-semibold text-stone-700 hover:bg-surface-muted"
                            >
                              Đóng
                            </button>
                          </div>

                          <div className="mb-2 flex flex-wrap gap-1 border-b border-stone-100 pb-2">
                            <button
                              type="button"
                              onClick={() => setSelectedStaffIds(null)}
                              className="rounded bg-stone-900 px-2 py-1 text-[11px] font-semibold text-white"
                            >
                              Tất cả
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedStaffIds([])}
                              className="rounded bg-surface-muted px-2 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-200"
                            >
                              Bỏ chọn
                            </button>
                            {ORG_OPTIONS.map((org) => {
                              const count = staffList.filter(
                                (s) => (s.orgCode ?? "MTTQ") === org.value
                              ).length;
                              if (count === 0) return null;
                              return (
                                <button
                                  key={org.value}
                                  type="button"
                                  onClick={() => selectOrgGroup(org.value)}
                                  className="rounded border border-stone-200 bg-surface-warm px-2 py-1 text-[11px] font-semibold text-stone-700 hover:border-accent hover:text-accent"
                                >
                                  {org.shortLabel} ({count})
                                </button>
                              );
                            })}
                          </div>

                          <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
                            {staffList.map((staff) => {
                              const checked =
                                selectedStaffIds === null ||
                                selectedStaffIds.includes(staff.id);
                              return (
                                <label
                                  key={staff.id}
                                  className="flex min-h-[34px] cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-xs hover:bg-surface-warm"
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() =>
                                      toggleStaffSelection(staff.id)
                                    }
                                    className="h-4 w-4 shrink-0 accent-accent"
                                  />
                                  <span className="truncate font-medium text-stone-900">
                                    {staff.name}
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="inline-flex rounded-lg border border-stone-200 bg-surface-muted p-0.5">
                    <button
                      type="button"
                      onClick={() => setMode("agency")}
                      className={`min-h-[34px] rounded-md px-3 text-xs font-bold transition-colors ${
                        mode === "agency"
                          ? "bg-accent text-white"
                          : "text-stone-700 hover:text-stone-900"
                      }`}
                    >
                      Toàn cơ quan
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode("personal")}
                      className={`min-h-[34px] rounded-md px-3 text-xs font-bold transition-colors ${
                        mode === "personal"
                          ? "bg-accent text-white"
                          : "text-stone-700 hover:text-stone-900"
                      }`}
                    >
                      Cá nhân
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {PERIODS.map((p) => {
                  const active = period === p.value;
                  return (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => setPeriod(p.value)}
                      className={`rounded-lg border p-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                        active
                          ? "border-accent bg-accent-soft/50"
                          : "border-stone-200 bg-surface-warm/60 hover:border-stone-400 hover:bg-surface-muted"
                      }`}
                    >
                      <p className="text-xs font-bold text-stone-900">
                        {p.label}
                      </p>
                      <p className="mt-0.5 text-[11px] text-stone-600">
                        {p.desc}
                      </p>
                    </button>
                  );
                })}
              </div>

              {period === "custom" ? (
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-stone-700">
                      Từ ngày
                    </label>
                    <input
                      type="date"
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                      className="min-h-[38px] rounded-lg border border-stone-300 bg-surface-card px-3 text-xs text-stone-900 focus:border-accent focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-stone-700">
                      Đến ngày
                    </label>
                    <input
                      type="date"
                      value={toDate}
                      onChange={(e) => setToDate(e.target.value)}
                      className="min-h-[38px] rounded-lg border border-stone-300 bg-surface-card px-3 text-xs text-stone-900 focus:border-accent focus:outline-none"
                    />
                  </div>
                </div>
              ) : null}
            </section>

            {/* Export Cards */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="flex flex-col justify-between rounded-xl border border-stone-200 bg-surface-card p-5">
                <div>
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-soft text-accent">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-stone-900">
                        Báo cáo Văn bản (.docx)
                      </h3>
                      <p className="text-[11px] text-stone-600">
                        Chuẩn Nghị định 30/2020/NĐ-CP
                      </p>
                    </div>
                  </div>
                  <ul className="mt-3 space-y-1 text-xs text-stone-600">
                    <li>- Định dạng đen trắng, phông Times New Roman 13pt</li>
                    <li>- Quốc hiệu &amp; địa danh XÃ EA SÚP xuống dòng riêng</li>
                    <li>- Gạch đầu dòng chuẩn dấu (-) và (+)</li>
                  </ul>
                </div>

                <div className="mt-4 pt-3 border-t border-stone-100">
                  <a
                    href={buildUrl("docx")}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-accent-hover active:bg-accent-active focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <Download className="h-4 w-4" />
                    <span>Tải về file .docx</span>
                  </a>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-xl border border-stone-200 bg-surface-card p-5">
                <div>
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface-muted text-stone-900">
                      <FileSpreadsheet className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-stone-900">
                        Bảng tổng hợp KPI (.xlsx)
                      </h3>
                      <p className="text-[11px] text-stone-600">
                        Liên thông 05-HD/TU &amp; NĐ 335/2025/NĐ-CP
                      </p>
                    </div>
                  </div>
                  <ul className="mt-3 space-y-1 text-xs text-stone-600">
                    <li>- Chi tiết điểm KPI từng cán bộ theo độ phức tạp</li>
                    <li>- Thống kê giờ sản phẩm vs giờ họp, tỷ lệ quá hạn</li>
                    <li>- Công thức tính trừ 25% khi trễ hạn minh bạch</li>
                  </ul>
                </div>

                <div className="mt-4 pt-3 border-t border-stone-100">
                  <a
                    href={buildUrl("xlsx")}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-stone-300 bg-surface-card px-4 py-2 text-sm font-semibold text-stone-900 transition-colors hover:bg-surface-muted active:bg-stone-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <Download className="h-4 w-4" />
                    <span>Tải về file .xlsx</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}
      </StateContainer>
    </div>
  );
}
