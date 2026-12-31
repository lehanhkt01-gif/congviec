"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpDown,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronRight,
  LogIn,
  MapPin,
  Search,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import type { UserProfile } from "@/components/types";
import { Button } from "@/components/ui/Button";
import { StateContainer } from "@/components/ui/StateContainer";
import {
  GRASSROOTS_ORGS,
  getVillageName,
  type GrassrootsOrgCode,
} from "@/lib/constants/villages";
import { getTodayVietnamISO } from "@/components/utils/time";
import {
  VillageDetailDrawer,
  type PublicActivityItem,
  type PublicOrgMetric,
  type PublicOrgStatus,
  type PublicRating,
  type PublicVillageMetric,
} from "@/components/public/VillageDetailDrawer";

type PeriodType = "day" | "week" | "month" | "quarter" | "year" | "custom";
type ViewMode = "villages" | "orgs";
type SortMode = "quality_desc" | "tasks_desc" | "needs_attention";

interface PublicDashboardResponse {
  period: PeriodType;
  range: {
    from: string;
    to: string;
    label: string;
  };
  summary: {
    coveredVillagesCount: number;
    totalVillages: number;
    totalTasks: number;
    byStatus: {
      APPROVED: number;
      RECEIVED: number;
      SUBMITTED: number;
      NEEDS_INFO: number;
    };
    qualityRate: number;
    deltaPercentVsPrevPeriod: number | null;
  };
  byVillage: PublicVillageMetric[];
  byOrg: PublicOrgMetric[];
  items: PublicActivityItem[];
}

const PERIOD_OPTIONS: Array<{ value: PeriodType; label: string }> = [
  { value: "day", label: "Hôm nay" },
  { value: "week", label: "Tuần này" },
  { value: "month", label: "Tháng này" },
  { value: "quarter", label: "Quý này" },
  { value: "year", label: "Năm nay" },
  { value: "custom", label: "Tùy chọn" },
];

const ORG_SHORT_MATRIX_LABELS: Record<GrassrootsOrgCode, string> = {
  BAN_CTMT: "CTMT",
  HOI_NONG_DAN: "ND",
  HOI_PHU_NU: "PN",
  DOAN_THANH_NIEN: "TN",
  HOI_CCB: "CCB",
};

const RATING_META: Record<
  PublicRating,
  { label: string; badgeClass: string; order: number }
> = {
  TICH_CUC: {
    label: "Tích cực",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
    order: 3,
  },
  DANG_TRIEN_KHAI: {
    label: "Đang triển khai",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
    order: 2,
  },
  CAN_DON_DOC: {
    label: "Cần đôn đốc",
    badgeClass: "border-stone-300 bg-stone-100 text-stone-700",
    order: 1,
  },
};

function getOrgStatusDotClass(status: PublicOrgStatus): string {
  switch (status) {
    case "GOOD":
      return "bg-emerald-600";
    case "ACTIVE":
      return "bg-amber-500";
    case "EMPTY":
    default:
      return "bg-stone-300";
  }
}

function getOrgCellClass(status: PublicOrgStatus): string {
  switch (status) {
    case "GOOD":
      return "border-emerald-200 bg-emerald-50/70 text-emerald-900 hover:bg-emerald-100/80";
    case "ACTIVE":
      return "border-amber-200 bg-amber-50/70 text-amber-900 hover:bg-amber-100/80";
    case "EMPTY":
    default:
      return "border-stone-200 bg-stone-50 text-stone-500 hover:bg-stone-100";
  }
}

export function GrassrootsPublicDashboard({
  embedded = false,
}: {
  embedded?: boolean;
} = {}) {
  const todayIso = useMemo(() => getTodayVietnamISO(), []);

  const [period, setPeriod] = useState<PeriodType>("month");
  const [customFrom, setCustomFrom] = useState<string>(todayIso);
  const [customTo, setCustomTo] = useState<string>(todayIso);

  const [viewMode, setViewMode] = useState<ViewMode>("villages");
  const [orgFilter, setOrgFilter] = useState<"ALL" | GrassrootsOrgCode>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [sortMode, setSortMode] = useState<SortMode>("quality_desc");

  const [data, setData] = useState<PublicDashboardResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [checkingAuth, setCheckingAuth] = useState<boolean>(true);

  useEffect(() => {
    if (embedded) {
      setCheckingAuth(false);
      return;
    }
    let cancelled = false;
    fetch("/api/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json?.user) {
          setCurrentUser(json.user);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setCheckingAuth(false);
      });
    return () => {
      cancelled = true;
    };
  }, [embedded]);

  const [drawerState, setDrawerState] = useState<{
    open: boolean;
    title: string;
    subtitle?: string;
    villageCode: string | null;
    orgCode: string | null;
  }>({
    open: false,
    title: "",
    subtitle: undefined,
    villageCode: null,
    orgCode: null,
  });

  const fetchDashboard = useCallback(async () => {
    if (period === "custom" && (!customFrom || !customTo || customFrom > customTo)) {
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set("period", period);
      if (period === "custom") {
        params.set("from", customFrom);
        params.set("to", customTo);
      }
      if (orgFilter !== "ALL") {
        params.set("orgCode", orgFilter);
      }

      const res = await fetch(
        `/api/public/grassroots-dashboard?${params.toString()}`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(
          body?.error ?? "Không thể tải dữ liệu bảng theo dõi công khai."
        );
      }
      const json: PublicDashboardResponse = await res.json();
      setData(json);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Đã xảy ra lỗi khi tải dữ liệu công khai."
      );
    } finally {
      setLoading(false);
    }
  }, [period, customFrom, customTo, orgFilter]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const filteredVillages = useMemo(() => {
    if (!data?.byVillage) return [];
    const q = searchQuery.trim().toLowerCase();
    const list = data.byVillage.filter((v) => {
      if (!q) return true;
      return (
        v.villageName.toLowerCase().includes(q) ||
        v.shortName.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortMode === "quality_desc") {
        if (b.qualityRate !== a.qualityRate) return b.qualityRate - a.qualityRate;
        if (b.totalTasks !== a.totalTasks) return b.totalTasks - a.totalTasks;
        return a.villageName.localeCompare(b.villageName, "vi");
      }
      if (sortMode === "tasks_desc") {
        if (b.totalTasks !== a.totalTasks) return b.totalTasks - a.totalTasks;
        if (b.qualityRate !== a.qualityRate) return b.qualityRate - a.qualityRate;
        return a.villageName.localeCompare(b.villageName, "vi");
      }
      // needs_attention: CAN_DON_DOC (1) -> DANG_TRIEN_KHAI (2) -> TICH_CUC (3)
      const orderA = RATING_META[a.rating].order;
      const orderB = RATING_META[b.rating].order;
      if (orderA !== orderB) return orderA - orderB;
      if (a.totalTasks !== b.totalTasks) return a.totalTasks - b.totalTasks;
      return a.qualityRate - b.qualityRate;
    });
  }, [data?.byVillage, searchQuery, sortMode]);

  const sortedOrgs = useMemo(() => {
    if (!data?.byOrg) return [];
    return [...data.byOrg].sort((a, b) => {
      if (sortMode === "quality_desc") {
        if (b.qualityRate !== a.qualityRate) return b.qualityRate - a.qualityRate;
        return b.totalTasks - a.totalTasks;
      }
      if (sortMode === "tasks_desc") {
        if (b.totalTasks !== a.totalTasks) return b.totalTasks - a.totalTasks;
        return b.qualityRate - a.qualityRate;
      }
      const orderA = RATING_META[a.rating].order;
      const orderB = RATING_META[b.rating].order;
      if (orderA !== orderB) return orderA - orderB;
      return a.activeVillagesCount - b.activeVillagesCount;
    });
  }, [data?.byOrg, sortMode]);

  function openVillageDrawer(
    village: PublicVillageMetric,
    specificOrgCode?: GrassrootsOrgCode
  ) {
    const orgLabel = specificOrgCode
      ? GRASSROOTS_ORGS.find((o) => o.code === specificOrgCode)?.label
      : null;

    setDrawerState({
      open: true,
      title: orgLabel
        ? `${village.villageName} — ${orgLabel}`
        : `${village.villageName}`,
      subtitle: data?.range?.label
        ? `Kỳ: ${data.range.label}`
        : "Hoạt động công khai",
      villageCode: village.villageCode,
      orgCode: specificOrgCode ?? (orgFilter !== "ALL" ? orgFilter : null),
    });
  }

  function openOrgDrawer(org: PublicOrgMetric) {
    setDrawerState({
      open: true,
      title: org.label,
      subtitle: data?.range?.label
        ? `Phủ ${org.activeVillagesCount}/20 thôn, buôn · Kỳ: ${data.range.label}`
        : `Phủ ${org.activeVillagesCount}/20 thôn, buôn`,
      villageCode: null,
      orgCode: org.orgCode,
    });
  }

  function resetFilters() {
    setSearchQuery("");
    setOrgFilter("ALL");
    setSortMode("quality_desc");
    setPeriod("month");
  }

  const summary = data?.summary;
  const statusTotal = summary
    ? summary.byStatus.APPROVED +
      summary.byStatus.RECEIVED +
      summary.byStatus.SUBMITTED +
      summary.byStatus.NEEDS_INFO
    : 0;

  const approvedPct =
    statusTotal > 0 && summary
      ? Math.round((summary.byStatus.APPROVED / statusTotal) * 100)
      : 0;
  const receivedPct =
    statusTotal > 0 && summary
      ? Math.round((summary.byStatus.RECEIVED / statusTotal) * 100)
      : 0;
  const submittedPct =
    statusTotal > 0 && summary
      ? Math.round((summary.byStatus.SUBMITTED / statusTotal) * 100)
      : 0;
  const needsInfoPct =
    statusTotal > 0
      ? Math.max(0, 100 - approvedPct - receivedPct - submittedPct)
      : 0;

  const coveragePct = summary
    ? Math.round((summary.coveredVillagesCount / summary.totalVillages) * 100)
    : 0;

  const customRangeInvalid =
    period === "custom" && Boolean(customFrom && customTo && customFrom > customTo);

  return (
    <div
      className={
        embedded
          ? "space-y-4 overflow-x-hidden text-stone-900"
          : "min-h-screen overflow-x-hidden bg-surface-warm text-stone-900"
      }
    >
      {/* Public Hallmark Header (only in standalone /cong-khai mode) */}
      {!embedded ? (
        <header className="sticky top-0 z-30 border-b border-stone-200 bg-surface-card/95 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6 sm:py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <Image
                src="/mttq-logo.png"
                alt="Logo Mặt trận Tổ quốc Việt Nam"
                width={40}
                height={40}
                unoptimized
                className="h-9 w-9 shrink-0 object-contain sm:h-10 sm:w-10"
              />
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-accent sm:text-[11px]">
                  Ủy ban MTTQ Việt Nam xã Ea Súp
                </p>
                <h1 className="truncate text-sm font-extrabold tracking-tight text-stone-900 sm:text-base lg:text-lg">
                  Bảng theo dõi công khai 20 thôn, buôn — Xã Ea Súp
                </h1>
              </div>
            </div>

            {checkingAuth ? (
              <div className="h-9 w-28 animate-pulse rounded-lg bg-stone-200" />
            ) : currentUser ? (
              <div className="flex shrink-0 items-center gap-2">
                <div className="hidden text-right sm:block">
                  <p className="text-xs font-bold leading-tight text-stone-900">
                    {currentUser.name}
                  </p>
                  <p className="text-[11px] leading-tight text-stone-600">
                    {currentUser.position}
                    {currentUser.villageName
                      ? ` · ${currentUser.villageName}`
                      : ""}
                  </p>
                </div>
                {currentUser.avatarUrl ? (
                  <Image
                    src={currentUser.avatarUrl}
                    alt={currentUser.name}
                    width={32}
                    height={32}
                    unoptimized
                    className="h-8 w-8 shrink-0 rounded-full border border-stone-200 object-cover"
                  />
                ) : (
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-extrabold text-white">
                    {currentUser.name
                      .trim()
                      .split(/\s+/)
                      .slice(-1)[0]?.[0]
                      ?.toUpperCase() ?? "C"}
                  </span>
                )}
                <Link
                  href={
                    (currentUser.role as string) === "VILLAGE_REP"
                      ? "/grassroots"
                      : "/dashboard"
                  }
                  className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-accent bg-accent px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-accent-hover active:bg-accent-active focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:px-3"
                >
                  <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Làm việc</span>
                </Link>
              </div>
            ) : (
              <Link
                href="/login"
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-accent bg-accent px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent-hover active:bg-accent-active focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 sm:px-4 sm:text-sm"
              >
                <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Đăng nhập</span>
              </Link>
            )}
          </div>
        </header>
      ) : null}

      <main
        className={
          embedded
            ? "space-y-4 sm:space-y-5"
            : "mx-auto w-full max-w-7xl space-y-4 px-3 py-4 sm:space-y-5 sm:px-6 sm:py-6"
        }
      >
        {/* 1-tap Period Filter Bar */}
        <section
          aria-label="Bộ lọc thời gian"
          className="rounded-xl border border-stone-200 bg-surface-card p-3 sm:p-4"
        >
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-700">
                <Calendar className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <span>Kỳ theo dõi</span>
              </div>
              {data?.range?.label ? (
                <span className="truncate text-xs font-medium text-stone-600">
                  {data.range.label}
                </span>
              ) : null}
            </div>

            <div className="flex items-center gap-2 overflow-x-auto whitespace-nowrap pb-1">
              {PERIOD_OPTIONS.map((opt) => {
                const active = period === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setPeriod(opt.value)}
                    aria-pressed={active}
                    className={`inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:text-sm ${
                      active
                        ? "border-accent bg-accent text-white shadow-sm"
                        : "border-stone-200 bg-surface-warm text-stone-700 hover:bg-surface-muted active:bg-stone-200"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {period === "custom" ? (
              <div className="grid grid-cols-1 gap-2.5 border-t border-stone-200 pt-3 sm:grid-cols-2 lg:max-w-lg">
                <div>
                  <label
                    htmlFor="public-from-date"
                    className="mb-1 block text-xs font-semibold text-stone-700"
                  >
                    Từ ngày
                  </label>
                  <input
                    id="public-from-date"
                    type="date"
                    value={customFrom}
                    onChange={(e) => setCustomFrom(e.target.value)}
                    className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                  />
                </div>
                <div>
                  <label
                    htmlFor="public-to-date"
                    className="mb-1 block text-xs font-semibold text-stone-700"
                  >
                    Đến ngày
                  </label>
                  <input
                    id="public-to-date"
                    type="date"
                    value={customTo}
                    onChange={(e) => setCustomTo(e.target.value)}
                    className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                  />
                </div>
                {customRangeInvalid ? (
                  <p className="text-xs font-medium text-accent sm:col-span-2">
                    Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc.
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </section>

        {/* 04 Overview Summary Cards */}
        <section aria-label="Tổng quan số liệu">
          {loading && !data ? (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[1, 2, 3, 4].map((idx) => (
                <div
                  key={idx}
                  className="h-28 animate-pulse rounded-xl border border-stone-200 bg-surface-card p-4"
                />
              ))}
            </div>
          ) : summary ? (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {/* Card 1: Village Coverage */}
              <div className="rounded-xl border border-stone-200 bg-surface-card p-3.5 sm:p-4">
                <p className="text-xs font-semibold text-stone-600">
                  Độ phủ thôn, buôn
                </p>
                <div className="mt-1.5 flex items-baseline gap-1.5">
                  <span className="text-2xl font-extrabold tracking-tight text-stone-900 sm:text-3xl">
                    {summary.coveredVillagesCount}
                  </span>
                  <span className="text-sm font-semibold text-stone-500">
                    /{summary.totalVillages} thôn
                  </span>
                </div>
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-stone-200">
                  <div
                    className="h-full rounded-full bg-accent transition-all"
                    style={{ width: `${coveragePct}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-stone-500">
                  {coveragePct}% địa bàn có hoạt động
                </p>
              </div>

              {/* Card 2: Total Tasks + Delta */}
              <div className="rounded-xl border border-stone-200 bg-surface-card p-3.5 sm:p-4">
                <p className="text-xs font-semibold text-stone-600">
                  Tổng số hoạt động
                </p>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold tracking-tight text-stone-900 sm:text-3xl">
                    {summary.totalTasks}
                  </span>
                  <span className="text-xs font-medium text-stone-500">
                    báo cáo
                  </span>
                </div>
                <div className="mt-2.5 flex items-center gap-1 text-[11px] font-semibold">
                  {summary.deltaPercentVsPrevPeriod === null ? (
                    <span className="text-stone-500">
                      Kỳ liền trước: 0 báo cáo
                    </span>
                  ) : summary.deltaPercentVsPrevPeriod > 0 ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                      +{summary.deltaPercentVsPrevPeriod}% so với kỳ trước
                    </span>
                  ) : summary.deltaPercentVsPrevPeriod < 0 ? (
                    <span className="inline-flex items-center gap-1 text-accent">
                      <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
                      {summary.deltaPercentVsPrevPeriod}% so với kỳ trước
                    </span>
                  ) : (
                    <span className="text-stone-600">
                      Không đổi (0%) so với kỳ trước
                    </span>
                  )}
                </div>
              </div>

              {/* Card 3: Quality Rate */}
              <div className="rounded-xl border border-stone-200 bg-surface-card p-3.5 sm:p-4">
                <p className="text-xs font-semibold text-stone-600">
                  Tỷ lệ Đạt chất lượng
                </p>
                <div className="mt-1.5 flex items-baseline gap-1.5">
                  <span className="text-2xl font-extrabold tracking-tight text-emerald-700 sm:text-3xl">
                    {summary.qualityRate}%
                  </span>
                </div>
                <p className="mt-2.5 inline-flex items-center gap-1 text-[11px] text-stone-600">
                  <CheckCircle2
                    className="h-3.5 w-3.5 shrink-0 text-emerald-600"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="font-bold text-stone-900">
                      {summary.byStatus.APPROVED}
                    </strong>{" "}
                    /{summary.totalTasks} việc được công nhận Đạt
                  </span>
                </p>
              </div>

              {/* Card 4: Progress Distribution Bar */}
              <div className="rounded-xl border border-stone-200 bg-surface-card p-3.5 sm:p-4">
                <p className="text-xs font-semibold text-stone-600">
                  Phân bổ tiến độ xử lý
                </p>
                <div
                  className="mt-2.5 flex h-3 w-full overflow-hidden rounded-full bg-stone-200"
                  role="img"
                  aria-label={`Đạt ${summary.byStatus.APPROVED}, Tiếp nhận ${summary.byStatus.RECEIVED}, Mới gửi ${summary.byStatus.SUBMITTED}, Cần bổ sung ${summary.byStatus.NEEDS_INFO}`}
                >
                  {approvedPct > 0 ? (
                    <div
                      className="h-full bg-emerald-600"
                      style={{ width: `${approvedPct}%` }}
                      title={`Đạt: ${summary.byStatus.APPROVED}`}
                    />
                  ) : null}
                  {receivedPct > 0 ? (
                    <div
                      className="h-full bg-amber-500"
                      style={{ width: `${receivedPct}%` }}
                      title={`Đã tiếp nhận: ${summary.byStatus.RECEIVED}`}
                    />
                  ) : null}
                  {submittedPct > 0 ? (
                    <div
                      className="h-full bg-blue-500"
                      style={{ width: `${submittedPct}%` }}
                      title={`Mới gửi: ${summary.byStatus.SUBMITTED}`}
                    />
                  ) : null}
                  {needsInfoPct > 0 ? (
                    <div
                      className="h-full bg-accent"
                      style={{ width: `${needsInfoPct}%` }}
                      title={`Cần bổ sung: ${summary.byStatus.NEEDS_INFO}`}
                    />
                  ) : null}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] text-stone-600">
                  <span className="inline-flex items-center gap-1 truncate">
                    <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-600" />
                    Đạt: <strong className="text-stone-900">{summary.byStatus.APPROVED}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1 truncate">
                    <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />
                    Nhận: <strong className="text-stone-900">{summary.byStatus.RECEIVED}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1 truncate">
                    <span className="h-2 w-2 shrink-0 rounded-full bg-blue-500" />
                    Mới: <strong className="text-stone-900">{summary.byStatus.SUBMITTED}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1 truncate">
                    <span className="h-2 w-2 shrink-0 rounded-full bg-accent" />
                    Bổ sung: <strong className="text-stone-900">{summary.byStatus.NEEDS_INFO}</strong>
                  </span>
                </div>
              </div>
            </div>
          ) : null}
        </section>

        {/* Controls: View Mode, Org Filter, Search, Sort */}
        <section
          aria-label="Tùy chọn hiển thị và lọc"
          className="space-y-3 rounded-xl border border-stone-200 bg-surface-card p-3 sm:p-4"
        >
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            {/* Mode Switcher */}
            <div
              role="tablist"
              aria-label="Chế độ xem"
              className="grid grid-cols-2 gap-1 rounded-xl border border-stone-200 bg-surface-warm p-1 md:w-auto md:min-w-[340px]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === "villages"}
                onClick={() => setViewMode("villages")}
                className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:text-sm ${
                  viewMode === "villages"
                    ? "bg-accent text-white shadow-sm"
                    : "text-stone-700 hover:bg-surface-muted"
                }`}
              >
                <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Theo 20 Thôn, Buôn</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === "orgs"}
                onClick={() => setViewMode("orgs")}
                className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:text-sm ${
                  viewMode === "orgs"
                    ? "bg-accent text-white shadow-sm"
                    : "text-stone-700 hover:bg-surface-muted"
                }`}
              >
                <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Theo 05 Tổ chức</span>
              </button>
            </div>

            {/* Search & Sort */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              {viewMode === "villages" ? (
                <div className="relative flex-1 sm:w-56">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm tên thôn, buôn..."
                    aria-label="Tìm tên thôn, buôn"
                    className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-surface-warm pl-9 pr-8 text-sm text-stone-900 placeholder:text-stone-400 focus:border-accent focus:bg-surface-card focus:outline-none focus:ring-2 focus:ring-accent/20"
                  />
                  {searchQuery ? (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      aria-label="Xóa từ khóa tìm kiếm"
                      className="absolute right-1 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-stone-500 hover:bg-stone-200 hover:text-stone-900"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>
              ) : null}

              <div className="relative sm:w-52">
                <ArrowUpDown
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500"
                  aria-hidden="true"
                />
                <select
                  aria-label="Sắp xếp"
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as SortMode)}
                  className="min-h-[44px] w-full appearance-none rounded-lg border border-stone-300 bg-surface-warm pl-9 pr-8 text-xs font-semibold text-stone-800 focus:border-accent focus:bg-surface-card focus:outline-none focus:ring-2 focus:ring-accent/20 sm:text-sm"
                >
                  <option value="quality_desc">Tỷ lệ Đạt cao</option>
                  <option value="tasks_desc">Nhiều việc nhất</option>
                  <option value="needs_attention">Cần đôn đốc lên đầu</option>
                </select>
              </div>
            </div>
          </div>

          {/* Quick Org Filter Pills */}
          {viewMode === "villages" ? (
            <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap border-t border-stone-200 pt-3 pb-1">
              <button
                type="button"
                onClick={() => setOrgFilter("ALL")}
                className={`inline-flex min-h-[44px] shrink-0 items-center rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  orgFilter === "ALL"
                    ? "border-stone-900 bg-stone-900 text-white"
                    : "border-stone-200 bg-surface-warm text-stone-700 hover:bg-surface-muted"
                }`}
              >
                Tất cả 5 tổ chức
              </button>
              {GRASSROOTS_ORGS.map((org) => (
                <button
                  key={org.code}
                  type="button"
                  onClick={() => setOrgFilter(org.code)}
                  className={`inline-flex min-h-[44px] shrink-0 items-center rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    orgFilter === org.code
                      ? "border-stone-900 bg-stone-900 text-white"
                      : "border-stone-200 bg-surface-warm text-stone-700 hover:bg-surface-muted"
                  }`}
                >
                  {org.shortLabel}
                </button>
              ))}
            </div>
          ) : null}
        </section>

        {/* Main Data Section */}
        <StateContainer
          loading={loading}
          error={error}
          onRetry={fetchDashboard}
          empty={
            !loading &&
            !error &&
            ((viewMode === "villages" && filteredVillages.length === 0) ||
              (viewMode === "orgs" && sortedOrgs.length === 0))
          }
          emptyTitle="Không tìm thấy thôn, buôn phù hợp"
          emptyDescription="Thử xóa từ khóa tìm kiếm hoặc chọn lại kỳ theo dõi khác."
          emptyAction={
            <Button variant="secondary" size="md" onClick={resetFilters}>
              Đặt lại bộ lọc
            </Button>
          }
        >
          {viewMode === "villages" ? (
            <>
              {/* Legend */}
              <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-stone-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                  <span>Có việc Đạt</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                  <span>Đang triển khai</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-stone-300" />
                  <span>Chưa có báo cáo</span>
                </span>
              </div>

              {/* Desktop Matrix Table */}
              <div className="hidden overflow-hidden rounded-xl border border-stone-200 bg-surface-card md:block">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-stone-200 bg-surface-warm text-xs font-bold uppercase tracking-wide text-stone-600">
                        <th className="px-4 py-3">Thôn / Buôn</th>
                        {GRASSROOTS_ORGS.map((org) => (
                          <th key={org.code} className="px-3 py-3 text-center">
                            {ORG_SHORT_MATRIX_LABELS[org.code]}
                          </th>
                        ))}
                        <th className="px-3 py-3 text-right">Tổng</th>
                        <th className="px-3 py-3 text-right">% Đạt</th>
                        <th className="px-4 py-3 text-right">Xếp loại</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-200">
                      {filteredVillages.map((village) => {
                        const ratingMeta = RATING_META[village.rating];
                        return (
                          <tr
                            key={village.villageCode}
                            className="transition-colors hover:bg-surface-warm/70"
                          >
                            <td className="px-4 py-2.5">
                              <button
                                type="button"
                                onClick={() => openVillageDrawer(village)}
                                className="group inline-flex min-h-[44px] items-center gap-1.5 text-left font-bold text-stone-900 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                              >
                                <span>{village.villageName}</span>
                                <ChevronRight
                                  className="h-4 w-4 text-stone-400 transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                                  aria-hidden="true"
                                />
                              </button>
                            </td>

                            {GRASSROOTS_ORGS.map((org) => {
                              const cell = village.orgs[org.code];
                              return (
                                <td key={org.code} className="px-2 py-2 text-center">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openVillageDrawer(village, org.code)
                                    }
                                    title={`${village.villageName} — ${org.label}: ${cell.total} việc (${cell.approved} Đạt)`}
                                    className={`inline-flex min-h-[44px] min-w-[52px] items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${getOrgCellClass(
                                      cell.status
                                    )}`}
                                  >
                                    <span
                                      className={`h-2 w-2 shrink-0 rounded-full ${getOrgStatusDotClass(
                                        cell.status
                                      )}`}
                                      aria-hidden="true"
                                    />
                                    <span>{cell.total}</span>
                                  </button>
                                </td>
                              );
                            })}

                            <td className="px-3 py-2.5 text-right font-bold text-stone-900">
                              {village.totalTasks}
                            </td>
                            <td className="px-3 py-2.5 text-right font-bold text-stone-900">
                              {village.qualityRate}%
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              <span
                                className={`inline-flex items-center rounded-md border px-2.5 py-1 text-[11px] font-semibold ${ratingMeta.badgeClass}`}
                              >
                                {ratingMeta.label}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile Card View (360px - 430px, zero horizontal overflow) */}
              <div className="space-y-2.5 md:hidden">
                {filteredVillages.map((village) => {
                  const ratingMeta = RATING_META[village.rating];
                  return (
                    <button
                      key={village.villageCode}
                      type="button"
                      onClick={() => openVillageDrawer(village)}
                      className="block w-full rounded-xl border border-stone-200 bg-surface-card p-3.5 text-left transition-colors hover:border-stone-300 active:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="truncate text-sm font-extrabold text-stone-900">
                            {village.villageName}
                          </h2>
                          <p className="mt-0.5 text-xs text-stone-600">
                            <strong className="font-bold text-stone-900">
                              {village.totalTasks}
                            </strong>{" "}
                            việc · Đạt{" "}
                            <strong className="font-bold text-emerald-700">
                              {village.qualityRate}%
                            </strong>
                          </p>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${ratingMeta.badgeClass}`}
                        >
                          {ratingMeta.label}
                        </span>
                      </div>

                      <div className="mt-3 grid grid-cols-5 gap-1.5">
                        {GRASSROOTS_ORGS.map((org) => {
                          const cell = village.orgs[org.code];
                          return (
                            <div
                              key={org.code}
                              className={`flex flex-col items-center justify-center rounded-lg border px-1 py-1.5 text-center ${getOrgCellClass(
                                cell.status
                              )}`}
                            >
                              <span className="text-[10px] font-bold leading-none">
                                {ORG_SHORT_MATRIX_LABELS[org.code]}
                              </span>
                              <div className="mt-1 flex items-center gap-1">
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${getOrgStatusDotClass(
                                    cell.status
                                  )}`}
                                />
                                <span className="text-xs font-extrabold leading-none">
                                  {cell.total}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            /* Mode: Theo 05 Tổ chức */
            <div className="space-y-3">
              {sortedOrgs.map((org) => {
                const ratingMeta = RATING_META[org.rating];
                const orgCoveragePct = Math.round(
                  (org.activeVillagesCount / 20) * 100
                );

                return (
                  <div
                    key={org.orgCode}
                    className="rounded-xl border border-stone-200 bg-surface-card p-4 transition-colors hover:border-stone-300"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-extrabold text-stone-900">
                            {org.label}
                          </h2>
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${ratingMeta.badgeClass}`}
                          >
                            {ratingMeta.label}
                          </span>
                        </div>
                        <p className="text-xs text-stone-600">
                          Độ phủ:{" "}
                          <strong className="font-bold text-stone-900">
                            {org.activeVillagesCount}/20 thôn
                          </strong>{" "}
                          · Tổng:{" "}
                          <strong className="font-bold text-stone-900">
                            {org.totalTasks} việc
                          </strong>{" "}
                          · Đạt:{" "}
                          <strong className="font-bold text-emerald-700">
                            {org.qualityRate}%
                          </strong>
                        </p>
                      </div>

                      <Button
                        variant="secondary"
                        size="md"
                        onClick={() => openOrgDrawer(org)}
                        className="min-h-[44px] w-full shrink-0 sm:w-auto"
                      >
                        Xem hoạt động
                      </Button>
                    </div>

                    {/* Horizontal Coverage Bar */}
                    <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-stone-200">
                      <div
                        className="h-full rounded-full bg-accent transition-all"
                        style={{ width: `${orgCoveragePct}%` }}
                      />
                    </div>

                    {/* Active & Empty Villages Quick Summary */}
                    <div className="mt-3 grid grid-cols-1 gap-2 border-t border-stone-100 pt-3 text-xs sm:grid-cols-2">
                      <div>
                        <p className="font-semibold text-emerald-800">
                          Đã có hoạt động ({org.activeVillageCodes.length}):
                        </p>
                        <p className="mt-0.5 leading-relaxed text-stone-600">
                          {org.activeVillageCodes.length > 0
                            ? org.activeVillageCodes
                                .map((c) => getVillageName(c) ?? c)
                                .join(", ")
                            : "Chưa có thôn, buôn nào."}
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold text-stone-600">
                          Chưa có hoạt động ({org.emptyVillageCodes.length}):
                        </p>
                        <p className="mt-0.5 leading-relaxed text-stone-500">
                          {org.emptyVillageCodes.length > 0
                            ? org.emptyVillageCodes
                                .map((c) => getVillageName(c) ?? c)
                                .join(", ")
                            : "Đã phủ kín 20/20 thôn, buôn."}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </StateContainer>
      </main>

      {/* Public Footer */}
      {!embedded ? (
        <footer className="mx-auto max-w-7xl px-3 py-6 text-center text-[11px] text-stone-500 sm:px-6">
          Dữ liệu công khai tổng hợp từ 20 thôn, buôn · Múi giờ chuẩn Asia/Ho_Chi_Minh (UTC+7)
        </footer>
      ) : null}

      {/* Village / Org Detail Drawer */}
      <VillageDetailDrawer
        open={drawerState.open}
        onClose={() =>
          setDrawerState((prev) => ({ ...prev, open: false }))
        }
        title={drawerState.title}
        subtitle={drawerState.subtitle}
        items={data?.items ?? []}
        initialVillageCode={drawerState.villageCode}
        initialOrgCode={drawerState.orgCode}
      />
    </div>
  );
}
