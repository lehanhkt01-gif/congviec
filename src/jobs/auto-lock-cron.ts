import { TaskStatus } from "@prisma/client";
import cron from "node-cron";
import { prisma } from "@/lib/auth";
import { calculateOverdueMinutes, VN_TIMEZONE } from "@/lib/time-guard";

export interface AutoLockSweepResult {
  processedCount: number;
  lockedTaskIds: string[];
  executedAt: string;
}

/**
 * Scans all tasks past resultLockAt that are not yet finalized
 * (COMPLETED, COMPLETED_OVERDUE, INCOMPLETE_OVERDUE), locks them as
 * INCOMPLETE_OVERDUE, computes overdueMinutes, and writes AuditLog entries.
 */
export async function runAutoLockSweep(
  now: Date = new Date()
): Promise<AutoLockSweepResult> {
  const overdueTasks = await prisma.task.findMany({
    where: {
      resultLockAt: { lt: now },
      status: {
        notIn: [
          TaskStatus.COMPLETED,
          TaskStatus.COMPLETED_OVERDUE,
          TaskStatus.INCOMPLETE_OVERDUE,
        ],
      },
    },
    select: {
      id: true,
      code: true,
      dueAt: true,
      resultLockAt: true,
      status: true,
    },
  });

  const lockedTaskIds: string[] = [];

  for (const task of overdueTasks) {
    const overdueMinutes = calculateOverdueMinutes(task.dueAt, now, 0);

    await prisma.$transaction(async (tx) => {
      await tx.task.update({
        where: { id: task.id },
        data: {
          status: TaskStatus.INCOMPLETE_OVERDUE,
          isDefinitionLocked: true,
          isResultLocked: true,
          overdueMinutes,
          kpiPenaltyPercent: 25,
          reviewNote: "Hệ thống tự động chốt quá hạn (hết cửa sổ cập nhật T+1).",
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: null,
          action: "AUTO_LOCK_OVERDUE",
          entityType: "Task",
          entityId: task.id,
          details: {
            code: task.code,
            previousStatus: task.status,
            newStatus: TaskStatus.INCOMPLETE_OVERDUE,
            overdueMinutes,
            resultLockAt: task.resultLockAt.toISOString(),
            lockedAt: now.toISOString(),
          },
        },
      });
    });

    lockedTaskIds.push(task.id);
  }

  return {
    processedCount: lockedTaskIds.length,
    lockedTaskIds,
    executedAt: now.toISOString(),
  };
}

declare global {
  var __autoLockCronStarted: boolean | undefined;
}

/**
 * Registers node-cron schedules in Asia/Ho_Chi_Minh (UTC+7):
 * - Every 15 minutes
 * - Daily at 00:01 UTC+7
 */
export function startAutoLockCron(): void {
  if (globalThis.__autoLockCronStarted) {
    return;
  }

  globalThis.__autoLockCronStarted = true;

  cron.schedule(
    "*/15 * * * *",
    () => {
      void runAutoLockSweep().catch((err) => {
        console.error("[auto-lock-cron] 15m sweep error:", err);
      });
    },
    { timezone: VN_TIMEZONE }
  );

  cron.schedule(
    "1 0 * * *",
    () => {
      void runAutoLockSweep().catch((err) => {
        console.error("[auto-lock-cron] 00:01 daily sweep error:", err);
      });
    },
    { timezone: VN_TIMEZONE }
  );
}
