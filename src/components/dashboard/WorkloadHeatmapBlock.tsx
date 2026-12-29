"use client";

import React from "react";
import { Flame } from "lucide-react";
import type { WorkloadHeatmapItem } from "@/components/types";
import { StateContainer } from "@/components/ui/StateContainer";

export interface WorkloadHeatmapBlockProps {
  items?: WorkloadHeatmapItem[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

export function WorkloadHeatmapBlock({
  items = [],
  loading,
  error,
  onRetry,
}: WorkloadHeatmapBlockProps) {
  return (
    <section className="rounded-xl border border-stone-200 bg-surface-card p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Flame className="h-4 w-4 text-accent" aria-hidden="true" />
          <h2 className="text-sm font-bold text-stone-900">
            Bản đồ nhiệt tải (40h/tuần)
          </h2>
        </div>
        <span className="text-[11px] font-medium text-stone-500">
          Chuẩn 40 giờ/tuần
        </span>
      </div>

      <StateContainer
        loading={loading}
        error={error}
        empty={!loading && !error && items.length === 0}
        emptyTitle="Chưa có dữ liệu tải công việc"
        emptyDescription="Chưa có giờ công việc được ghi nhận trong kỳ."
        onRetry={onRetry}
      >
        <div className="space-y-3">
          {items.map((item) => {
            const pct = Math.max(0, item.utilizationPercent);
            const isOverload = pct > 100;
            const barWidth = Math.min(100, pct);

            return (
              <div key={item.userId} className="space-y-1.5">
                <div className="flex items-start justify-between gap-2 text-xs">
                  <div className="min-w-0 flex-1">
                    <span className="block break-words font-semibold text-stone-900">
                      {item.name}
                    </span>
                  </div>
                  <div className="shrink-0 font-mono text-[11px]">
                    <span
                      className={
                        isOverload
                          ? "font-bold text-accent"
                          : "font-semibold text-stone-800"
                      }
                    >
                      {item.totalHours.toFixed(1)}h
                    </span>
                    <span className="text-stone-500">
                      {" "}
                      / {item.weeklyCapacityHours}h ({pct.toFixed(0)}%)
                    </span>
                  </div>
                </div>

                {/* 5-segment heat bar */}
                <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-stone-200">
                  <div
                    className={`h-full rounded-full transition-all ${
                      isOverload
                        ? "bg-accent"
                        : pct >= 80
                          ? "bg-stone-900"
                          : pct >= 50
                            ? "bg-stone-600"
                            : "bg-stone-400"
                    }`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
              </div>
            );
          })}

          <div className="flex flex-wrap items-center gap-3 border-t border-stone-200 pt-2.5 text-[11px] text-stone-600">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-stone-400" /> &lt;50%
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-stone-600" /> 50–79%
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-stone-900" /> 80–100%
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-accent">
              <span className="h-2.5 w-2.5 rounded-sm bg-accent" /> Quá tải
              (&gt;40h)
            </span>
          </div>
        </div>
      </StateContainer>
    </section>
  );
}
