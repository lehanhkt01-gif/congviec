"use client";

import React from "react";
import { Clock } from "lucide-react";
import type { HourBreakdownData } from "@/components/types";
import { StateContainer } from "@/components/ui/StateContainer";

export interface HourBreakdownBlockProps {
  data?: HourBreakdownData | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

export function HourBreakdownBlock({
  data,
  loading,
  error,
  onRetry,
}: HourBreakdownBlockProps) {
  const isEmpty = !loading && !error && (!data || data.totalHours === 0);

  return (
    <section className="rounded-xl border border-stone-200 bg-surface-card p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-accent" aria-hidden="true" />
          <h2 className="text-sm font-bold text-stone-900">
            Cơ cấu giờ Sản phẩm vs Họp
          </h2>
        </div>
        {data ? (
          <span className="text-xs font-bold text-stone-800">
            Tổng: {data.totalHours.toFixed(1)}g
          </span>
        ) : null}
      </div>

      <StateContainer
        loading={loading}
        error={error}
        empty={isEmpty}
        emptyTitle="Chưa có giờ công việc"
        emptyDescription="Chưa có dữ liệu giờ sản phẩm (PRODUCT) hoặc giờ họp (MEETING)."
        onRetry={onRetry}
      >
        {data ? (
          <div className="space-y-4">
            {/* Stacked Ratio Bar */}
            <div className="flex h-5 w-full overflow-hidden rounded-lg border border-stone-200 bg-surface-muted">
              <div
                className="flex items-center justify-center bg-purple-600 text-[10px] font-bold text-white transition-all"
                style={{ width: `${data.productPercent}%` }}
                title={`Giờ sản phẩm: ${data.productPercent.toFixed(1)}%`}
              >
                {data.productPercent >= 15
                  ? `${data.productPercent.toFixed(0)}%`
                  : ""}
              </div>
              <div
                className="flex items-center justify-center bg-[#0F2942] text-[10px] font-bold text-white transition-all"
                style={{ width: `${data.meetingPercent}%` }}
                title={`Giờ họp: ${data.meetingPercent.toFixed(1)}%`}
              >
                {data.meetingPercent >= 15
                  ? `${data.meetingPercent.toFixed(0)}%`
                  : ""}
              </div>
            </div>

            {/* Detail Cards */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-stone-200 bg-surface-warm p-3">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-purple-600" />
                  <span className="text-xs font-semibold text-stone-700">
                    Sản phẩm (PRODUCT)
                  </span>
                </div>
                <p className="mt-1.5 text-lg font-extrabold text-purple-700">
                  {data.productHours.toFixed(1)} giờ
                </p>
                <p className="text-[11px] text-stone-500">
                  {data.productPercent.toFixed(1)}% tổng thời gian
                </p>
              </div>

              <div className="rounded-lg border border-stone-200 bg-surface-warm p-3">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#0F2942]" />
                  <span className="text-xs font-semibold text-stone-700">
                    Họp / Điều hành (MEETING)
                  </span>
                </div>
                <p className="mt-1.5 text-lg font-extrabold text-[#0F2942]">
                  {data.meetingHours.toFixed(1)} giờ
                </p>
                <p className="text-[11px] text-stone-500">
                  {data.meetingPercent.toFixed(1)}% tổng thời gian
                </p>
              </div>
            </div>
          </div>
        ) : null}
      </StateContainer>
    </section>
  );
}
