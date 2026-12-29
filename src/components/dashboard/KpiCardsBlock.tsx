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

function DonutRing({
  percent,
  strokeColor,
  trackColor = "#E7E5E4",
  centerText,
  centerTextClass = "text-stone-900",
}: {
  percent: number;
  strokeColor: string;
  trackColor?: string;
  centerText: string | number;
  centerTextClass?: string;
}) {
  const clamped = Math.min(100, Math.max(0, Number.isFinite(percent) ? percent : 0));
  const radius = 30;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
      <svg
        viewBox="0 0 80 80"
        className="h-20 w-20 -rotate-90 transform"
        aria-hidden="true"
      >
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth="8"
        />
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <span
        className={`absolute text-base font-extrabold tracking-tight ${centerTextClass}`}
      >
        {centerText}
      </span>
    </div>
  );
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
          className="h-36 animate-pulse rounded-xl border border-stone-200 bg-surface-card p-4"
        />
      ))}
    </div>
  );

  const totalTasks = data?.totalTasks ?? 0;
  const completedAll =
    (data?.completedOnTime ?? 0) + (data?.completedOverdue ?? 0);
  const completionPercent =
    totalTasks > 0 ? Math.round((completedAll / totalTasks) * 100) : 0;
  const overduePercent =
    totalTasks > 0 ? Math.round(((data?.overdueTasks ?? 0) / totalTasks) * 100) : 0;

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
          {/* Card 1: Tổng nhiệm vụ */}
          <div className="flex flex-col justify-between rounded-xl border border-stone-200 bg-surface-card p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-1.5">
              <span className="truncate text-xs font-semibold text-stone-700">
                Tổng nhiệm vụ
              </span>
              <Layers
                className="h-4 w-4 shrink-0 text-stone-400"
                aria-hidden="true"
              />
            </div>

            <div className="my-2.5 flex items-center justify-center">
              <DonutRing
                percent={completionPercent}
                strokeColor="#1C1917"
                centerText={data.totalTasks}
              />
            </div>

            <div className="text-center text-[11px] font-medium text-stone-600">
              Hoàn thành: {completionPercent}% · Chờ duyệt: {data.pendingReview ?? 0}
            </div>
          </div>

          {/* Card 2: Hoàn thành đúng hạn */}
          <div className="flex flex-col justify-between rounded-xl border border-stone-200 bg-surface-card p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-1.5">
              <span className="truncate text-xs font-semibold text-stone-700">
                Hoàn thành đúng hạn
              </span>
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-blue-600"
                aria-hidden="true"
              />
            </div>

            <div className="my-2.5 flex items-center justify-center">
              <DonutRing
                percent={data.onTimeRate}
                strokeColor="#2563EB"
                trackColor="#DBEAFE"
                centerText={data.completedOnTime}
                centerTextClass="text-blue-700"
              />
            </div>

            <div className="text-center text-[11px] font-semibold text-blue-700">
              Đúng hạn: {data.onTimeRate.toFixed(1)}%
            </div>
          </div>

          {/* Card 3: Quá hạn */}
          <div className="flex flex-col justify-between rounded-xl border border-stone-200 bg-surface-card p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-1.5">
              <span className="truncate text-xs font-semibold text-stone-700">
                Quá hạn (-25% KPI)
              </span>
              <ClockAlert
                className="h-4 w-4 shrink-0 text-accent"
                aria-hidden="true"
              />
            </div>

            <div className="my-2.5 flex items-center justify-center">
              <DonutRing
                percent={overduePercent}
                strokeColor="#B91C1C"
                trackColor="#FEE2E2"
                centerText={data.overdueTasks}
                centerTextClass={
                  data.overdueTasks > 0 ? "text-accent" : "text-stone-900"
                }
              />
            </div>

            <div className="text-center text-[11px] font-medium text-stone-600">
              HT trễ: {data.completedOverdue ?? 0} · Chưa HT:{" "}
              {data.incompleteOverdue ?? 0}
            </div>
          </div>

          {/* Card 4: Điểm KPI tổng hợp */}
          <div className="flex flex-col justify-between rounded-xl border border-accent/30 bg-accent-soft/45 p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-1.5">
              <span className="truncate text-xs font-bold text-accent">
                Điểm KPI tổng hợp
              </span>
              <Award
                className="h-4 w-4 shrink-0 text-accent"
                aria-hidden="true"
              />
            </div>

            <div className="my-2.5 flex items-center justify-center">
              <DonutRing
                percent={data.kpiScore}
                strokeColor="#B91C1C"
                trackColor="#FECACA"
                centerText={data.kpiScore.toFixed(1)}
                centerTextClass="text-accent"
              />
            </div>

            <div className="truncate text-center text-[11px] font-semibold text-stone-800">
              {data.classification ?? "Theo NĐ 335/2025"}
            </div>
          </div>
        </div>
      ) : null}
    </StateContainer>
  );
}
