import { NextRequest, NextResponse } from "next/server";
import { Role, TaskStatus } from "@prisma/client";
import { prisma } from "@/lib/auth";
import { canApproveTask, RbacError, requireRole } from "@/lib/rbac";
import { calculateOverdueMinutes } from "@/lib/time-guard";
import { handleApiError } from "@/app/api/_lib/response";

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole([Role.EXECUTIVE, Role.DEPUTY, Role.STAFF]);
    if (user.role === Role.STAFF && !user.permissions?.canApprove) {
      throw new RbacError(
        403,
        "Bạn chưa được Thủ trưởng phân quyền duyệt công việc theo lô."
      );
    }
    const body = await req.json();

    const taskIds: string[] = Array.isArray(body.taskIds)
      ? body.taskIds.filter((id: unknown) => typeof id === "string")
      : [];

    if (taskIds.length === 0) {
      return NextResponse.json(
        { error: "Danh sách nhiệm vụ cần duyệt không được trống." },
        { status: 400 }
      );
    }

    const reviewNote =
      typeof body.reviewNote === "string"
        ? body.reviewNote.trim()
        : "Phê duyệt nhanh theo lô.";

    const tasks = await prisma.task.findMany({
      where: {
        id: { in: taskIds },
        status: TaskStatus.PENDING_REVIEW,
      },
    });

    const now = new Date();
    const approvedIds: string[] = [];

    for (const task of tasks) {
      if (!canApproveTask(user, task)) {
        continue;
      }

      const effectiveEndAt = task.submittedAt ?? now;
      const overdueMinutes = calculateOverdueMinutes(task.dueAt, effectiveEndAt, 0);
      const isOverdue = overdueMinutes > 0;
      const nextStatus = isOverdue
        ? TaskStatus.COMPLETED_OVERDUE
        : TaskStatus.COMPLETED;
      const kpiPenaltyPercent = isOverdue ? 25 : 0;

      await prisma.$transaction(async (tx) => {
        await tx.task.update({
          where: { id: task.id },
          data: {
            status: nextStatus,
            approverId: user.id,
            completedAt: now,
            overdueMinutes,
            kpiPenaltyPercent,
            isDefinitionLocked: true,
            isResultLocked: true,
            reviewNote,
          },
        });

        await tx.auditLog.create({
          data: {
            actorId: user.id,
            action: "BATCH_APPROVE_TASK",
            entityType: "Task",
            entityId: task.id,
            details: {
              code: task.code,
              status: nextStatus,
              overdueMinutes,
              kpiPenaltyPercent,
            },
          },
        });
      });

      approvedIds.push(task.id);
    }

    return NextResponse.json({
      approvedCount: approvedIds.length,
      approvedIds,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
