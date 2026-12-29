import { NextRequest, NextResponse } from "next/server";
import { TaskStatus } from "@prisma/client";
import { prisma } from "@/lib/auth";
import { canApproveTask, RbacError, requireSession } from "@/lib/rbac";
import { calculateOverdueMinutes } from "@/lib/time-guard";
import { handleApiError } from "@/app/api/_lib/response";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const user = await requireSession();
    const { id } = await context.params;

    const task = await prisma.task.findUnique({ where: { id } });
    if (!task) {
      return NextResponse.json(
        { error: "Không tìm thấy nhiệm vụ." },
        { status: 404 }
      );
    }

    // Zero-Trust: STAFF (especially for HARD tasks) and GUEST are strictly blocked
    if (!canApproveTask(user, task)) {
      throw new RbacError(
        403,
        "Bạn không có quyền phê duyệt hoặc trả lại nhiệm vụ này."
      );
    }

    const body = await req.json();
    const decision = body.decision === "RETURN" ? "RETURN" : "APPROVE";
    const reviewNote =
      typeof body.reviewNote === "string" ? body.reviewNote.trim() : null;

    const now = new Date();

    if (decision === "RETURN") {
      const returned = await prisma.$transaction(async (tx) => {
        const saved = await tx.task.update({
          where: { id },
          data: {
            status: TaskStatus.RETURNED,
            approverId: user.id,
            reviewNote: reviewNote || "Yêu cầu bổ sung kết quả / minh chứng.",
          },
        });

        await tx.auditLog.create({
          data: {
            actorId: user.id,
            action: "RETURN_TASK",
            entityType: "Task",
            entityId: id,
            details: { code: task.code, reviewNote },
          },
        });

        return saved;
      });

      return NextResponse.json({ task: returned });
    }

    // APPROVE: Exclude leadership review wait time by measuring against submittedAt
    const effectiveEndAt = task.submittedAt ?? now;
    const overdueMinutes = calculateOverdueMinutes(task.dueAt, effectiveEndAt, 0);
    const isOverdue = overdueMinutes > 0;
    const nextStatus = isOverdue
      ? TaskStatus.COMPLETED_OVERDUE
      : TaskStatus.COMPLETED;

    const requestedPenalty = Number(body.kpiPenaltyPercent ?? 0);
    const kpiPenaltyPercent = isOverdue
      ? Math.max(25, Math.min(100, Number.isFinite(requestedPenalty) ? requestedPenalty : 25))
      : Math.max(0, Math.min(100, Number.isFinite(requestedPenalty) ? requestedPenalty : 0));

    const approved = await prisma.$transaction(async (tx) => {
      const saved = await tx.task.update({
        where: { id },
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
          action: "APPROVE_TASK",
          entityType: "Task",
          entityId: id,
          details: {
            code: task.code,
            status: nextStatus,
            overdueMinutes,
            kpiPenaltyPercent,
          },
        },
      });

      return saved;
    });

    return NextResponse.json({ task: approved });
  } catch (error) {
    return handleApiError(error);
  }
}
