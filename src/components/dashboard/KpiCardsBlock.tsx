"use client";

import React from "react";
import { Award, CheckCircle2, ClockAlert, Layers } from "lucide-react";
import type { KpiSummaryData } from "@/components/types";
import { StateContainer } from "@/components/ui/StateContainer";

export interface KpiCardsBlockProps {
  data?: KpiSummaryData | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

export function KpiCardsBlock({
  data,
  loading,
  error,
  onRetry,
}: KpiCardsBlockProps) {
  const skeleton = (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className="h-28 animate-pulse rounded-xl border border-stone-200 bg-surface-card p-4"
        />
      ))}
    </div>
  );

  return (
    <StateContainer
      loading={loading}
      error={error}
      empty={!loading && !error && !data}
      onRetry={onRetry}
      loadingSkeleton={skeleton}
    >
      {data ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {/* Card 1: Tổng việc */}
          <div className="min-w-0 rounded-xl border border-stone-200 bg-surface-card p-3 sm:p-4">
            <div className="flex items-center justify-between gap-1.5">
              <span className="truncate text-[11px] font-semibold text-stone-600 sm:text-xs">
                Tổng nhiệm vụ
              </span>
              <Layers className="h-4 w-4 shrink-0 text-stone-400" aria-hidden="true" />
            </div>
            <p className="mt-1.5 text-xl font-extrabold tracking-tight text-stone-900 sm:mt-2 sm:text-2xl">
              {data.totalTasks}
            </p>
            <p className="mt-1 truncate text-[11px] text-stone-500">
              Chờ duyệt: {data.pendingReview ?? 0}
            </p>
          </div>

          {/* Card 2: Đúng hạn */}
          <div className="min-w-0 rounded-xl border border-stone-200 bg-surface-card p-3 sm:p-4">
            <div className="flex items-center justify-between gap-1.5">
              <span className="truncate text-[11px] font-semibold text-stone-600 sm:text-xs">
                Hoàn thành đúng hạn
              </span>
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-stone-700"
                aria-hidden="true"
              />
            </div>
            <p className="mt-1.5 text-xl font-extrabold tracking-tight text-stone-900 sm:mt-2 sm:text-2xl">
              {data.completedOnTime}
            </p>
            <p className="mt-1 truncate text-[11px] font-medium text-stone-600">
              Đúng hạn: {data.onTimeRate.toFixed(1)}%
            </p>
          </div>

          {/* Card 3: Quá hạn */}
          <div className="min-w-0 rounded-xl border border-stone-200 bg-surface-card p-3 sm:p-4">
            <div className="flex items-center justify-between gap-1.5">
              <span className="truncate text-[11px] font-semibold text-stone-600 sm:text-xs">
                Quá hạn (-25% KPI)
              </span>
              <ClockAlert
                className="h-4 w-4 shrink-0 text-accent"
                aria-hidden="true"
              />
            </div>
            <p
              className={`mt-1.5 text-xl font-extrabold tracking-tight sm:mt-2 sm:text-2xl ${
                data.overdueTasks > 0 ? "text-accent" : "text-stone-900"
              }`}
            >
              {data.overdueTasks}
            </p>
            <p className="mt-1 truncate text-[11px] text-stone-500">
              HT trễ: {data.completedOverdue ?? 0} · Chưa HT:{" "}
              {data.incompleteOverdue ?? 0}
            </p>
          </div>

          {/* Card 4: Điểm KPI NĐ 335/2025 & 05-HD/TU */}
          <div className="min-w-0 rounded-xl border border-accent/30 bg-accent-soft/50 p-3 sm:p-4">
            <div className="flex items-center justify-between gap-1.5">
              <span className="truncate text-[11px] font-bold text-accent sm:text-xs">
                Điểm KPI tổng hợp
              </span>
              <Award className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            </div>
            <p className="mt-1.5 text-xl font-extrabold tracking-tight text-accent sm:mt-2 sm:text-2xl">
              {data.kpiScore.toFixed(1)}
              <span className="ml-0.5 text-xs font-semibold text-stone-600">
                /100
              </span>
            </p>
            <p className="mt-1 truncate text-[11px] font-semibold text-stone-700">
              {data.classification ?? "NĐ 335/2025 & 05-HD/TU"}
            </p>
          </div>
        </div>
      ) : null}
    </StateContainer>
  );
}
