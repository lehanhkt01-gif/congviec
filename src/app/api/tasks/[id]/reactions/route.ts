import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/auth";
import { canViewTask } from "@/lib/auth/grassroots-guard";
import { RbacError } from "@/lib/rbac";
import { handleApiError } from "@/app/api/_lib/response";
import { requireGuardUser } from "@/app/api/grassroots/_lib";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, context: RouteContext) {
  try {
    const user = await requireGuardUser();
    if (user.role === Role.GUEST) {
      throw new RbacError(
        403,
        "Tài khoản Khách (GUEST) chỉ có quyền xem, không thể thả tim."
      );
    }

    const { id } = await context.params;
    const task = await prisma.task.findUnique({
      where: { id },
      select: {
        id: true,
        assigneeId: true,
        creatorId: true,
        approverId: true,
        taskLayer: true,
        villageCode: true,
        assignee: { select: { orgCode: true } },
        creator: { select: { orgCode: true } },
      },
    });

    if (!task) {
      return NextResponse.json(
        { error: "Không tìm thấy công việc." },
        { status: 404 }
      );
    }

    if (!canViewTask(user, task)) {
      throw new RbacError(
        403,
        "Bạn không có quyền tương tác trên công việc này."
      );
    }

    const existing = await prisma.taskReaction.findUnique({
      where: {
        taskId_userId_emoji: {
          taskId: task.id,
          userId: user.id,
          emoji: "HEART",
        },
      },
    });

    let liked = false;
    if (existing) {
      await prisma.taskReaction.delete({ where: { id: existing.id } });
      liked = false;
    } else {
      await prisma.taskReaction.create({
        data: {
          taskId: task.id,
          userId: user.id,
          emoji: "HEART",
        },
      });
      liked = true;
    }

    const count = await prisma.taskReaction.count({
      where: { taskId: task.id, emoji: "HEART" },
    });

    return NextResponse.json({ liked, count });
  } catch (error) {
    return handleApiError(error);
  }
}
