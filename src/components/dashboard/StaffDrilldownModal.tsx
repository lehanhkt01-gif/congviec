"use client";

import React, { useEffect, useState } from "react";
import type { ReportPeriod, StaffProgressItem, TaskItem } from "@/components/types";
import { formatVietnamDateTime, getComplexityLabel } from "@/components/utils/time";
import { Modal } from "@/components/ui/Modal";
import { StateContainer } from "@/components/ui/StateContainer";
import { TaskStatusBadge } from "@/components/TaskStatusBadge";
import { Badge } from "@/components/ui/Badge";

export interface StaffDrilldownModalProps {
  staff: StaffProgressItem | null;
  period: ReportPeriod;
  from?: string;
  to?: string;
  onClose: () => void;
}

export function StaffDrilldownModal({
  staff,
  period,
  from,
  to,
  onClose,
}: StaffDrilldownModalProps) {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function fetchStaffTasks() {
    if (!staff) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        assigneeId: staff.userId,
        period,
      });
      if (period === "custom" && from && to) {
        params.set("from", from);
        params.set("to", to);
      }
      const res = await fetch(`/api/tasks?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error ?? "Không thể tải danh sách nhiệm vụ.");
      }
      const data = await res.json();
      setTasks(Array.isArray(data?.tasks) ? data.tasks : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lỗi tải dữ liệu.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (staff) {
      fetchStaffTasks();
    } else {
      setTasks([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staff?.userId, period, from, to]);

  return (
    <Modal
      open={Boolean(staff)}
      onClose={onClose}
      title={staff ? `Chi tiết: ${staff.name}` : ""}
      subtitle={
        staff
          ? `${staff.position} · Điểm KPI: ${staff.kpiScore.toFixed(1)}đ · ${staff.completedTasks}/${staff.totalTasks} việc`
          : undefined
      }
      maxWidthClass="max-w-2xl"
    >
      <StateContainer
        loading={loading}
        error={error}
        empty={!loading && !error && tasks.length === 0}
        emptyTitle="Chưa có nhiệm vụ trong kỳ"
        emptyDescription="Cán bộ này chưa có nhiệm vụ được ghi nhận trong kỳ báo cáo đang chọn."
        onRetry={fetchStaffTasks}
      >
        <div className="space-y-2.5">
          {tasks.map((task) => (
            <div
              key={task.id}
              className="rounded-lg border border-stone-200 bg-surface-warm p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[11px] font-bold text-stone-500">
                    {task.code}
                  </span>
                  <Badge tone="neutral">
                    {getComplexityLabel(task.complexity)}
                  </Badge>
                </div>
                <TaskStatusBadge
                  status={task.status}
                  dueAt={task.dueAt}
                  overdueMinutes={task.overdueMinutes}
                  isDefinitionLocked={task.isDefinitionLocked}
                />
              </div>
              <p className="mt-1.5 text-sm font-bold text-stone-900">
                {task.title}
              </p>
              <p className="mt-1 text-[11px] text-stone-600">
                Hạn xử lý: {formatVietnamDateTime(task.dueAt)}
              </p>
            </div>
          ))}
        </div>
      </StateContainer>
    </Modal>
  );
}
