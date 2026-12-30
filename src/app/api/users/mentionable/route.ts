import { NextRequest, NextResponse } from "next/server";
import { AccountLayer, Role } from "@prisma/client";
import { prisma } from "@/lib/auth";
import {
  canViewTask,
  getMentionableUsers,
  isGrassrootsAccount,
} from "@/lib/auth/grassroots-guard";
import { RbacError } from "@/lib/rbac";
import { handleApiError } from "@/app/api/_lib/response";
import { requireGuardUser } from "@/app/api/grassroots/_lib";

export async function GET(req: NextRequest) {
  try {
    const user = await requireGuardUser();
    if (user.role === Role.GUEST) {
      return NextResponse.json({ users: [] });
    }

    const { searchParams } = new URL(req.url);
    const taskId = searchParams.get("taskId")?.trim() || "";
    const q = searchParams.get("q")?.trim().toLowerCase() || "";

    let users;
    if (taskId) {
      const task = await prisma.task.findUnique({
        where: { id: taskId },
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
          "Bạn không có quyền truy cập danh sách nhắc tên của công việc này."
        );
      }

      users = await getMentionableUsers(user, task);
    } else if (isGrassrootsAccount(user)) {
      const branches = [];
      if (user.villageCode) branches.push({ villageCode: user.villageCode });
      if (user.orgCode) branches.push({ orgCode: user.orgCode });

      users =
        branches.length === 0
          ? []
          : await prisma.user.findMany({
              where: {
                id: { not: user.id },
                isActive: true,
                deletedAt: null,
                accountLayer: AccountLayer.GRASSROOTS_VILLAGE,
                role: { not: Role.GUEST },
                OR: branches,
              },
              select: {
                id: true,
                name: true,
                email: true,
                position: true,
                role: true,
                accountLayer: true,
                orgCode: true,
                villageCode: true,
                villageName: true,
              },
              orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
            });
    } else {
      users = await prisma.user.findMany({
        where: {
          id: { not: user.id },
          isActive: true,
          deletedAt: null,
          accountLayer: AccountLayer.COMMUNE_AGENCY,
          role: { not: Role.GUEST },
        },
        select: {
          id: true,
          name: true,
          email: true,
          position: true,
          role: true,
          accountLayer: true,
          orgCode: true,
          villageCode: true,
          villageName: true,
        },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      });
    }

    const filtered = q
      ? users.filter(
          (u) =>
            u.name.toLowerCase().includes(q) ||
            u.position.toLowerCase().includes(q) ||
            u.email.toLowerCase().includes(q) ||
            (u.villageName?.toLowerCase().includes(q) ?? false)
        )
      : users;

    return NextResponse.json({ users: filtered });
  } catch (error) {
    return handleApiError(error);
  }
}
