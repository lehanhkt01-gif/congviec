"use client";

import React from "react";
import { AlertCircle, Inbox, RefreshCw } from "lucide-react";
import { Button } from "./Button";

export interface StateContainerProps {
  loading?: boolean;
  error?: string | null;
  empty?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  onRetry?: () => void;
  loadingSkeleton?: React.ReactNode;
  children: React.ReactNode;
}

export function StateContainer({
  loading = false,
  error = null,
  empty = false,
  emptyTitle = "Chưa có dữ liệu",
  emptyDescription = "Không tìm thấy bản ghi phù hợp trong kỳ đang chọn.",
  emptyAction,
  onRetry,
  loadingSkeleton,
  children,
}: StateContainerProps) {
  if (loading) {
    if (loadingSkeleton) {
      return (
        <div aria-busy="true" aria-live="polite">
          {loadingSkeleton}
        </div>
      );
    }
    return (
      <div
        aria-busy="true"
        aria-live="polite"
        className="space-y-3 rounded-xl border border-stone-200 bg-surface-card p-5"
      >
        <div className="h-4 w-1/3 animate-pulse rounded bg-stone-200" />
        <div className="h-10 w-full animate-pulse rounded bg-stone-100" />
        <div className="h-10 w-5/6 animate-pulse rounded bg-stone-100" />
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="flex flex-col items-start justify-between gap-3 rounded-xl border border-accent/30 bg-accent-soft p-4 sm:flex-row sm:items-center"
      >
        <div className="flex items-start gap-3">
          <AlertCircle
            className="mt-0.5 h-5 w-5 shrink-0 text-accent"
            aria-hidden="true"
          />
          <div>
            <p className="text-sm font-semibold text-stone-900">
              Không thể tải dữ liệu
            </p>
            <p className="mt-0.5 text-xs text-stone-700">{error}</p>
          </div>
        </div>
        {onRetry ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={onRetry}
            icon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Thử lại
          </Button>
        ) : null}
      </div>
    );
  }

  if (empty) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-stone-300 bg-surface-card px-4 py-10 text-center">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-stone-500">
          <Inbox className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="text-sm font-semibold text-stone-900">{emptyTitle}</p>
        <p className="mt-1 max-w-sm text-xs text-stone-600">
          {emptyDescription}
        </p>
        {emptyAction ? <div className="mt-4">{emptyAction}</div> : null}
      </div>
    );
  }

  return <>{children}</>;
}
