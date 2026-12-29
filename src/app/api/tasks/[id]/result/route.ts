import { NextRequest, NextResponse } from "next/server";
import { TaskStatus } from "@prisma/client";
import { prisma } from "@/lib/auth";
import { canSubmitResult, RbacError, requireSession } from "@/lib/rbac";
import {
  assertResultEditable,
  calculateOverdueMinutes,
} from "@/lib/time-guard";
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

    if (!canSubmitResult(user, task)) {
      throw new RbacError(
        403,
        "Bạn không có quyền nộp kết quả cho nhiệm vụ này."
      );
    }

    const now = new Date();
    assertResultEditable(task, now);

    const body = await req.json();
    const resultSummary =
      typeof body.resultSummary === "string" ? body.resultSummary.trim() : "";

    if (!resultSummary) {
      return NextResponse.json(
        { error: "Vui lòng nhập tóm tắt kết quả thực hiện." },
        { status: 400 }
      );
    }

    const actualMinutes =
      body.actualMinutes !== undefined
        ? Math.max(1, Number(body.actualMinutes))
        : task.estimatedMinutes;

    const evidencesInput = Array.isArray(body.evidences) ? body.evidences : [];

    const autoApproveSetting = await prisma.systemSetting.findUnique({
      where: { key: "AUTO_APPROVE_SELF_REGISTERED" },
    });
    const isSelfRegistered = task.creatorId === task.assigneeId;
    const shouldAutoApprove =
      autoApproveSetting?.value === "true" && isSelfRegistered;

    const overdueMinutes = shouldAutoApprove
      ? calculateOverdueMinutes(task.dueAt, now, 0)
      : task.overdueMinutes;
    const isOverdue = overdueMinutes > 0;
    const nextStatus = shouldAutoApprove
      ? isOverdue
        ? TaskStatus.COMPLETED_OVERDUE
        : TaskStatus.COMPLETED
      : TaskStatus.PENDING_REVIEW;

    const updated = await prisma.$transaction(async (tx) => {
      if (evidencesInput.length > 0) {
        await tx.taskEvidence.createMany({
          data: evidencesInput
            .filter(
              (ev: { fileName?: string; fileUrl?: string }) =>
                typeof ev?.fileName === "string" &&
                typeof ev?.fileUrl === "string"
            )
            .map((ev: { fileName: string; fileUrl: string; note?: string }) => ({
              taskId: id,
              uploaderId: user.id,
              fileName: ev.fileName,
              fileUrl: ev.fileUrl,
              note: typeof ev.note === "string" ? ev.note : null,
            })),
        });
      }

      const saved = await tx.task.update({
        where: { id },
        data: {
          resultSummary,
          actualMinutes,
          submittedAt: now,
          status: nextStatus,
          ...(shouldAutoApprove
            ? {
                completedAt: now,
                overdueMinutes,
                kpiPenaltyPercent: isOverdue ? 25 : 0,
                isDefinitionLocked: true,
                isResultLocked: true,
                reviewNote:
                  "Tự động phê duyệt (chế độ Thủ trưởng bật cho công việc cán bộ tự đăng ký).",
              }
            : {}),
        },
        include: { evidences: true },
      });

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: shouldAutoApprove
            ? "AUTO_APPROVE_SELF_REGISTERED_TASK"
            : "SUBMIT_TASK_RESULT",
          entityType: "Task",
          entityId: id,
          details: {
            code: task.code,
            submittedAt: now.toISOString(),
            actualMinutes,
            evidenceCount: evidencesInput.length,
            autoApproved: shouldAutoApprove,
            status: nextStatus,
          },
        },
      });

      return saved;
    });

    return NextResponse.json({ task: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
