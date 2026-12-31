"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Building2,
  CheckCircle2,
  FileDown,
  Inbox,
  MapPin,
  Paperclip,
  Plus,
  Search,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { StateContainer } from "@/components/ui/StateContainer";
import { TaskSocialPanel } from "@/components/social/TaskSocialPanel";
import { GrassrootsTaskModal } from "@/components/grassroots/GrassrootsTaskModal";
import { GrassrootsAccountsTab } from "@/components/grassroots/GrassrootsAccountsTab";
import { GrassrootsPublicDashboard } from "@/components/public/GrassrootsPublicDashboard";
import {
  GRASSROOTS_STATUS_META,
  getTodayVietnamDateInput,
  type GrassrootsReportStatus,
  type GrassrootsSessionUser,
  type GrassrootsTaskItem,
} from "@/components/grassroots/grassroots-types";
import {
  EA_SUP_VILLAGES,
  GRASSROOTS_ORGS,
  getGrassrootsOrgLabel,
  getVillageName,
} from "@/lib/constants/villages";
import { formatVietnamDateTime } from "@/components/utils/time";

type VillageScopeTab = "overview" | "village" | "org";
type AgencyMainTab = "overview" | "tasks" | "accounts";
type TaskPeriodFilter =
  | "all"
  | "day"
  | "week"
  | "month"
  | "quarter"
  | "year"
  | "custom";

const PERIOD_FILTER_OPTIONS: Array<{
  value: TaskPeriodFilter;
  label: string;
}> = [
  { value: "all", label: "Tất cả thời gian" },
  { value: "day", label: "Ngày nay" },
  { value: "week", label: "Tuần" },
  { value: "month", label: "Tháng" },
  { value: "quarter", label: "Quý" },
  { value: "year", label: "Năm" },
  { value: "custom", label: "Tự chọn (từ ngày - đến ngày)" },
];

const STATUS_FILTER_OPTIONS: Array<{
  value: "ALL" | GrassrootsReportStatus;
  label: string;
}> = [
  { value: "ALL", label: "Tất cả" },
  { value: "SUBMITTED", label: "Mới gửi" },
  { value: "RECEIVED", label: "Đã tiếp nhận" },
  { value: "APPROVED", label: "Đạt" },
  { value: "NEEDS_INFO", label: "Cần bổ sung" },
];

export default function GrassrootsPage() {
  const [me, setMe] = useState<GrassrootsSessionUser | null>(null);
  const [loadingMe, setLoadingMe] = useState(true);

  const [agencyTab, setAgencyTab] = useState<AgencyMainTab>("overview");
  const [villageScope, setVillageScope] = useState<VillageScopeTab>("overview");

  const [villageFilter, setVillageFilter] = useState("ALL");
  const [orgFilter, setOrgFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | GrassrootsReportStatus
  >("ALL");
  const [periodFilter, setPeriodFilter] = useState<TaskPeriodFilter>("all");
  const [customFrom, setCustomFrom] = useState<string>(() =>
    getTodayVietnamDateInput()
  );
  const [customTo, setCustomTo] = useState<string>(() =>
    getTodayVietnamDateInput()
  );
  const [prefsHydrated, setPrefsHydrated] = useState(false);

  useEffect(() => {
    try {
      const savedAgencyTab = window.localStorage.getItem("grassroots_agencyTab");
      if (
        savedAgencyTab === "overview" ||
        savedAgencyTab === "tasks" ||
        savedAgencyTab === "accounts"
      ) {
        setAgencyTab(savedAgencyTab);
      }
      const savedVillageScope = window.localStorage.getItem(
        "grassroots_villageScope"
      );
      if (
        savedVillageScope === "overview" ||
        savedVillageScope === "village" ||
        savedVillageScope === "org"
      ) {
        setVillageScope(savedVillageScope);
      }
      const savedVillageFilter = window.localStorage.getItem(
        "grassroots_villageFilter"
      );
      if (savedVillageFilter) {
        setVillageFilter(savedVillageFilter);
      }
      const savedOrgFilter = window.localStorage.getItem("grassroots_orgFilter");
      if (savedOrgFilter) {
        setOrgFilter(savedOrgFilter);
      }
      const savedStatusFilter = window.localStorage.getItem(
        "grassroots_statusFilter"
      );
      if (
        savedStatusFilter === "ALL" ||
        savedStatusFilter === "SUBMITTED" ||
        savedStatusFilter === "RECEIVED" ||
        savedStatusFilter === "APPROVED" ||
        savedStatusFilter === "NEEDS_INFO"
      ) {
        setStatusFilter(savedStatusFilter);
      }
      const savedPeriodFilter = window.localStorage.getItem(
        "grassroots_periodFilter"
      );
      if (
        savedPeriodFilter === "all" ||
        savedPeriodFilter === "day" ||
        savedPeriodFilter === "week" ||
        savedPeriodFilter === "month" ||
        savedPeriodFilter === "quarter" ||
        savedPeriodFilter === "year" ||
        savedPeriodFilter === "custom"
      ) {
        setPeriodFilter(savedPeriodFilter);
      }
      const savedCustomFrom = window.localStorage.getItem(
        "grassroots_customFrom"
      );
      if (savedCustomFrom) {
        setCustomFrom(savedCustomFrom);
      }
      const savedCustomTo = window.localStorage.getItem("grassroots_customTo");
      if (savedCustomTo) {
        setCustomTo(savedCustomTo);
      }
    } catch {
      // Ignore storage access errors
    } finally {
      setPrefsHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!prefsHydrated) return;
    try {
      window.localStorage.setItem("grassroots_agencyTab", agencyTab);
      window.localStorage.setItem("grassroots_villageScope", villageScope);
      window.localStorage.setItem("grassroots_villageFilter", villageFilter);
      window.localStorage.setItem("grassroots_orgFilter", orgFilter);
      window.localStorage.setItem("grassroots_statusFilter", statusFilter);
      window.localStorage.setItem("grassroots_periodFilter", periodFilter);
      window.localStorage.setItem("grassroots_customFrom", customFrom);
      window.localStorage.setItem("grassroots_customTo", customTo);
    } catch {
      // Ignore storage access errors
    }
  }, [
    prefsHydrated,
    agencyTab,
    villageScope,
    villageFilter,
    orgFilter,
    statusFilter,
    periodFilter,
    customFrom,
    customTo,
  ]);
  const [search, setSearch] = useState("");

  const [tasks, setTasks] = useState<GrassrootsTaskItem[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(true);
  const [tasksError, setTasksError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);

  // One-tap review state
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [needsInfoTask, setNeedsInfoTask] =
    useState<GrassrootsTaskItem | null>(null);
  const [needsInfoNote, setNeedsInfoNote] = useState("");
  const [reviewError, setReviewError] = useState<string | null>(null);

  // Export .docx modal state
  const [exportOpen, setExportOpen] = useState(false);
  const [exportMode, setExportMode] = useState<"village" | "org">("village");
  const [exportVillageCode, setExportVillageCode] = useState<string>(
    EA_SUP_VILLAGES[0]?.code ?? "THON_1"
  );
  const [exportOrgCode, setExportOrgCode] = useState<string>("BAN_CTMT");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [focusedTaskId, setFocusedTaskId] = useState<string | null>(null);
  const [overviewRefreshKey, setOverviewRefreshKey] = useState(0);

  useEffect(() => {
    function syncFocusFromUrlOrEvent(taskId?: string | null) {
      const target =
        taskId ?? new URLSearchParams(window.location.search).get("taskId");
      if (!target) return;
      setFocusedTaskId(target);
      setAgencyTab("tasks");
      setVillageScope((prev) => (prev === "overview" ? "village" : prev));
    }

    syncFocusFromUrlOrEvent();
    const onFocusEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ taskId?: string }>).detail;
      if (detail?.taskId) {
        syncFocusFromUrlOrEvent(detail.taskId);
      }
    };
    window.addEventListener("easup:focus-task", onFocusEvent);
    return () => window.removeEventListener("easup:focus-task", onFocusEvent);
  }, []);

  useEffect(() => {
    if (!focusedTaskId || loadingTasks) return;
    const el = document.getElementById(`task-${focusedTaskId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [focusedTaskId, loadingTasks, tasks.length]);

  useEffect(() => {
    let cancelled = false;
    async function loadMe() {
      try {
        const res = await fetch("/api/me", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (!cancelled && data?.user) {
            setMe(data.user);
          }
        }
      } catch {
        // Handled by DashboardShell
      } finally {
        if (!cancelled) setLoadingMe(false);
      }
    }
    loadMe();
    return () => {
      cancelled = true;
    };
  }, []);

  const isVillageRep = (me?.role as string | undefined) === "VILLAGE_REP";
  const isGuest = me?.role === "GUEST";
  const isExecutive = me?.role === "EXECUTIVE";
  const isDeputy = me?.role === "DEPUTY";
  const canManageAccounts = isExecutive || isDeputy;

  const isCustomRangeInvalid =
    periodFilter === "custom" &&
    Boolean(customFrom && customTo && customFrom > customTo);

  const fetchTasks = useCallback(async () => {
    if (!me) return;
    if (periodFilter === "custom") {
      if (!customFrom || !customTo || customFrom > customTo) return;
    }
    setLoadingTasks(true);
    setTasksError(null);
    try {
      const params = new URLSearchParams();
      if (isVillageRep) {
        params.set("scope", villageScope === "org" ? "org" : "village");
      } else {
        params.set("scope", "all");
        if (villageFilter !== "ALL") params.set("villageCode", villageFilter);
        if (orgFilter !== "ALL") params.set("orgCode", orgFilter);
      }
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (periodFilter !== "all") {
        params.set("period", periodFilter);
        if (periodFilter === "custom") {
          params.set("from", customFrom);
          params.set("to", customTo);
        }
      }

      const res = await fetch(`/api/grassroots/tasks?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(
          err?.error ?? "Không thể tải danh sách báo cáo cơ sở."
        );
      }
      const data = await res.json();
      setTasks(Array.isArray(data?.tasks) ? data.tasks : []);
    } catch (err) {
      setTasksError(
        err instanceof Error ? err.message : "Lỗi kết nối khi tải dữ liệu."
      );
    } finally {
      setLoadingTasks(false);
    }
  }, [
    me,
    isVillageRep,
    villageScope,
    villageFilter,
    orgFilter,
    statusFilter,
    periodFilter,
    customFrom,
    customTo,
  ]);

  useEffect(() => {
    if (me && (isVillageRep || agencyTab === "tasks")) {
      fetchTasks();
    }
  }, [me, isVillageRep, agencyTab, fetchTasks]);

  async function submitReview(
    taskId: string,
    grassrootsStatus: "RECEIVED" | "APPROVED" | "NEEDS_INFO",
    reviewNote?: string
  ) {
    setReviewingId(taskId);
    setReviewError(null);
    try {
      const res = await fetch(`/api/grassroots/tasks/${taskId}/review`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          grassrootsStatus,
          reviewNote: reviewNote?.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error ?? "Không thể cập nhật trạng thái duyệt.");
      }

      setNeedsInfoTask(null);
      setNeedsInfoNote("");
      await fetchTasks();
    } catch (err) {
      setReviewError(
        err instanceof Error ? err.message : "Lỗi kết nối khi duyệt báo cáo."
      );
    } finally {
      setReviewingId(null);
    }
  }

  const filteredTasks = tasks.filter((t) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      t.title.toLowerCase().includes(q) ||
      (t.code ?? "").toLowerCase().includes(q) ||
      (t.description ?? "").toLowerCase().includes(q) ||
      (t.villageName ?? "").toLowerCase().includes(q) ||
      (t.author?.name ?? t.creator?.name ?? "").toLowerCase().includes(q)
    );
  });

  if (loadingMe) {
    return (
      <div className="space-y-3" aria-busy="true">
        <div className="h-20 animate-pulse rounded-xl bg-stone-200/70" />
        <div className="h-40 animate-pulse rounded-xl bg-stone-200/70" />
      </div>
    );
  }

  const myVillageLabel =
    me?.villageName || getVillageName(me?.villageCode) || "Thôn/Buôn";
  const myOrgLabel = getGrassrootsOrgLabel(me?.orgCode) || "Khối cơ sở";

  return (
    <div className="space-y-4 overflow-x-hidden">
      {/* Header Banner */}
      <div className="flex flex-col gap-3 rounded-xl border border-stone-200 bg-surface-card p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-sm font-extrabold uppercase tracking-tight text-stone-900 sm:text-base">
              {isVillageRep
                ? `${myVillageLabel} - ĐĂNG KÝ CÔNG VIỆC VÀ GỬI BÁO CÁO`
                : "Cổng Cơ sở (20 thôn, buôn)"}
            </h1>
            {isVillageRep ? (
              <Badge tone="accent">{myOrgLabel}</Badge>
            ) : null}
          </div>
          {!isVillageRep ? (
            <p className="text-xs text-stone-600">
              Tiếp nhận, theo dõi hoạt động và quản lý tài khoản 05 khối tại 20
              thôn, buôn xã Ea Súp.
            </p>
          ) : null}
        </div>

        {!isGuest && (isVillageRep || agencyTab !== "accounts") ? (
          <div className="grid w-full shrink-0 grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-row">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setExportError(null);
                if (isVillageRep) {
                  setExportMode(villageScope === "org" ? "org" : "village");
                  setExportVillageCode(
                    me?.villageCode ?? EA_SUP_VILLAGES[0]?.code ?? "THON_1"
                  );
                  setExportOrgCode(me?.orgCode ?? "BAN_CTMT");
                } else {
                  if (orgFilter !== "ALL" && villageFilter === "ALL") {
                    setExportMode("org");
                    setExportOrgCode(orgFilter);
                  } else {
                    setExportMode("village");
                    setExportVillageCode(
                      villageFilter !== "ALL"
                        ? villageFilter
                        : EA_SUP_VILLAGES[0]?.code ?? "THON_1"
                    );
                    setExportOrgCode(
                      orgFilter !== "ALL" ? orgFilter : "BAN_CTMT"
                    );
                  }
                }
                setExportOpen(true);
              }}
              icon={<FileDown className="h-3.5 w-3.5 shrink-0" />}
              className="min-h-[42px] w-full px-2.5 text-xs sm:w-auto sm:px-3.5"
            >
              Xuất Báo Cáo
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setCreateOpen(true)}
              icon={<Plus className="h-3.5 w-3.5 shrink-0" />}
              className="min-h-[42px] w-full px-2.5 text-xs sm:w-auto sm:px-3.5"
            >
              {isVillageRep ? "Công việc/Báo cáo" : "Giao việc"}
            </Button>
          </div>
        ) : null}
      </div>

      {/* Role-specific Tabs (Tổng quan stands FIRST before Báo cáo & Việc cơ sở) */}
      {isVillageRep ? (
        <div
          role="tablist"
          aria-label="Phạm vi xem việc cơ sở"
          className="grid grid-cols-3 gap-1.5 rounded-xl border border-stone-200 bg-surface-card p-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={villageScope === "overview"}
            onClick={() => setVillageScope("overview")}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              villageScope === "overview"
                ? "bg-accent text-white"
                : "text-stone-700 hover:bg-surface-muted"
            }`}
          >
            <BarChart3 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Tổng quan</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={villageScope === "village"}
            onClick={() => setVillageScope("village")}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              villageScope === "village"
                ? "bg-accent text-white"
                : "text-stone-700 hover:bg-surface-muted"
            }`}
          >
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Thôn/buôn mình</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={villageScope === "org"}
            onClick={() => setVillageScope("org")}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              villageScope === "org"
                ? "bg-accent text-white"
                : "text-stone-700 hover:bg-surface-muted"
            }`}
          >
            <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Toàn xã</span>
          </button>
        </div>
      ) : (
        <div
          role="tablist"
          aria-label="Chức năng cổng cơ sở"
          className={`grid gap-1.5 rounded-xl border border-stone-200 bg-surface-card p-1.5 sm:inline-flex ${
            canManageAccounts ? "grid-cols-3" : "grid-cols-2"
          }`}
        >
          <button
            type="button"
            role="tab"
            aria-selected={agencyTab === "overview"}
            onClick={() => setAgencyTab("overview")}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:min-h-[38px] sm:px-4 ${
              agencyTab === "overview"
                ? "bg-accent text-white"
                : "text-stone-700 hover:bg-surface-muted"
            }`}
          >
            <BarChart3 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Tổng quan</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={agencyTab === "tasks"}
            onClick={() => setAgencyTab("tasks")}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:min-h-[38px] sm:px-4 ${
              agencyTab === "tasks"
                ? "bg-accent text-white"
                : "text-stone-700 hover:bg-surface-muted"
            }`}
          >
            <Inbox className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Báo cáo &amp; Việc cơ sở</span>
          </button>

          {canManageAccounts ? (
            <button
              type="button"
              role="tab"
              aria-selected={agencyTab === "accounts"}
              onClick={() => setAgencyTab("accounts")}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:min-h-[38px] sm:px-4 ${
                agencyTab === "accounts"
                  ? "bg-accent text-white"
                  : "text-stone-700 hover:bg-surface-muted"
              }`}
            >
              <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Quản lý tài khoản cơ sở</span>
            </button>
          ) : null}
        </div>
      )}

      {/* Main Tab Content */}
      {(isVillageRep && villageScope === "overview") ||
      (!isVillageRep && agencyTab === "overview") ? (
        <GrassrootsPublicDashboard key={overviewRefreshKey} embedded />
      ) : !isVillageRep && agencyTab === "accounts" && me && canManageAccounts ? (
        <GrassrootsAccountsTab currentUser={me} />
      ) : (
        <>
          {/* Filters */}
          <div className="space-y-3 rounded-xl border border-stone-200 bg-surface-card p-3 sm:p-3.5">
            <div
              className={`grid grid-cols-1 gap-2.5 sm:grid-cols-2 ${
                isVillageRep ? "" : "lg:grid-cols-4"
              }`}
            >
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm tiêu đề, mã, người gửi..."
                  aria-label="Tìm kiếm báo cáo cơ sở"
                  className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-surface-warm pl-9 pr-3 text-xs text-stone-900 placeholder:text-stone-400 focus:border-accent focus:outline-none sm:min-h-[40px]"
                />
              </div>

              <select
                aria-label="Lọc theo thời gian"
                value={periodFilter}
                onChange={(e) => {
                  const next = e.target.value as TaskPeriodFilter;
                  setPeriodFilter(next);
                  if (next === "custom") {
                    const today = getTodayVietnamDateInput();
                    if (!customFrom) setCustomFrom(today);
                    if (!customTo) setCustomTo(today);
                  }
                }}
                className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-xs font-semibold text-stone-800 focus:border-accent focus:outline-none sm:min-h-[40px]"
              >
                {PERIOD_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              {!isVillageRep ? (
                <>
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
                    <option value="ALL">Tất cả 05 khối cơ sở</option>
                    {GRASSROOTS_ORGS.map((o) => (
                      <option key={o.code} value={o.code}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </>
              ) : null}
            </div>

            {periodFilter === "custom" ? (
              <div className="flex flex-col gap-2 rounded-lg border border-stone-200 bg-surface-warm p-2.5 sm:flex-row sm:items-center sm:gap-3">
                <div className="flex flex-1 items-center gap-2">
                  <label
                    htmlFor="grassroots-custom-from"
                    className="shrink-0 text-xs font-semibold text-stone-700"
                  >
                    Từ ngày
                  </label>
                  <input
                    id="grassroots-custom-from"
                    type="date"
                    value={customFrom}
                    max={customTo || undefined}
                    onChange={(e) => setCustomFrom(e.target.value)}
                    className="min-h-[40px] w-full rounded-lg border border-stone-300 bg-surface-card px-2.5 text-xs font-medium text-stone-900 focus:border-accent focus:outline-none sm:min-h-[36px]"
                  />
                </div>
                <div className="flex flex-1 items-center gap-2">
                  <label
                    htmlFor="grassroots-custom-to"
                    className="shrink-0 text-xs font-semibold text-stone-700"
                  >
                    Đến ngày
                  </label>
                  <input
                    id="grassroots-custom-to"
                    type="date"
                    value={customTo}
                    min={customFrom || undefined}
                    onChange={(e) => setCustomTo(e.target.value)}
                    className="min-h-[40px] w-full rounded-lg border border-stone-300 bg-surface-card px-2.5 text-xs font-medium text-stone-900 focus:border-accent focus:outline-none sm:min-h-[36px]"
                  />
                </div>
                {isCustomRangeInvalid ? (
                  <p className="text-[11px] font-semibold text-accent">
                    Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc.
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap pb-1 sm:flex-wrap sm:pb-0">
              {STATUS_FILTER_OPTIONS.map((st) => (
                <button
                  key={st.value}
                  type="button"
                  onClick={() => setStatusFilter(st.value)}
                  className={`min-h-[38px] shrink-0 rounded-lg px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:min-h-[34px] ${
                    statusFilter === st.value
                      ? "bg-stone-900 text-white"
                      : "bg-surface-muted text-stone-700 hover:bg-stone-200"
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          {reviewError ? (
            <div
              role="alert"
              className="rounded-xl border border-accent/30 bg-accent-soft p-3 text-xs font-semibold text-accent"
            >
              {reviewError}
            </div>
          ) : null}

          {/* Grassroots Task Cards */}
          <StateContainer
            loading={loadingTasks}
            error={tasksError}
            empty={!loadingTasks && !tasksError && filteredTasks.length === 0}
            emptyTitle="Chưa có báo cáo cơ sở nào"
            emptyDescription={
              isVillageRep
                ? "Bấm nút Đăng ký việc / Gửi báo cáo để gửi hoạt động mới của thôn/buôn."
                : "Thử thay đổi bộ lọc thôn/buôn, khối hoặc trạng thái để xem các báo cáo khác."
            }
            emptyAction={
              !isGuest ? (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setCreateOpen(true)}
                  icon={<Plus className="h-3.5 w-3.5" />}
                >
                  {isVillageRep ? "Công việc/Báo cáo" : "Giao việc"}
                </Button>
              ) : null
            }
            onRetry={fetchTasks}
          >
            <div className="space-y-3">
              {filteredTasks.map((task) => {
                const statusKey: GrassrootsReportStatus =
                  task.grassrootsStatus ?? "SUBMITTED";
                const statusMeta = GRASSROOTS_STATUS_META[statusKey];
                const villageLabel =
                  task.villageName || getVillageName(task.villageCode) || "—";
                const taskOrgCode =
                  task.orgCode ||
                  task.author?.orgCode ||
                  task.creator?.orgCode ||
                  null;
                const orgLabel =
                  getGrassrootsOrgLabel(taskOrgCode) || taskOrgCode || "Cơ sở";
                const authorName =
                  task.author?.name ||
                  task.creator?.name ||
                  task.assignee?.name ||
                  "Đại diện cơ sở";

                const canReviewTask =
                  !isVillageRep &&
                  !isGuest &&
                  (isExecutive ||
                    (isDeputy &&
                      (!taskOrgCode || taskOrgCode === me?.orgCode)));

                const attachments = Array.isArray(task.reportAttachments)
                  ? task.reportAttachments
                  : [];

                return (
                  <article
                    key={task.id}
                    id={`task-${task.id}`}
                    className={`rounded-xl border bg-surface-card p-3.5 transition-all sm:p-4 ${
                      focusedTaskId === task.id
                        ? "border-accent ring-2 ring-accent/30"
                        : "border-stone-200 hover:border-stone-300"
                    }`}
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-stone-500">
                            {task.code}
                          </span>
                          <Badge tone="neutral">{villageLabel}</Badge>
                          <Badge tone="neutral">{orgLabel}</Badge>
                        </div>

                        <h2 className="break-words text-sm font-extrabold text-stone-900 sm:text-base">
                          {task.title}
                        </h2>
                        {task.description ? (
                          <p className="break-words text-xs text-stone-600">
                            {task.description}
                          </p>
                        ) : null}
                      </div>

                      <span
                        className={`inline-flex shrink-0 items-center self-start rounded-full border px-2.5 py-1 text-[11px] font-bold ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-stone-100 pt-2 text-[11px] text-stone-600">
                      <span>
                        Người gửi:{" "}
                        <strong className="text-stone-900">{authorName}</strong>
                      </span>
                      <span>
                        Ngày gửi: {formatVietnamDateTime(task.createdAt)}
                      </span>
                      {task.hasDeadline === false ? (
                        <span>
                          Hạn thực hiện:{" "}
                          <strong className="text-stone-900">Không có hạn</strong>
                        </span>
                      ) : task.dueAt ? (
                        <span>
                          Hạn thực hiện: {formatVietnamDateTime(task.dueAt)}
                        </span>
                      ) : null}
                      {task.reviewer ? (
                        <span>
                          Xử lý bởi:{" "}
                          <strong className="text-stone-900">
                            {task.reviewer.name}
                          </strong>
                        </span>
                      ) : null}
                    </div>

                    {task.reportSummary ? (
                      <div className="mt-2.5 rounded-lg bg-surface-warm p-2.5 text-xs text-stone-800">
                        <span className="font-bold text-stone-900">
                          Kết quả báo cáo:{" "}
                        </span>
                        {task.reportSummary}
                      </div>
                    ) : null}

                    {attachments.length > 0 ? (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {attachments.map((att, idx) => (
                          <a
                            key={`${att.fileUrl}-${idx}`}
                            href={att.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-stone-200 bg-surface-warm px-2.5 py-1 text-[11px] font-medium text-blue-700 hover:border-blue-300 hover:bg-blue-50"
                          >
                            <Paperclip className="h-3 w-3 shrink-0" />
                            <span className="max-w-[200px] truncate">
                              {att.fileName}
                            </span>
                          </a>
                        ))}
                      </div>
                    ) : null}

                    {task.reviewNote ? (
                      <div className="mt-2 rounded-lg border border-accent/20 bg-accent-soft/45 p-2.5 text-xs text-stone-800">
                        <span className="font-bold text-accent">
                          Phản hồi từ xã:{" "}
                        </span>
                        {task.reviewNote}
                      </div>
                    ) : null}

                    {/* One-tap Review Buttons for Commune Leaders */}
                    {canReviewTask ? (
                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-stone-100 pt-3">
                        <Button
                          variant={
                            statusKey === "RECEIVED" ? "primary" : "secondary"
                          }
                          size="sm"
                          loading={reviewingId === task.id}
                          disabled={reviewingId === task.id}
                          onClick={() => submitReview(task.id, "RECEIVED")}
                          icon={<Inbox className="h-3.5 w-3.5" />}
                          className="min-h-[44px] sm:min-h-[36px]"
                        >
                          Tiếp nhận
                        </Button>

                        <Button
                          variant={
                            statusKey === "APPROVED" ? "primary" : "secondary"
                          }
                          size="sm"
                          loading={reviewingId === task.id}
                          disabled={reviewingId === task.id}
                          onClick={() => submitReview(task.id, "APPROVED")}
                          icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                          className="min-h-[44px] sm:min-h-[36px]"
                        >
                          Đạt
                        </Button>

                        <Button
                          variant="danger"
                          size="sm"
                          disabled={reviewingId === task.id}
                          onClick={() => {
                            setNeedsInfoTask(task);
                            setNeedsInfoNote(task.reviewNote ?? "");
                          }}
                          icon={<AlertTriangle className="h-3.5 w-3.5" />}
                          className="min-h-[44px] sm:min-h-[36px]"
                        >
                          Cần bổ sung
                        </Button>
                      </div>
                    ) : null}

                    {/* Social Reactions & @mention Comments */}
                    <TaskSocialPanel
                      taskId={task.id}
                      initialReactionCount={task.reactionCount ?? 0}
                      initialLikedByMe={task.likedByMe ?? false}
                      initialCommentCount={task.commentCount ?? 0}
                      isGuest={isGuest}
                      defaultOpen={focusedTaskId === task.id}
                    />
                  </article>
                );
              })}
            </div>
          </StateContainer>
        </>
      )}

      {/* Create Grassroots Task / Report Modal */}
      <GrassrootsTaskModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => {
          fetchTasks();
          setOverviewRefreshKey((k) => k + 1);
        }}
        currentUser={me}
      />

      {/* Needs Info Note Modal */}
      <Modal
        open={Boolean(needsInfoTask)}
        onClose={() => setNeedsInfoTask(null)}
        title="Yêu cầu bổ sung thông tin"
        subtitle={needsInfoTask?.title}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (needsInfoTask) {
              submitReview(needsInfoTask.id, "NEEDS_INFO", needsInfoNote);
            }
          }}
          className="space-y-3"
        >
          <div>
            <label
              htmlFor="needs-info-note"
              className="mb-1 block text-xs font-bold text-stone-800"
            >
              Nội dung cần cơ sở bổ sung
            </label>
            <textarea
              id="needs-info-note"
              rows={3}
              value={needsInfoNote}
              onChange={(e) => setNeedsInfoNote(e.target.value)}
              placeholder="VD: Vui lòng bổ sung ảnh chụp thực tế hoặc số liệu hội viên tham gia..."
              className="w-full rounded-lg border border-stone-300 bg-surface-card px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setNeedsInfoTask(null)}
              className="min-h-[44px] w-full sm:w-auto"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={Boolean(needsInfoTask && reviewingId === needsInfoTask.id)}
              className="min-h-[44px] w-full sm:w-auto"
            >
              Gửi yêu cầu bổ sung
            </Button>
          </div>
        </form>
      </Modal>

      {/* Export Grassroots .docx Report Modal */}
      <Modal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Xuất báo cáo cơ sở (.docx)"
        subtitle="Chuẩn Nghị định 30/2020/NĐ-CP (Times New Roman 13pt, đen trắng)"
      >
        <div className="space-y-4">
          {exportError ? (
            <div className="rounded-lg border border-accent/30 bg-accent-soft px-3 py-2 text-xs text-accent">
              {exportError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setExportMode("village")}
              className={`flex min-h-[44px] flex-col items-start rounded-xl border p-3 text-left transition-colors ${
                exportMode === "village"
                  ? "border-accent bg-accent-soft/60 text-stone-900"
                  : "border-stone-200 bg-surface-warm text-stone-700 hover:bg-surface-muted"
              }`}
            >
              <span className="text-xs font-bold">
                Theo Thôn / Buôn (đủ 05 khối)
              </span>
              <span className="mt-0.5 text-[11px] text-stone-600">
                Trưởng Ban CTMT thôn/buôn ký
              </span>
            </button>

            <button
              type="button"
              onClick={() => setExportMode("org")}
              className={`flex min-h-[44px] flex-col items-start rounded-xl border p-3 text-left transition-colors ${
                exportMode === "org"
                  ? "border-accent bg-accent-soft/60 text-stone-900"
                  : "border-stone-200 bg-surface-warm text-stone-700 hover:bg-surface-muted"
              }`}
            >
              <span className="text-xs font-bold">
                Theo Tổ chức (toàn xã)
              </span>
              <span className="mt-0.5 text-[11px] text-stone-600">
                Chủ tịch / Bí thư đoàn thể xã ký
              </span>
            </button>
          </div>

          {exportMode === "village" ? (
            <div>
              <label
                htmlFor="export-village"
                className="mb-1 block text-xs font-bold text-stone-800"
              >
                Chọn Thôn / Buôn (xuất đủ 5 tổ chức tại thôn)
              </label>
              <select
                id="export-village"
                value={exportVillageCode}
                disabled={isVillageRep}
                onChange={(e) => setExportVillageCode(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-sm text-stone-900 focus:border-accent focus:outline-none disabled:bg-surface-muted"
              >
                {EA_SUP_VILLAGES.map((v) => (
                  <option key={v.code} value={v.code}>
                    {v.name}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-[11px] text-stone-600">
                Người ký: <strong>Trưởng Ban Công tác Mặt trận</strong> (
                {getVillageName(exportVillageCode) ?? exportVillageCode}).
              </p>
            </div>
          ) : (
            <div>
              <label
                htmlFor="export-org"
                className="mb-1 block text-xs font-bold text-stone-800"
              >
                Chọn Tổ chức / Đoàn thể (xuất đủ 20 thôn, buôn)
              </label>
              <select
                id="export-org"
                value={exportOrgCode}
                disabled={isVillageRep}
                onChange={(e) => setExportOrgCode(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-sm text-stone-900 focus:border-accent focus:outline-none disabled:bg-surface-muted"
              >
                {GRASSROOTS_ORGS.map((org) => (
                  <option key={org.code} value={org.code}>
                    {org.label}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-[11px] text-stone-600">
                Người ký:{" "}
                <strong>
                  {exportOrgCode === "BAN_CTMT"
                    ? "Chủ tịch Ủy ban MTTQ Việt Nam xã"
                    : exportOrgCode === "DOAN_THANH_NIEN"
                    ? "Bí thư Đoàn TNCS Hồ Chí Minh xã"
                    : `Chủ tịch ${getGrassrootsOrgLabel(exportOrgCode)} xã`}
                </strong>
                .
              </p>
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 border-t border-stone-200 pt-3 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setExportOpen(false)}
              className="min-h-[44px] w-full sm:w-auto"
            >
              Đóng
            </Button>
            <Button
              type="button"
              variant="primary"
              loading={exporting}
              icon={<FileDown className="h-4 w-4" />}
              onClick={async () => {
                setExportError(null);
                setExporting(true);
                try {
                  const params = new URLSearchParams({
                    mode: exportMode,
                    status: statusFilter,
                  });
                  if (exportMode === "village") {
                    params.set("villageCode", exportVillageCode);
                  } else {
                    params.set("orgCode", exportOrgCode);
                  }
                  const res = await fetch(
                    `/api/grassroots/reports/docx?${params.toString()}`
                  );
                  if (!res.ok) {
                    const data = await res.json().catch(() => ({}));
                    throw new Error(
                      data?.error ?? "Không thể xuất báo cáo .docx."
                    );
                  }
                  const blob = await res.blob();
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `Bao_cao_Co_so_${
                    exportMode === "village" ? exportVillageCode : exportOrgCode
                  }.docx`;
                  document.body.appendChild(a);
                  a.click();
                  a.remove();
                  URL.revokeObjectURL(url);
                  setExportOpen(false);
                } catch (err) {
                  setExportError(
                    err instanceof Error
                      ? err.message
                      : "Lỗi kết nối khi xuất báo cáo."
                  );
                } finally {
                  setExporting(false);
                }
              }}
              className="min-h-[44px] w-full sm:w-auto"
            >
              Tải file .docx
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
