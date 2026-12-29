"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, Clock, Lock, XCircle } from "lucide-react";
import type { TaskStatus } from "@/components/types";
import {
  formatOverdueLabel,
  getEffectiveOverdueMinutes,
  getStatusLabel,
  isDefinitionLockedClient,
} from "@/components/utils/time";
import { Badge } from "@/components/ui/Badge";

export interface TaskStatusBadgeProps {
  status: TaskStatus;
  dueAt: string;
  overdueMinutes: number;
  isDefinitionLocked?: boolean;
  showLockBadge?: boolean;
}

export function TaskStatusBadge({
  status,
  dueAt,
  overdueMinutes,
  isDefinitionLocked,
  showLockBadge = false,
}: TaskStatusBadgeProps) {
  const effectiveOverdue = getEffectiveOverdueMinutes(
    dueAt,
    status,
    overdueMinutes
  );
  const info = getStatusLabel(status, effectiveOverdue);
  const locked = isDefinitionLockedClient(dueAt, isDefinitionLocked);

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {status === "COMPLETED" ? (
        <Badge tone="blue">
          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
          <span>{info.label}</span>
        </Badge>
      ) : status === "COMPLETED_OVERDUE" ? (
        <Badge tone="accent">
          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
          <span>{info.label}</span>
        </Badge>
      ) : status === "INCOMPLETE_OVERDUE" ? (
        <Badge tone="solid-accent">
          <XCircle className="h-3 w-3" aria-hidden="true" />
          <span>{info.label}</span>
        </Badge>
      ) : (
        <Badge tone={status === "RETURNED" ? "accent" : "neutral"}>
          <Clock className="h-3 w-3" aria-hidden="true" />
          <span>{info.label}</span>
        </Badge>
      )}

      {/* Live overdue clock when not yet finalized into COMPLETED_OVERDUE / INCOMPLETE_OVERDUE */}
      {effectiveOverdue > 0 &&
      status !== "COMPLETED_OVERDUE" &&
      status !== "INCOMPLETE_OVERDUE" &&
      status !== "COMPLETED" ? (
        <Badge tone="solid-accent">
          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
          <span>{formatOverdueLabel(effectiveOverdue)}</span>
        </Badge>
      ) : null}

      {showLockBadge && locked ? (
        <Badge tone="neutral">
          <Lock className="h-3 w-3" aria-hidden="true" />
          <span>Đã khóa sửa gốc</span>
        </Badge>
      ) : null}
    </div>
  );
}
