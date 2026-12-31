import { NextRequest, NextResponse } from "next/server";
import {
  AccountLayer,
  GrassrootsReportStatus,
  NotificationType,
  Role,
  TaskStatus,
} from "@prisma/client";
import { prisma } from "@/lib/auth";
import { canManageGrassrootsUser } from "@/lib/auth/grassroots-guard";
import { RbacError } from "@/lib/rbac";
import { dispatchPushInBackground } from "@/lib/push/web-push";
import { handleApiError } from "@/app/api/_lib/response";
import { getClientIp, requireGuardUser } from "@/app/api/grassroots/_lib";

type RouteContext = { params: Promise<{ id: string }> };

const ALLOWED_REVIEW_STATUSES = new Set<GrassrootsReportStatus>([
  GrassrootsReportStatus.RECEIVED,
  GrassrootsReportStatus.APPROVED,
  GrassrootsReportStatus.NEEDS_INFO,
]);

const STATUS_LABELS: Record<GrassrootsReportStatus, string> = {
  SUBMITTED: "Đã gửi",
  RECEIVED: "Đã tiếp nhận",
  APPROVED: "Đã duyệt",
  NEEDS_INFO: "Cần bổ sung",
};

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const actor = await requireGuardUser();
    const { id } = await context.params;

    const task = await prisma.task.findFirst({
      where: {
        id,
        taskLayer: AccountLayer.GRASSROOTS_VILLAGE,
      },
      include: {
        creator: { select: { id: true, name: true, orgCode: true } },
        assignee: { select: { id: true, orgCode: true } },
      },
    });

    if (!task) {
      return NextResponse.json(
        { error: "Không tìm thấy báo cáo / công việc cơ sở." },
        { status: 404 }
      );
    }

    const taskOrgCode = task.creator?.orgCode ?? task.assignee?.orgCode ?? "";
    const isAuthorized =
      actor.role === Role.EXECUTIVE ||
      (actor.role === Role.DEPUTY &&
        canManageGrassrootsUser(actor, taskOrgCode));

    if (!isAuthorized) {
      throw new RbacError(
        403,
        "Bạn không có quyền tiếp nhận hoặc duyệt báo cáo của khối cơ sở này."
      );
    }

    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "Dữ liệu JSON không hợp lệ." },
        { status: 400 }
      );
    }

    const grassrootsStatus = body.grassrootsStatus as
      | GrassrootsReportStatus
      | undefined;

    if (!grassrootsStatus || !ALLOWED_REVIEW_STATUSES.has(grassrootsStatus)) {
      return NextResponse.json(
        {
          error:
            "Trạng thái duyệt không hợp lệ (RECEIVED, APPROVED, NEEDS_INFO).",
        },
        { status: 400 }
      );
    }

    const reviewNote =
      typeof body.reviewNote === "string" && body.reviewNote.trim()
        ? body.reviewNote.trim()
        : null;

    const nextTaskStatus =
      grassrootsStatus === GrassrootsReportStatus.APPROVED
        ? TaskStatus.COMPLETED
        : grassrootsStatus === GrassrootsReportStatus.NEEDS_INFO
          ? TaskStatus.RETURNED
          : TaskStatus.PENDING_REVIEW;

    const now = new Date();

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.task.update({
        where: { id: task.id },
        data: {
          grassrootsStatus,
          reviewNote,
          reviewedById: actor.id,
          reviewedAt: now,
          status: nextTaskStatus,
          ...(grassrootsStatus === GrassrootsReportStatus.APPROVED
            ? { completedAt: now }
            : {}),
        },
        include: {
          creator: {
            select: {
              id: true,
              name: true,
              position: true,
              role: true,
              orgCode: true,
              villageCode: true,
              villageName: true,
            },
          },
          reviewer: {
            select: { id: true, name: true, position: true, role: true },
          },
        },
      });

      if (task.creatorId !== actor.id) {
        const statusText = STATUS_LABELS[grassrootsStatus];
        await tx.notification.create({
          data: {
            recipientId: task.creatorId,
            actorId: actor.id,
            type: NotificationType.REPORT_STATUS,
            taskId: task.id,
            title: `Báo cáo cơ sở: ${statusText}`,
            body: reviewNote
              ? `${actor.name} đã chuyển "${task.title}" sang trạng thái ${statusText}. Ghi chú: ${reviewNote}`
              : `${actor.name} đã chuyển "${task.title}" sang trạng thái ${statusText}.`,
            linkUrl: `/grassroots?taskId=${task.id}`,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: "REVIEW_GRASSROOTS_TASK",
          entityType: "Task",
          entityId: task.id,
          details: {
            code: task.code,
            grassrootsStatus,
            reviewNote,
          },
          ipAddress: getClientIp(req),
        },
      });

      return result;
    });

    if (task.creatorId !== actor.id) {
      const statusText = STATUS_LABELS[grassrootsStatus];
      dispatchPushInBackground([task.creatorId], {
        title: `Báo cáo cơ sở: ${statusText}`,
        body: reviewNote
          ? `${actor.name} đã chuyển "${task.title}" sang trạng thái ${statusText}. Ghi chú: ${reviewNote}`
          : `${actor.name} đã chuyển "${task.title}" sang trạng thái ${statusText}.`,
        url: `/grassroots?taskId=${task.id}`,
        tag: `report-status-${task.id}`,
      });
    }

    return NextResponse.json({ task: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
