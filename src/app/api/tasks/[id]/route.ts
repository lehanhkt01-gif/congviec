import { NextRequest, NextResponse } from "next/server";
import { Complexity, HourType, LockWindowMode, Role } from "@prisma/client";
import { prisma } from "@/lib/auth";
import {
  canEditTaskDefinition,
  canViewTask,
  RbacError,
  requireSession,
} from "@/lib/rbac";
import {
  assertDefinitionEditable,
  computeResultLockAt,
  validateScheduledDate,
} from "@/lib/time-guard";
import { handleApiError } from "@/app/api/_lib/response";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  try {
    const user = await requireSession();
    const { id } = await context.params;

    const task = await prisma.task.findUnique({
      where: { id },
      include: {
        assignee: {
          select: { id: true, name: true, position: true, role: true },
        },
        creator: {
          select: { id: true, name: true, position: true, role: true },
        },
        approver: {
          select: { id: true, name: true, position: true, role: true },
        },
        catalog: true,
        evidences: true,
      },
    });

    if (!task) {
      return NextResponse.json(
        { error: "Không tìm thấy nhiệm vụ." },
        { status: 404 }
      );
    }

    if (!canViewTask(user, task)) {
      throw new RbacError(403, "Bạn không có quyền xem nhiệm vụ này.");
    }

    return NextResponse.json({ task });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const user = await requireSession();
    const { id } = await context.params;

    const existing = await prisma.task.findUnique({
      where: { id },
      include: { assignee: { select: { orgCode: true } } },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Không tìm thấy nhiệm vụ." },
        { status: 404 }
      );
    }

    const now = new Date();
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

    const hasManageOverride =
      user.role === Role.EXECUTIVE ||
      ((user.role === Role.DEPUTY || user.role === Role.STAFF) &&
        Boolean(user.permissions?.canManageStaffTasks));

    if (!hasManageOverride && !(within24h && existing.creatorId === user.id)) {
      assertDefinitionEditable(existing, now);
    }

    const body = await req.json();
    const nextDueAt = body.dueAt ? new Date(body.dueAt) : existing.dueAt;
    const nextStartAt = body.startAt ? new Date(body.startAt) : existing.startAt;

    if (
      Number.isNaN(nextDueAt.getTime()) ||
      Number.isNaN(nextStartAt.getTime()) ||
      nextDueAt.getTime() <= nextStartAt.getTime()
    ) {
      return NextResponse.json(
        { error: "Thời hạn hoàn thành phải sau thời điểm bắt đầu." },
        { status: 400 }
      );
    }

    const nextScheduledDate = body.scheduledDate
      ? validateScheduledDate(body.scheduledDate, now)
      : existing.scheduledDate;

    let nextResultLockAt = existing.resultLockAt;
    if (body.dueAt) {
      const modeSetting = await prisma.systemSetting.findUnique({
        where: { key: "LOCK_WINDOW_MODE" },
      });
      const lockMode =
        modeSetting?.value === LockWindowMode.WORKING_DAY
          ? LockWindowMode.WORKING_DAY
          : LockWindowMode.CALENDAR_DAY;
      nextResultLockAt = computeResultLockAt(nextDueAt, lockMode);
    }

    let nextAssigneeId = existing.assigneeId;
    if (
      typeof body.assigneeId === "string" &&
      body.assigneeId !== existing.assigneeId
    ) {
      if (user.role === Role.STAFF) {
        throw new RbacError(
          403,
          "Cán bộ không có quyền chuyển giao nhiệm vụ cho người khác."
        );
      }
      nextAssigneeId = body.assigneeId;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const task = await tx.task.update({
        where: { id },
        data: {
          title:
            typeof body.title === "string" && body.title.trim()
              ? body.title.trim()
              : existing.title,
          description:
            typeof body.description === "string"
              ? body.description.trim()
              : existing.description,
          assigneeId: nextAssigneeId,
          scheduledDate: nextScheduledDate,
          startAt: nextStartAt,
          dueAt: nextDueAt,
          resultLockAt: nextResultLockAt,
          complexity: Object.values(Complexity).includes(body.complexity)
            ? (body.complexity as Complexity)
            : existing.complexity,
          hourType: Object.values(HourType).includes(body.hourType)
            ? (body.hourType as HourType)
            : existing.hourType,
          estimatedMinutes:
            body.estimatedMinutes !== undefined
              ? Math.max(15, Number(body.estimatedMinutes))
              : existing.estimatedMinutes,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "UPDATE_TASK_DEFINITION",
          entityType: "Task",
          entityId: id,
          details: {
            code: task.code,
            updatedFields: Object.keys(body),
          },
        },
      });

      return task;
    });

    return NextResponse.json({ task: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  try {
    const user = await requireSession();
    const { id } = await context.params;

    const existing = await prisma.task.findUnique({
      where: { id },
      include: { assignee: { select: { orgCode: true } } },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Không tìm thấy nhiệm vụ." },
        { status: 404 }
      );
    }

    const now = new Date();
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
      throw new RbacError(403, "Bạn không có quyền xóa nhiệm vụ này.");
    }

    const hasManageOverride =
      user.role === Role.EXECUTIVE ||
      ((user.role === Role.DEPUTY || user.role === Role.STAFF) &&
        Boolean(user.permissions?.canManageStaffTasks));

    if (!hasManageOverride && !(within24h && existing.creatorId === user.id)) {
      assertDefinitionEditable(existing, now);
    }

    await prisma.$transaction(async (tx) => {
      await tx.task.delete({ where: { id } });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "DELETE_TASK",
          entityType: "Task",
          entityId: id,
          details: { code: existing.code, title: existing.title },
        },
      });
    });

    return NextResponse.json({ deleted: true, id });
  } catch (error) {
    return handleApiError(error);
  }
}
