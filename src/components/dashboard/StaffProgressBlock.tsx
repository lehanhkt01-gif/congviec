"use client";

import React from "react";
import { ChevronRight, Users } from "lucide-react";
import type { StaffProgressItem } from "@/components/types";
import { getRoleLabel } from "@/components/utils/time";
import { StateContainer } from "@/components/ui/StateContainer";
import { Badge } from "@/components/ui/Badge";

export interface StaffProgressBlockProps {
  items?: StaffProgressItem[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onDrillDown: (staff: StaffProgressItem) => void;
}

export function StaffProgressBlock({
  items = [],
  loading,
  error,
  onRetry,
  onDrillDown,
}: StaffProgressBlockProps) {
  return (
    <section className="rounded-xl border border-stone-200 bg-surface-card p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-accent" aria-hidden="true" />
          <h2 className="text-sm font-bold text-stone-900">
            Tiến độ từng cán bộ
          </h2>
        </div>
        <span className="text-[11px] font-medium text-stone-500">
          Chạm để xem chi tiết
        </span>
      </div>

      <StateContainer
        loading={loading}
        error={error}
        empty={!loading && !error && items.length === 0}
        emptyTitle="Chưa có dữ liệu tiến độ cán bộ"
        emptyDescription="Chưa có nhiệm vụ nào được phân công trong kỳ báo cáo này."
        onRetry={onRetry}
      >
        <div className="space-y-2.5">
          {items.map((staff) => (
            <button
              key={staff.userId}
              type="button"
              onClick={() => onDrillDown(staff)}
              className="group flex w-full flex-col gap-2 rounded-lg border border-stone-200 bg-surface-warm/60 p-3 text-left transition-all hover:border-stone-400 hover:bg-surface-muted active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="break-words text-sm font-bold text-stone-900">
                      {staff.name}
                    </span>
                    <Badge tone="neutral">{getRoleLabel(staff.role)}</Badge>
                  </div>
                  <p className="mt-0.5 break-words text-[11px] text-stone-600">
                    {staff.position}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
                  <div className="text-right">
                    <p className="text-sm font-extrabold text-accent">
                      {staff.kpiScore.toFixed(1)}đ
                    </p>
                    <p className="text-[11px] text-stone-500">
                      {staff.completedTasks}/{staff.totalTasks} việc
                    </p>
                  </div>
                  <ChevronRight
                    className="h-4 w-4 text-stone-400 transition-transform group-hover:translate-x-0.5 group-hover:text-stone-700"
                    aria-hidden="true"
                  />
                </div>
              </div>

              {/* Progress bar */}
              <div className="space-y-1">
                <div className="h-2 w-full overflow-hidden rounded-full bg-stone-200">
                  <div
                    className="h-full rounded-full bg-stone-900 transition-all"
                    style={{
                      width: `${Math.min(100, Math.max(0, staff.completionRate))}%`,
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-stone-600">
                  <span>Hoàn thành: {staff.completionRate.toFixed(0)}%</span>
                  <span>
                    Đúng hạn: {staff.onTimeTasks} ·{" "}
                    <span
                      className={
                        staff.overdueTasks > 0 ? "font-semibold text-accent" : ""
                      }
                    >
                      Quá hạn: {staff.overdueTasks}
                    </span>
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </StateContainer>
    </section>
  );
}
