import { NextRequest, NextResponse } from "next/server";
import {
  Complexity,
  HourType,
  LockWindowMode,
  Prisma,
  TaskStatus,
} from "@prisma/client";
import { formatInTimeZone } from "date-fns-tz";
import { prisma } from "@/lib/auth";
import {
  canAssignTaskToUser,
  canEditTaskDefinition,
  canSubmitResult,
  isGuest,
  RbacError,
  requireSession,
} from "@/lib/rbac";
import {
  assertDefinitionEditable,
  assertResultEditable,
  calculateOverdueMinutes,
  computeResultLockAt,
  validateScheduledDate,
  VN_TIMEZONE,
} from "@/lib/time-guard";
import { handleApiError } from "@/app/api/_lib/response";

type ConfirmActionType = "create_task" | "update_task" | "submit_task_result";

export async function POST(req: NextRequest) {
  try {
    const user = await requireSession();

    if (isGuest(user)) {
      throw new RbacError(
        403,
        "Tài khoản Khách (GUEST) chỉ có quyền xem, không thể xác nhận thao tác ghi."
      );
    }

    const body = (await req.json()) as {
      action?: {
        type?: unknown;
        payload?: unknown;
      };
    };

    const actionType = body.action?.type;
    const payload = body.action?.payload;

    if (
      (actionType !== "create_task" &&
        actionType !== "update_task" &&
        actionType !== "submit_task_result") ||
      !payload ||
      typeof payload !== "object"
    ) {
      return NextResponse.json(
        { error: "Dữ liệu xác nhận hành động không hợp lệ." },
        { status: 400 }
      );
    }

    const typedAction = actionType as ConfirmActionType;
    const data = payload as Record<string, unknown>;
    const now = new Date();

    if (typedAction === "create_task") {
      const title = typeof data.title === "string" ? data.title.trim() : "";
      if (!title) {
        return NextResponse.json(
          { error: "Tiêu đề nhiệm vụ là bắt buộc." },
          { status: 400 }
        );
      }

      const description =
        typeof data.description === "string" && data.description.trim()
          ? data.description.trim()
          : title;

      const assigneeId =
        typeof data.assigneeId === "string" && data.assigneeId.trim()
          ? data.assigneeId.trim()
          : user.id;

      const assignee = await prisma.user.findUnique({
        where: { id: assigneeId },
        select: { id: true, isActive: true, deletedAt: true, orgCode: true },
      });
      if (!assignee || !assignee.isActive || assignee.deletedAt) {
        return NextResponse.json(
          { error: "Người thực hiện không tồn tại hoặc đã bị khóa." },
          { status: 400 }
        );
      }

      if (!canAssignTaskToUser(user, assignee)) {
        throw new RbacError(
          403,
          "Bạn không có quyền giao nhiệm vụ cho cán bộ này."
        );
      }

      const scheduledDate = validateScheduledDate(
        typeof data.scheduledDate === "string"
          ? data.scheduledDate
          : now.toISOString(),
        now
      );

      const startAt =
        typeof data.startAt === "string" ? new Date(data.startAt) : scheduledDate;
      const dueAt =
        typeof data.dueAt === "string"
          ? new Date(data.dueAt)
          : new Date(scheduledDate.getTime() + 9 * 60 * 60 * 1000);

      if (
        Number.isNaN(startAt.getTime()) ||
        Number.isNaN(dueAt.getTime()) ||
        dueAt.getTime() <= startAt.getTime()
      ) {
        return NextResponse.json(
          { error: "Thời hạn hoàn thành (dueAt) phải sau thời điểm bắt đầu." },
          { status: 400 }
        );
      }

      const modeSetting = await prisma.systemSetting.findUnique({
        where: { key: "LOCK_WINDOW_MODE" },
      });
      const lockMode =
        modeSetting?.value === LockWindowMode.WORKING_DAY
          ? LockWindowMode.WORKING_DAY
          : LockWindowMode.CALENDAR_DAY;
      const resultLockAt = computeResultLockAt(dueAt, lockMode);

      const complexity = Object.values(Complexity).includes(
        data.complexity as Complexity
      )
        ? (data.complexity as Complexity)
        : Complexity.NORMAL;
      const hourType = Object.values(HourType).includes(data.hourType as HourType)
        ? (data.hourType as HourType)
        : HourType.PRODUCT;
      const estimatedMinutes = Math.max(
        15,
        Number.isFinite(Number(data.estimatedMinutes))
          ? Math.round(Number(data.estimatedMinutes))
          : 120
      );

      const yearStr = formatInTimeZone(now, VN_TIMEZONE, "yyyy");
      const randomSuffix = String(Math.floor(1000 + Math.random() * 9000));
      const timeTail = Date.now().toString().slice(-3);
      const code = `CV-${yearStr}-${randomSuffix}-${timeTail}`;

      const task = await prisma.$transaction(async (tx) => {
        const created = await tx.task.create({
          data: {
            code,
            title,
            description,
            catalogId:
              typeof data.catalogId === "string" ? data.catalogId : null,
            assigneeId: assignee.id,
            creatorId: user.id,
            scheduledDate,
            startAt,
            dueAt,
            resultLockAt,
            complexity,
            hourType,
            estimatedMinutes,
            status: TaskStatus.SCHEDULED,
          },
        });

        await tx.auditLog.create({
          data: {
            actorId: user.id,
            action: "AI_CREATE_TASK",
            entityType: "Task",
            entityId: created.id,
            details: {
              code: created.code,
              assigneeId: created.assigneeId,
              scheduledDate: created.scheduledDate.toISOString(),
              dueAt: created.dueAt.toISOString(),
              resultLockAt: created.resultLockAt.toISOString(),
              via: "AI_ASSISTANT",
            } as Prisma.InputJsonValue,
          },
        });

        await tx.aiChatLog.create({
          data: {
            userId: user.id,
            role: "assistant",
            content: `Đã tạo nhiệm vụ [${created.code}] ${created.title}`,
            toolCalls: {
              action: "AI_CREATE_TASK",
              taskId: created.id,
              code: created.code,
            },
            status: "CONFIRMED",
          },
        });

        return created;
      });

      return NextResponse.json(
        {
          ok: true,
          message: `Đã tạo nhiệm vụ [${task.code}] ${task.title}.`,
          task,
        },
        { status: 201 }
      );
    }

    if (typedAction === "update_task") {
      const taskId = typeof data.taskId === "string" ? data.taskId.trim() : "";
      if (!taskId) {
        return NextResponse.json(
          { error: "Thiếu mã định danh nhiệm vụ (taskId)." },
          { status: 400 }
        );
      }

      const existing = await prisma.task.findUnique({
        where: { id: taskId },
        include: { assignee: { select: { orgCode: true } } },
      });
      if (!existing) {
        return NextResponse.json(
          { error: "Không tìm thấy nhiệm vụ." },
          { status: 404 }
        );
      }

      const within24h =
        existing.createdAt instanceof Date &&
        now.getTime() - existing.createdAt.getTime() <= 24 * 60 * 60 * 1000;

      if (
        !canEditTaskDefinition(user, {
          ...existing,
          within24h,
          assigneeOrgCode: existing.assignee?.orgCode ?? null,
        })
      ) {
        throw new RbacError(
          403,
          "Bạn không có quyền sửa thông tin gốc của nhiệm vụ này."
        );
      }

      assertDefinitionEditable(existing, now);

      const nextStartAt =
        typeof data.startAt === "string"
          ? new Date(data.startAt)
          : existing.startAt;
      const nextDueAt =
        typeof data.dueAt === "string" ? new Date(data.dueAt) : existing.dueAt;

      if (
        Number.isNaN(nextStartAt.getTime()) ||
        Number.isNaN(nextDueAt.getTime()) ||
        nextDueAt.getTime() <= nextStartAt.getTime()
      ) {
        return NextResponse.json(
          { error: "Thời hạn hoàn thành phải sau thời điểm bắt đầu." },
          { status: 400 }
        );
      }

      const nextScheduledDate =
        typeof data.scheduledDate === "string"
          ? validateScheduledDate(data.scheduledDate, now)
          : existing.scheduledDate;

      let nextResultLockAt = existing.resultLockAt;
      if (typeof data.dueAt === "string") {
        const modeSetting = await prisma.systemSetting.findUnique({
          where: { key: "LOCK_WINDOW_MODE" },
        });
        const lockMode =
          modeSetting?.value === LockWindowMode.WORKING_DAY
            ? LockWindowMode.WORKING_DAY
            : LockWindowMode.CALENDAR_DAY;
        nextResultLockAt = computeResultLockAt(nextDueAt, lockMode);
      }

      const updated = await prisma.$transaction(async (tx) => {
        const saved = await tx.task.update({
          where: { id: existing.id },
          data: {
            title:
              typeof data.title === "string" && data.title.trim()
                ? data.title.trim()
                : existing.title,
            description:
              typeof data.description === "string" && data.description.trim()
                ? data.description.trim()
                : existing.description,
            scheduledDate: nextScheduledDate,
            startAt: nextStartAt,
            dueAt: nextDueAt,
            resultLockAt: nextResultLockAt,
            complexity: Object.values(Complexity).includes(
              data.complexity as Complexity
            )
              ? (data.complexity as Complexity)
              : existing.complexity,
            hourType: Object.values(HourType).includes(data.hourType as HourType)
              ? (data.hourType as HourType)
              : existing.hourType,
            estimatedMinutes:
              data.estimatedMinutes !== undefined &&
              Number.isFinite(Number(data.estimatedMinutes))
                ? Math.max(15, Math.round(Number(data.estimatedMinutes)))
                : existing.estimatedMinutes,
          },
        });

        await tx.auditLog.create({
          data: {
            actorId: user.id,
            action: "AI_UPDATE_TASK",
            entityType: "Task",
            entityId: saved.id,
            details: {
              code: saved.code,
              via: "AI_ASSISTANT",
            },
          },
        });

        await tx.aiChatLog.create({
          data: {
            userId: user.id,
            role: "assistant",
            content: `Đã cập nhật nhiệm vụ [${saved.code}] ${saved.title}`,
            toolCalls: {
              action: "AI_UPDATE_TASK",
              taskId: saved.id,
              code: saved.code,
            },
            status: "CONFIRMED",
          },
        });

        return saved;
      });

      return NextResponse.json({
        ok: true,
        message: `Đã cập nhật nhiệm vụ [${updated.code}].`,
        task: updated,
      });
    }

    // submit_task_result
    const taskId = typeof data.taskId === "string" ? data.taskId.trim() : "";
    if (!taskId) {
      return NextResponse.json(
        { error: "Thiếu mã định danh nhiệm vụ (taskId)." },
        { status: 400 }
      );
    }

    const task = await prisma.task.findUnique({ where: { id: taskId } });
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

    assertResultEditable(task, now);

    const resultSummary =
      typeof data.resultSummary === "string" ? data.resultSummary.trim() : "";
    if (!resultSummary) {
      return NextResponse.json(
        { error: "Vui lòng nhập tóm tắt kết quả thực hiện." },
        { status: 400 }
      );
    }

    const actualMinutes =
      data.actualMinutes !== undefined &&
      Number.isFinite(Number(data.actualMinutes))
        ? Math.max(1, Math.round(Number(data.actualMinutes)))
        : task.estimatedMinutes;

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
      const saved = await tx.task.update({
        where: { id: task.id },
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
      });

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "AI_SUBMIT_TASK_RESULT",
          entityType: "Task",
          entityId: saved.id,
          details: {
            code: saved.code,
            submittedAt: now.toISOString(),
            actualMinutes,
            autoApproved: shouldAutoApprove,
            status: nextStatus,
            via: "AI_ASSISTANT",
          },
        },
      });

      await tx.aiChatLog.create({
        data: {
          userId: user.id,
          role: "assistant",
          content: `Đã nộp kết quả nhiệm vụ [${saved.code}]`,
          toolCalls: {
            action: "AI_SUBMIT_TASK_RESULT",
            taskId: saved.id,
            code: saved.code,
            status: nextStatus,
          },
          status: "CONFIRMED",
        },
      });

      return saved;
    });

    return NextResponse.json({
      ok: true,
      message: shouldAutoApprove
        ? `Đã nộp kết quả và tự động phê duyệt [${updated.code}].`
        : `Đã nộp kết quả nhiệm vụ [${updated.code}] (chờ lãnh đạo duyệt).`,
      task: updated,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
