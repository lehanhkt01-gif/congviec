import { NextRequest, NextResponse } from "next/server";
import { AccountLayer, NotificationType, Role } from "@prisma/client";
import { prisma } from "@/lib/auth";
import { canViewTask, getMentionableUsers } from "@/lib/auth/grassroots-guard";
import { RbacError } from "@/lib/rbac";
import { dispatchPushInBackground } from "@/lib/push/web-push";
import { handleApiError } from "@/app/api/_lib/response";
import { requireGuardUser } from "@/app/api/grassroots/_lib";

type RouteContext = { params: Promise<{ id: string }> };

async function loadTaskForGuard(id: string) {
  return prisma.task.findUnique({
    where: { id },
    select: {
      id: true,
      code: true,
      title: true,
      assigneeId: true,
      creatorId: true,
      approverId: true,
      taskLayer: true,
      villageCode: true,
      assignee: { select: { orgCode: true } },
      creator: { select: { orgCode: true } },
    },
  });
}

export async function GET(_req: NextRequest, context: RouteContext) {
  try {
    const user = await requireGuardUser();
    const { id } = await context.params;

    const task = await loadTaskForGuard(id);
    if (!task) {
      return NextResponse.json(
        { error: "Không tìm thấy công việc." },
        { status: 404 }
      );
    }

    if (!canViewTask(user, task)) {
      throw new RbacError(
        403,
        "Bạn không có quyền xem bình luận của công việc này."
      );
    }

    const comments = await prisma.taskComment.findMany({
      where: {
        taskId: task.id,
        deletedAt: null,
      },
      include: {
        author: {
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
      },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({ comments });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const user = await requireGuardUser();
    if (user.role === Role.GUEST) {
      throw new RbacError(
        403,
        "Tài khoản Khách (GUEST) chỉ có quyền xem, không thể bình luận."
      );
    }

    const { id } = await context.params;
    const task = await loadTaskForGuard(id);
    if (!task) {
      return NextResponse.json(
        { error: "Không tìm thấy công việc." },
        { status: 404 }
      );
    }

    if (!canViewTask(user, task)) {
      throw new RbacError(
        403,
        "Bạn không có quyền bình luận trên công việc này."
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

    const content = typeof body.content === "string" ? body.content.trim() : "";
    if (!content) {
      return NextResponse.json(
        { error: "Nội dung bình luận không được để trống." },
        { status: 400 }
      );
    }

    const rawMentionIds = Array.isArray(body.mentionedUserIds)
      ? body.mentionedUserIds.filter(
          (v): v is string => typeof v === "string" && v.trim().length > 0
        )
      : [];

    let validMentionIds: string[] = [];
    if (rawMentionIds.length > 0) {
      const mentionable = await getMentionableUsers(user, task);
      const allowedSet = new Set(mentionable.map((u) => u.id));
      validMentionIds = Array.from(
        new Set(rawMentionIds.filter((uid) => allowedSet.has(uid)))
      );
    }

    const linkUrl =
      task.taskLayer === AccountLayer.GRASSROOTS_VILLAGE
        ? `/grassroots?taskId=${task.id}`
        : `/tasks?taskId=${task.id}`;

    const { comment, relatedRecipientIds } = await prisma.$transaction(async (tx) => {
      const created = await tx.taskComment.create({
        data: {
          taskId: task.id,
          authorId: user.id,
          content,
          mentionedUserIds: validMentionIds,
        },
        include: {
          author: {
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
        },
      });

      const mentionSet = new Set(validMentionIds);
      if (validMentionIds.length > 0) {
        await tx.notification.createMany({
          data: validMentionIds.map((recipientId) => ({
            recipientId,
            actorId: user.id,
            type: NotificationType.MENTION,
            taskId: task.id,
            commentId: created.id,
            title: "Bạn được nhắc tên trong trao đổi",
            body: `${user.name} đã nhắc bạn trong "${task.title}": ${content.slice(0, 120)}`,
            linkUrl,
          })),
        });
      }

      const [prevCommenters, prevReactors] = await Promise.all([
        tx.taskComment.findMany({
          where: { taskId: task.id, deletedAt: null },
          select: { authorId: true },
        }),
        tx.taskReaction.findMany({
          where: { taskId: task.id, emoji: "HEART" },
          select: { userId: true },
        }),
      ]);

      const followerIds = new Set<string>([
        task.creatorId,
        task.assigneeId,
        ...prevCommenters.map((c) => c.authorId),
        ...prevReactors.map((r) => r.userId),
      ]);

      const relatedRecipientIds = Array.from(followerIds).filter(
        (uid) => uid !== user.id && !mentionSet.has(uid)
      );

      if (relatedRecipientIds.length > 0) {
        await tx.notification.createMany({
          data: relatedRecipientIds.map((recipientId) => ({
            recipientId,
            actorId: user.id,
            type: NotificationType.TASK_COMMENT,
            taskId: task.id,
            commentId: created.id,
            title: "Bình luận mới trên công việc",
            body: `${user.name} đã bình luận trong "${task.title}": ${content.slice(0, 120)}`,
            linkUrl,
          })),
        });
      }

      return { comment: created, relatedRecipientIds };
    });

    if (validMentionIds.length > 0) {
      dispatchPushInBackground(validMentionIds, {
        title: "Bạn được nhắc tên trong trao đổi",
        body: `${user.name} đã nhắc bạn trong "${task.title}": ${content.slice(0, 120)}`,
        url: linkUrl,
        tag: `task-mention-${task.id}`,
      });
    }

    if (relatedRecipientIds.length > 0) {
      dispatchPushInBackground(relatedRecipientIds, {
        title: "Bình luận mới trên công việc",
        body: `${user.name} đã bình luận trong "${task.title}": ${content.slice(0, 120)}`,
        url: linkUrl,
        tag: `task-comment-${task.id}`,
      });
    }

    return NextResponse.json({ comment }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
