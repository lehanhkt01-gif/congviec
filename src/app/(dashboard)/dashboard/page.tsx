"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Calendar,
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  PlusCircle,
  User,
} from "lucide-react";
import type {
  DashboardMode,
  DashboardResponse,
  ReportPeriod,
  Role,
  StaffProgressItem,
} from "@/components/types";
import { getTodayVietnamISO } from "@/components/utils/time";
import { Button } from "@/components/ui/Button";
import { KpiCardsBlock } from "@/components/dashboard/KpiCardsBlock";
import { StaffProgressBlock } from "@/components/dashboard/StaffProgressBlock";
import { WorkloadHeatmapBlock } from "@/components/dashboard/WorkloadHeatmapBlock";
import { HourBreakdownBlock } from "@/components/dashboard/HourBreakdownBlock";
import { OverdueRadarBlock } from "@/components/dashboard/OverdueRadarBlock";
import { BatchAndFutureBlock } from "@/components/dashboard/BatchAndFutureBlock";
import { StaffDrilldownModal } from "@/components/dashboard/StaffDrilldownModal";

const PERIOD_OPTIONS: { value: ReportPeriod; label: string }[] = [
  { value: "day", label: "Hôm nay" },
  { value: "week", label: "Tuần này" },
  { value: "month", label: "Tháng này" },
  { value: "year", label: "Năm nay" },
  { value: "custom", label: "Tùy chọn" },
];

const VIEW_MODE_STORAGE_KEY = "easup_view_mode";
const PERIOD_STORAGE_KEY = "easup_report_period";
const FROM_DATE_STORAGE_KEY = "easup_report_from";
const TO_DATE_STORAGE_KEY = "easup_report_to";

const VALID_PERIODS = new Set<ReportPeriod>([
  "day",
  "week",
  "month",
  "year",
  "custom",
]);

export default function DashboardPage() {
  const [role, setRole] = useState<Role>("STAFF");
  const [mode, setMode] = useState<DashboardMode>("personal");
  const [modeReady, setModeReady] = useState<boolean>(false);
  const [period, setPeriod] = useState<ReportPeriod>("month");
  const [fromDate, setFromDate] = useState<string>(() => getTodayVietnamISO());
  const [toDate, setToDate] = useState<string>(() => getTodayVietnamISO());

  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [drilldownStaff, setDrilldownStaff] =
    useState<StaffProgressItem | null>(null);
  const [mobileExportOpen, setMobileExportOpen] = useState(false);
  const [mobileStaffTab, setMobileStaffTab] = useState<"progress" | "heatmap">(
    "progress"
  );
  const [selectedStaffIds, setSelectedStaffIds] = useState<string[] | null>(
    null
  );
  const [staffFilterOpen, setStaffFilterOpen] = useState(false);

  useEffect(() => {
    try {
      const savedMode = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
      if (savedMode === "agency" || savedMode === "personal") {
        setMode(savedMode);
      }
      const savedPeriod = window.localStorage.getItem(
        PERIOD_STORAGE_KEY
      ) as ReportPeriod | null;
      if (savedPeriod && VALID_PERIODS.has(savedPeriod)) {
        setPeriod(savedPeriod);
      }
      const savedFrom = window.localStorage.getItem(FROM_DATE_STORAGE_KEY);
      if (savedFrom) setFromDate(savedFrom);
      const savedTo = window.localStorage.getItem(TO_DATE_STORAGE_KEY);
      if (savedTo) setToDate(savedTo);
    } catch {
      // Ignore storage access errors
    } finally {
      setModeReady(true);
    }

    fetch("/api/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (payload?.user?.role) {
          setRole(payload.user.role as Role);
        }
      })
      .catch(() => {});
  }, []);

  function handleModeChange(nextMode: DashboardMode) {
    setMode(nextMode);
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, nextMode);
    } catch {
      // Ignore storage access errors
    }
  }

  function handlePeriodChange(nextPeriod: ReportPeriod) {
    setPeriod(nextPeriod);
    try {
      window.localStorage.setItem(PERIOD_STORAGE_KEY, nextPeriod);
    } catch {
      // Ignore storage access errors
    }
  }

  function handleFromDateChange(nextFrom: string) {
    setFromDate(nextFrom);
    try {
      window.localStorage.setItem(FROM_DATE_STORAGE_KEY, nextFrom);
    } catch {
      // Ignore storage access errors
    }
  }

  function handleToDateChange(nextTo: string) {
    setToDate(nextTo);
    try {
      window.localStorage.setItem(TO_DATE_STORAGE_KEY, nextTo);
    } catch {
      // Ignore storage access errors
    }
  }

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ mode, period });
      if (period === "custom") {
        params.set("from", fromDate);
        params.set("to", toDate);
      }
      if (mode === "agency" && selectedStaffIds !== null) {
        params.set(
          "assigneeIds",
          selectedStaffIds.length > 0 ? selectedStaffIds.join(",") : "none"
        );
      }
      const res = await fetch(`/api/dashboard?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(
          err?.error ?? "Không thể tải dữ liệu bảng điều khiển."
        );
      }
      const json = (await res.json()) as DashboardResponse;
      setData(json);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Lỗi kết nối khi tải bảng điều khiển."
      );
    } finally {
      setLoading(false);
    }
  }, [mode, period, fromDate, toDate, selectedStaffIds]);

  useEffect(() => {
    if (!modeReady) return;
    fetchDashboard();
  }, [fetchDashboard, modeReady]);

  const isGuest = role === "GUEST";

  const allStaffList =
    data?.staffOptions ??
    (data?.staffProgress ?? []).map((s) => ({ id: s.userId, name: s.name }));
  const filteredStaffProgress =
    selectedStaffIds === null
      ? data?.staffProgress
      : (data?.staffProgress ?? []).filter((s) =>
          selectedStaffIds.includes(s.userId)
        );
  const filteredWorkloadHeatmap =
    selectedStaffIds === null
      ? data?.workloadHeatmap
      : (data?.workloadHeatmap ?? []).filter((w) =>
          selectedStaffIds.includes(w.userId)
        );

  function toggleStaffSelection(userId: string) {
    const allIds = allStaffList.map((s) => s.id);
    const current = selectedStaffIds === null ? allIds : selectedStaffIds;
    const exists = current.includes(userId);
    const next = exists
      ? current.filter((id) => id !== userId)
      : [...current, userId];
    setSelectedStaffIds(next.length === allIds.length ? null : next);
  }

  function buildExportUrl(type: "docx" | "xlsx") {
    const params = new URLSearchParams({ mode, period });
    if (period === "custom") {
      params.set("from", fromDate);
      params.set("to", toDate);
    }
    return `/api/reports/${type}?${params.toString()}`;
  }

  return (
    <div className="space-y-4 overflow-x-hidden sm:space-y-5">
      {/* Top Control Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-stone-200 bg-surface-card p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <div className="min-w-0">
          <h1 className="text-base font-extrabold tracking-tight text-stone-900 sm:text-xl">
            Bảng điều khiển Công việc &amp; KPI
          </h1>
          <p className="text-xs text-stone-600">
            {data?.range?.label
              ? `Kỳ báo cáo: ${data.range.label}`
              : "Theo dõi tiến độ thời gian thực"}
          </p>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
          {/* 2-mode switcher */}
          <div
            role="group"
            aria-label="Chế độ xem"
            className="grid w-full grid-cols-2 rounded-lg border border-stone-200 bg-surface-muted p-0.5 sm:inline-flex sm:w-auto"
          >
            <button
              type="button"
              onClick={() => handleModeChange("agency")}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:min-h-[36px] ${
                mode === "agency"
                  ? "bg-accent text-white shadow-sm"
                  : "text-stone-700 hover:text-stone-900"
              }`}
            >
              <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Toàn cơ quan</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeChange("personal")}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:min-h-[36px] ${
                mode === "personal"
                  ? "bg-accent text-white shadow-sm"
                  : "text-stone-700 hover:text-stone-900"
              }`}
            >
              <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Cá nhân</span>
            </button>
          </div>

          {!isGuest ? (
            <Link href="/tasks/new" className="hidden sm:inline-block">
              <Button
                variant="primary"
                size="sm"
                icon={<PlusCircle className="h-3.5 w-3.5" />}
              >
                Thêm việc
              </Button>
            </Link>
          ) : null}
        </div>
      </div>

      {/* Period Filter & Quick Export Bar */}
      <div className="space-y-3 rounded-xl border border-stone-200 bg-surface-card p-3 sm:p-3.5">
        <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {/* Single Dropdown for Report Period */}
            <div className="relative flex items-center">
              <Calendar
                className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-stone-500"
                aria-hidden="true"
              />
              <select
                aria-label="Chọn kỳ báo cáo"
                value={period}
                onChange={(e) =>
                  handlePeriodChange(e.target.value as ReportPeriod)
                }
                className="min-h-[38px] appearance-none rounded-lg border border-stone-300 bg-surface-card pl-8 pr-8 text-xs font-semibold text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              >
                {PERIOD_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-stone-500"
                aria-hidden="true"
              />
            </div>

            {/* Checkbox Toggle Button: "Cán bộ" (tick to show staff list) */}
            {allStaffList.length > 0 ? (
              <label
                className={`inline-flex min-h-[38px] cursor-pointer select-none items-center gap-2 rounded-lg border px-3 py-1 text-xs font-semibold transition-colors ${
                  staffFilterOpen || selectedStaffIds !== null
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-stone-300 bg-surface-card text-stone-800 hover:bg-surface-muted"
                }`}
              >
                <input
                  type="checkbox"
                  checked={staffFilterOpen}
                  onChange={(e) => setStaffFilterOpen(e.target.checked)}
                  className="h-4 w-4 shrink-0 accent-accent"
                />
                <span>
                  Cán bộ
                  {selectedStaffIds !== null
                    ? ` (${selectedStaffIds.length}/${allStaffList.length})`
                    : ""}
                </span>
              </label>
            ) : null}
          </div>

          {/* Export buttons: strictly hidden for GUEST */}
          {!isGuest ? (
            <>
              {/* Mobile Export Dropdown */}
              <div className="relative md:hidden">
                <button
                  type="button"
                  onClick={() => setMobileExportOpen((prev) => !prev)}
                  aria-expanded={mobileExportOpen}
                  className="flex min-h-[42px] w-full items-center justify-between gap-2 rounded-lg border border-stone-300 bg-surface-card px-3.5 py-2 text-xs font-semibold text-stone-800 transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <span className="inline-flex items-center gap-2">
                    <Download className="h-4 w-4 text-accent" />
                    <span>Xuất báo cáo (.docx / .xlsx)</span>
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-stone-500 transition-transform ${
                      mobileExportOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {mobileExportOpen ? (
                  <div className="mt-1.5 grid grid-cols-2 gap-2 rounded-lg border border-stone-200 bg-surface-warm p-2">
                    <a
                      href={buildExportUrl("docx")}
                      onClick={() => setMobileExportOpen(false)}
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md border border-stone-300 bg-surface-card px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-surface-muted"
                    >
                      <FileText className="h-3.5 w-3.5 text-accent" />
                      <span>Xuất .docx</span>
                    </a>
                    <a
                      href={buildExportUrl("xlsx")}
                      onClick={() => setMobileExportOpen(false)}
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md border border-stone-300 bg-surface-card px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-surface-muted"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5 text-accent" />
                      <span>Xuất .xlsx KPI</span>
                    </a>
                  </div>
                ) : null}
              </div>

              {/* Desktop Export Buttons */}
              <div className="hidden shrink-0 items-center gap-2 md:flex">
                <a
                  href={buildExportUrl("docx")}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-stone-300 bg-surface-card px-3 py-1.5 text-xs font-semibold text-stone-800 transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <FileText className="h-3.5 w-3.5 text-accent" />
                  <span>Xuất .docx</span>
                  <Download className="h-3 w-3 text-stone-400" />
                </a>
                <a
                  href={buildExportUrl("xlsx")}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-stone-300 bg-surface-card px-3 py-1.5 text-xs font-semibold text-stone-800 transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-accent" />
                  <span>Xuất .xlsx KPI</span>
                  <Download className="h-3 w-3 text-stone-400" />
                </a>
              </div>
            </>
          ) : null}
        </div>

        {/* Custom Date Range Row (never overlaps tabs) */}
        {period === "custom" ? (
          <div className="flex flex-wrap items-center gap-2 border-t border-stone-200 pt-2.5">
            <span className="text-xs font-semibold text-stone-600">
              Khoảng ngày:
            </span>
            <input
              type="date"
              aria-label="Từ ngày"
              value={fromDate}
              onChange={(e) => handleFromDateChange(e.target.value)}
              className="min-h-[38px] flex-1 rounded-lg border border-stone-300 bg-surface-card px-2.5 text-xs text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 sm:flex-none"
            />
            <span className="text-xs text-stone-500">đến</span>
            <input
              type="date"
              aria-label="Đến ngày"
              value={toDate}
              onChange={(e) => handleToDateChange(e.target.value)}
              className="min-h-[38px] flex-1 rounded-lg border border-stone-300 bg-surface-card px-2.5 text-xs text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 sm:flex-none"
            />
          </div>
        ) : null}

        {/* Expandable Staff Checkbox Filter Panel */}
        {staffFilterOpen && allStaffList.length > 0 ? (
          <div className="rounded-lg border border-stone-200 bg-surface-warm p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-stone-800">
                Chọn cán bộ hiển thị trên Tiến độ &amp; Nhiệt tải
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedStaffIds(null)}
                  className="rounded px-2 py-1 text-[11px] font-semibold text-accent hover:bg-accent-soft"
                >
                  Chọn tất cả
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedStaffIds([])}
                  className="rounded px-2 py-1 text-[11px] font-semibold text-stone-600 hover:bg-stone-200"
                >
                  Bỏ chọn hết
                </button>
                <button
                  type="button"
                  onClick={() => setStaffFilterOpen(false)}
                  className="rounded border border-stone-300 bg-surface-card px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:bg-surface-muted"
                >
                  Xong
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
              {allStaffList.map((staff) => {
                const checked =
                  selectedStaffIds === null ||
                  selectedStaffIds.includes(staff.id);
                return (
                  <label
                    key={staff.id}
                    className={`flex min-h-[38px] cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                      checked
                        ? "border-accent/40 bg-surface-card"
                        : "border-stone-200 bg-surface-muted/60 text-stone-500"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleStaffSelection(staff.id)}
                      className="h-4 w-4 shrink-0 accent-accent"
                    />
                    <span className="truncate font-semibold text-stone-900">
                      {staff.name}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>

      {/* Block 1: KPI Cards */}
      <KpiCardsBlock
        data={data?.kpiSummary}
        loading={loading}
        error={error}
        onRetry={fetchDashboard}
      />

      {/* Blocks 2 & 3: Staff Progress + Workload Heatmap */}
      {/* Mobile Quick Tab Switcher */}
      <div className="space-y-3 md:hidden">
        <div
          role="tablist"
          aria-label="Chuyển đổi Tiến độ và Nhiệt tải"
          className="grid grid-cols-2 rounded-xl border border-stone-200 bg-surface-card p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileStaffTab === "progress"}
            onClick={() => setMobileStaffTab("progress")}
            className={`min-h-[40px] rounded-lg px-3 text-xs font-bold transition-colors ${
              mobileStaffTab === "progress"
                ? "bg-accent text-white"
                : "text-stone-700 hover:bg-surface-muted"
            }`}
          >
            Tiến độ
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileStaffTab === "heatmap"}
            onClick={() => setMobileStaffTab("heatmap")}
            className={`min-h-[40px] rounded-lg px-3 text-xs font-bold transition-colors ${
              mobileStaffTab === "heatmap"
                ? "bg-accent text-white"
                : "text-stone-700 hover:bg-surface-muted"
            }`}
          >
            Nhiệt tải
          </button>
        </div>

        {mobileStaffTab === "progress" ? (
          <StaffProgressBlock
            items={filteredStaffProgress}
            loading={loading}
            error={error}
            onRetry={fetchDashboard}
            onDrillDown={(staff) => setDrilldownStaff(staff)}
          />
        ) : (
          <WorkloadHeatmapBlock
            items={filteredWorkloadHeatmap}
            loading={loading}
            error={error}
            onRetry={fetchDashboard}
          />
        )}
      </div>

      {/* Mobile: Hour Breakdown + Overdue Radar */}
      <div className="space-y-5 md:hidden">
        <HourBreakdownBlock
          data={data?.hourBreakdown}
          loading={loading}
          error={error}
          onRetry={fetchDashboard}
        />
        <OverdueRadarBlock
          items={data?.overdueRadar}
          loading={loading}
          error={error}
          onRetry={fetchDashboard}
        />
      </div>

      {/* Desktop 2-Column Masonry Stack (eliminates vertical gap under WorkloadHeatmapBlock) */}
      <div className="hidden items-start gap-5 md:grid md:grid-cols-1 lg:grid-cols-2">
        <div className="space-y-5">
          <StaffProgressBlock
            items={filteredStaffProgress}
            loading={loading}
            error={error}
            onRetry={fetchDashboard}
            onDrillDown={(staff) => setDrilldownStaff(staff)}
          />
          <HourBreakdownBlock
            data={data?.hourBreakdown}
            loading={loading}
            error={error}
            onRetry={fetchDashboard}
          />
        </div>
        <div className="space-y-5">
          <WorkloadHeatmapBlock
            items={filteredWorkloadHeatmap}
            loading={loading}
            error={error}
            onRetry={fetchDashboard}
          />
          <OverdueRadarBlock
            items={data?.overdueRadar}
            loading={loading}
            error={error}
            onRetry={fetchDashboard}
          />
        </div>
      </div>

      {/* Block 6: Batch Approve (EXECUTIVE/DEPUTY) + Future Tasks */}
      <BatchAndFutureBlock
        role={role}
        pendingReviewTasks={data?.pendingReviewTasks}
        futureTasks={data?.futureTasks}
        loading={loading}
        error={error}
        onRetry={fetchDashboard}
        onBatchApproved={fetchDashboard}
      />

      {/* 1-Tap Staff Drill-down Modal */}
      <StaffDrilldownModal
        staff={drilldownStaff}
        period={period}
        from={fromDate}
        to={toDate}
        onClose={() => setDrilldownStaff(null)}
      />
    </div>
  );
}
