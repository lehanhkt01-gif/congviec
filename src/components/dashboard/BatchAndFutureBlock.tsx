"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CalendarClock, CheckCheck, CheckSquare, Square } from "lucide-react";
import type { Role, TaskItem } from "@/components/types";
import {
  formatVietnamDateTime,
  getComplexityLabel,
  getHourTypeLabel,
} from "@/components/utils/time";
import { StateContainer } from "@/components/ui/StateContainer";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

export interface BatchAndFutureBlockProps {
  role: Role;
  pendingReviewTasks?: TaskItem[];
  futureTasks?: TaskItem[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onBatchApproved: () => void;
}

export function BatchAndFutureBlock({
  role,
  pendingReviewTasks = [],
  futureTasks = [],
  loading,
  error,
  onRetry,
  onBatchApproved,
}: BatchAndFutureBlockProps) {
  const canBatchApprove = role === "EXECUTIVE" || role === "DEPUTY";
  const [activeTab, setActiveTab] = useState<"batch" | "future">(
    canBatchApprove ? "batch" : "future"
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [batchSuccess, setBatchSuccess] = useState<string | null>(null);

  const currentTab = canBatchApprove ? activeTab : "future";

  function toggleSelect(id: string) {
    setBatchSuccess(null);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function toggleSelectAll() {
    setBatchSuccess(null);
    if (selectedIds.length === pendingReviewTasks.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(pendingReviewTasks.map((t) => t.id));
    }
  }

  async function handleBatchApprove() {
    if (selectedIds.length === 0) return;
    setSubmitting(true);
    setBatchError(null);
    setBatchSuccess(null);

    try {
      const res = await fetch("/api/tasks/batch-approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskIds: selectedIds }),
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBatchError(
          payload?.error ?? "Không thể duyệt theo lô. Vui lòng thử lại."
        );
        return;
      }

      setBatchSuccess(
        `Đã duyệt thành công ${payload?.approvedCount ?? selectedIds.length} nhiệm vụ.`
      );
      setSelectedIds([]);
      onBatchApproved();
    } catch {
      setBatchError("Lỗi kết nối khi duyệt nhanh theo lô.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="rounded-xl border border-stone-200 bg-surface-card p-4 sm:p-5">
      {/* Tab Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
        <div className="flex items-center gap-1.5">
          {canBatchApprove ? (
            <button
              type="button"
              onClick={() => setActiveTab("batch")}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                currentTab === "batch"
                  ? "bg-accent text-white"
                  : "bg-surface-muted text-stone-700 hover:bg-stone-200"
              }`}
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Duyệt nhanh theo lô ({pendingReviewTasks.length})</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => setActiveTab("future")}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              currentTab === "future"
                ? "bg-accent text-white"
                : "bg-surface-muted text-stone-700 hover:bg-stone-200"
            }`}
          >
            <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kế hoạch tương lai ({futureTasks.length})</span>
          </button>
        </div>

        {currentTab === "batch" &&
        canBatchApprove &&
        pendingReviewTasks.length > 0 ? (
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={toggleSelectAll}
              disabled={submitting}
            >
              {selectedIds.length === pendingReviewTasks.length
                ? "Bỏ chọn tất cả"
                : "Chọn tất cả"}
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={submitting}
              disabled={selectedIds.length === 0}
              onClick={handleBatchApprove}
              icon={<CheckCheck className="h-3.5 w-3.5" />}
            >
              Duyệt ({selectedIds.length})
            </Button>
          </div>
        ) : null}
      </div>

      {batchError ? (
        <div
          role="alert"
          className="mb-3 rounded-lg border border-accent/30 bg-accent-soft px-3 py-2 text-xs font-medium text-accent"
        >
          {batchError}
        </div>
      ) : null}

      {batchSuccess ? (
        <div
          role="status"
          className="mb-3 rounded-lg border border-stone-300 bg-surface-muted px-3 py-2 text-xs font-semibold text-stone-900"
        >
          {batchSuccess}
        </div>
      ) : null}

      {currentTab === "batch" && canBatchApprove ? (
        <StateContainer
          loading={loading}
          error={error}
          empty={!loading && !error && pendingReviewTasks.length === 0}
          emptyTitle="Không có nhiệm vụ chờ duyệt"
          emptyDescription="Tất cả kết quả cán bộ nộp lên đã được xử lý."
          onRetry={onRetry}
        >
          <div className="space-y-2">
            {pendingReviewTasks.map((task) => {
              const checked = selectedIds.includes(task.id);
              return (
                <div
                  key={task.id}
                  onClick={() => toggleSelect(task.id)}
                  role="checkbox"
                  aria-checked={checked}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === " " || e.key === "Enter") {
                      e.preventDefault();
                      toggleSelect(task.id);
                    }
                  }}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    checked
                      ? "border-accent bg-accent-soft/40"
                      : "border-stone-200 bg-surface-warm/60 hover:border-stone-300 hover:bg-surface-muted"
                  }`}
                >
                  <span className="mt-0.5 text-accent">
                    {checked ? (
                      <CheckSquare className="h-4 w-4" />
                    ) : (
                      <Square className="h-4 w-4 text-stone-400" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] font-bold text-stone-500">
                        {task.code}
                      </span>
                      <Badge tone="neutral">
                        {getComplexityLabel(task.complexity)}
                      </Badge>
                      <span className="text-xs font-semibold text-stone-700">
                        {task.assignee?.name ?? "Cán bộ"}
                      </span>
                    </div>
                    <p className="mt-0.5 text-sm font-bold text-stone-900">
                      {task.title}
                    </p>
                    {task.resultSummary ? (
                      <p className="mt-1 line-clamp-2 text-xs text-stone-600">
                        Kết quả: {task.resultSummary}
                      </p>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </StateContainer>
      ) : (
        <StateContainer
          loading={loading}
          error={error}
          empty={!loading && !error && futureTasks.length === 0}
          emptyTitle="Chưa có kế hoạch tương lai"
          emptyDescription="Các nhiệm vụ được đăng ký hoặc giao cho ngày sắp tới sẽ hiển thị tại đây."
          emptyAction={
            role !== "GUEST" ? (
              <Link href="/tasks/new">
                <Button variant="primary" size="sm">
                  Đăng ký nhiệm vụ mới
                </Button>
              </Link>
            ) : null
          }
          onRetry={onRetry}
        >
          <div className="space-y-2.5">
            {futureTasks.map((task) => (
              <div
                key={task.id}
                className="rounded-lg border border-stone-200 bg-surface-warm/60 p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[11px] font-bold text-stone-500">
                      {task.code}
                    </span>
                    <Badge tone="neutral">
                      {getHourTypeLabel(task.hourType)}
                    </Badge>
                    <Badge tone="neutral">
                      {getComplexityLabel(task.complexity)}
                    </Badge>
                  </div>
                  <span className="text-[11px] font-semibold text-stone-600">
                    {task.assignee?.name ?? "—"}
                  </span>
                </div>
                <p className="mt-1 text-sm font-bold text-stone-900">
                  {task.title}
                </p>
                <p className="mt-1 text-[11px] text-stone-600">
                  Bắt đầu: {formatVietnamDateTime(task.startAt)} · Hạn:{" "}
                  {formatVietnamDateTime(task.dueAt)}
                </p>
              </div>
            ))}
          </div>
        </StateContainer>
      )}
    </section>
  );
}
