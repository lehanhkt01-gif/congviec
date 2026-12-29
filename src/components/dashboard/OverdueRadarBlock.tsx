"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, Clock3, ShieldAlert } from "lucide-react";
import type { OverdueRadarItem } from "@/components/types";
import {
  formatOverdueLabel,
  formatVietnamDateTime,
} from "@/components/utils/time";
import { StateContainer } from "@/components/ui/StateContainer";
import { Badge } from "@/components/ui/Badge";

export interface OverdueRadarBlockProps {
  items?: OverdueRadarItem[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

export function OverdueRadarBlock({
  items = [],
  loading,
  error,
  onRetry,
}: OverdueRadarBlockProps) {
  return (
    <section className="rounded-xl border border-stone-200 bg-surface-card p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-accent" aria-hidden="true" />
          <h2 className="text-sm font-bold text-stone-900">
            Radar cảnh báo quá hạn &amp; sắp chốt T+1
          </h2>
        </div>
        {items.length > 0 ? (
          <Badge tone="solid-accent">{items.length} cảnh báo</Badge>
        ) : null}
      </div>

      <StateContainer
        loading={loading}
        error={error}
        empty={!loading && !error && items.length === 0}
        emptyTitle="Không có nhiệm vụ quá hạn hoặc sắp chốt T+1"
        emptyDescription="Tất cả nhiệm vụ trong phạm vi theo dõi đều đang đúng tiến độ."
        onRetry={onRetry}
      >
        <div className="space-y-2.5">
          {items.map((item) => {
            const isOverdue = item.urgency === "OVERDUE" || item.overdueMinutes > 0;
            return (
              <Link
                key={item.id}
                href={`/tasks?highlight=${item.id}`}
                className="block rounded-lg border border-stone-200 bg-surface-warm/70 p-3 transition-all hover:border-accent/40 hover:bg-accent-soft/30 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[11px] font-bold text-stone-500">
                        {item.code}
                      </span>
                      <span className="text-stone-300">·</span>
                      <span className="truncate text-xs font-semibold text-stone-700">
                        {item.assigneeName}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-sm font-bold text-stone-900">
                      {item.title}
                    </p>
                  </div>

                  {isOverdue ? (
                    <Badge tone="solid-accent">
                      <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                      <span>{formatOverdueLabel(item.overdueMinutes)}</span>
                    </Badge>
                  ) : (
                    <Badge tone="accent">
                      <Clock3 className="h-3 w-3" aria-hidden="true" />
                      <span>
                        Sắp chốt T+1
                        {typeof item.minutesToLock === "number"
                          ? ` (${Math.max(1, Math.floor(item.minutesToLock / 60))}g ${item.minutesToLock % 60}p)`
                          : ""}
                      </span>
                    </Badge>
                  )}
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-stone-600">
                  <span>Hạn gốc: {formatVietnamDateTime(item.dueAt)}</span>
                  <span>
                    Khóa kết quả T+1: {formatVietnamDateTime(item.resultLockAt)}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </StateContainer>
    </section>
  );
}
