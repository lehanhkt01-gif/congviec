import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/auth";
import { requireRole } from "@/lib/rbac";
import { handleApiError } from "@/app/api/_lib/response";

type RouteContext = { params: Promise<{ id: string }> };

const VALID_ROLES = new Set<Role>([
  Role.EXECUTIVE,
  Role.DEPUTY,
  Role.STAFF,
  Role.GUEST,
]);

const EXECUTIVE_USER_SELECT = {
  id: true,
  email: true,
  name: true,
  position: true,
  role: true,
  vtvlCode: true,
  orgCode: true,
  weeklyHoursQuota: true,
  isActive: true,
  mustChangePassword: true,
  permissions: true,
  deletedAt: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

function getClientIp(req: NextRequest): string | null {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || null;
  }
  return req.headers.get("x-real-ip");
}

async function countOtherActiveExecutives(excludeId: string): Promise<number> {
  return prisma.user.count({
    where: {
      isActive: true,
      deletedAt: null,
      role: Role.EXECUTIVE,
      id: { not: excludeId },
    },
  });
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const sessionUser = await requireRole([Role.EXECUTIVE]);
    const { id } = await context.params;

    const existing = await prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true, isActive: true, deletedAt: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Không tìm thấy tài khoản cán bộ." },
        { status: 404 }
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

    const updateData: Prisma.UserUpdateInput = {};
    const updatedFields: string[] = [];

    if (body.name !== undefined) {
      if (typeof body.name !== "string" || !body.name.trim()) {
        return NextResponse.json(
          { error: "Họ tên không được để trống." },
          { status: 400 }
        );
      }
      updateData.name = body.name.trim();
      updatedFields.push("name");
    }

    if (body.position !== undefined) {
      if (typeof body.position !== "string" || !body.position.trim()) {
        return NextResponse.json(
          { error: "Chức danh không được để trống." },
          { status: 400 }
        );
      }
      updateData.position = body.position.trim();
      updatedFields.push("position");
    }

    let nextRole: Role | undefined;
    if (body.role !== undefined) {
      const candidateRole = body.role as Role;
      if (!VALID_ROLES.has(candidateRole)) {
        return NextResponse.json(
          { error: "Vai trò không hợp lệ (EXECUTIVE, DEPUTY, STAFF, GUEST)." },
          { status: 400 }
        );
      }
      nextRole = candidateRole;
      updateData.role = candidateRole;
      updatedFields.push("role");
    }

    if (body.orgCode !== undefined) {
      if (typeof body.orgCode !== "string" || !body.orgCode.trim()) {
        return NextResponse.json(
          { error: "Khối tổ chức không được để trống." },
          { status: 400 }
        );
      }
      updateData.orgCode = body.orgCode.trim();
      updatedFields.push("orgCode");
    }

    if (body.vtvlCode !== undefined) {
      if (body.vtvlCode === null) {
        updateData.vtvlCode = null;
      } else if (typeof body.vtvlCode === "string") {
        updateData.vtvlCode = body.vtvlCode.trim() || null;
      } else {
        return NextResponse.json(
          { error: "Mã VTVL phải là chuỗi ký tự hoặc null." },
          { status: 400 }
        );
      }
      updatedFields.push("vtvlCode");
    }

    if (body.weeklyHoursQuota !== undefined) {
      const parsedQuota = Number(body.weeklyHoursQuota);
      if (!Number.isFinite(parsedQuota) || parsedQuota <= 0 || parsedQuota > 168) {
        return NextResponse.json(
          { error: "Định mức giờ/tuần phải lớn hơn 0 và không vượt quá 168." },
          { status: 400 }
        );
      }
      updateData.weeklyHoursQuota = parsedQuota;
      updatedFields.push("weeklyHoursQuota");
    }

    if (body.permissions !== undefined) {
      if (body.permissions === null) {
        updateData.permissions = Prisma.JsonNull;
      } else if (
        typeof body.permissions === "object" &&
        !Array.isArray(body.permissions)
      ) {
        updateData.permissions = body.permissions as Prisma.InputJsonValue;
      } else {
        return NextResponse.json(
          { error: "Trường permissions phải là đối tượng JSON hoặc null." },
          { status: 400 }
        );
      }
      updatedFields.push("permissions");
    }

    let nextIsActive: boolean | undefined;
    if (body.isActive !== undefined) {
      if (typeof body.isActive !== "boolean") {
        return NextResponse.json(
          { error: "Trường isActive phải là boolean." },
          { status: 400 }
        );
      }
      nextIsActive = body.isActive;
      updateData.isActive = body.isActive;
      if (body.isActive === true && existing.deletedAt !== null) {
        updateData.deletedAt = null;
      }
      updatedFields.push("isActive");
    }

    // Mandatory safety check: prevent locking or demoting the last active EXECUTIVE
    if (
      id === sessionUser.id &&
      ((nextRole !== undefined && nextRole !== Role.EXECUTIVE) ||
        nextIsActive === false)
    ) {
      const otherExecutives = await countOtherActiveExecutives(id);
      if (otherExecutives === 0) {
        return NextResponse.json(
          {
            error:
              "Không thể tự hạ quyền hoặc khóa tài khoản Thủ trưởng (EXECUTIVE) duy nhất đang hoạt động.",
          },
          { status: 403 }
        );
      }
    }

    let didResetPassword = false;
    if (body.resetPassword !== undefined && body.resetPassword !== false) {
      let tempPassword: string | null = null;
      if (body.resetPassword === true) {
        tempPassword = "EaSup@2026";
      } else if (
        typeof body.resetPassword === "string" &&
        body.resetPassword.trim().length > 0
      ) {
        tempPassword = body.resetPassword.trim();
      } else {
        return NextResponse.json(
          { error: "Giá trị resetPassword không hợp lệ." },
          { status: 400 }
        );
      }

      updateData.passwordHash = await bcrypt.hash(tempPassword, 10);
      updateData.mustChangePassword = true;
      didResetPassword = true;
      updatedFields.push("resetPassword");
    }

    const updated = await prisma.user.update({
      where: { id },
      data: updateData,
      select: EXECUTIVE_USER_SELECT,
    });

    await prisma.auditLog.create({
      data: {
        actorId: sessionUser.id,
        action: "UPDATE_USER",
        entityType: "User",
        entityId: id,
        details: {
          updatedFields,
          resetPassword: didResetPassword,
          role: updated.role,
          isActive: updated.isActive,
        },
        ipAddress: getClientIp(req),
      },
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  try {
    const sessionUser = await requireRole([Role.EXECUTIVE]);
    const { id } = await context.params;

    const existing = await prisma.user.findUnique({
      where: { id },
      select: { id: true, email: true, name: true, role: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Không tìm thấy tài khoản cán bộ." },
        { status: 404 }
      );
    }

    // Mandatory safety check: prevent deleting/locking the last active EXECUTIVE
    if (id === sessionUser.id) {
      const otherExecutives = await countOtherActiveExecutives(id);
      if (otherExecutives === 0) {
        return NextResponse.json(
          {
            error:
              "Không thể tự xóa hoặc khóa tài khoản Thủ trưởng (EXECUTIVE) duy nhất đang hoạt động.",
          },
          { status: 403 }
        );
      }
    }

    const [taskCount, auditCount] = await Promise.all([
      prisma.task.count({
        where: {
          OR: [
            { assigneeId: id },
            { creatorId: id },
            { approverId: id },
          ],
        },
      }),
      prisma.auditLog.count({
        where: { actorId: id },
      }),
    ]);

    const ipAddress = getClientIp(req);

    if (taskCount > 0 || auditCount > 0) {
      const softDeleted = await prisma.user.update({
        where: { id },
        data: {
          isActive: false,
          deletedAt: new Date(),
        },
        select: EXECUTIVE_USER_SELECT,
      });

      await prisma.auditLog.create({
        data: {
          actorId: sessionUser.id,
          action: "SOFT_DELETE_USER",
          entityType: "User",
          entityId: id,
          details: {
            email: existing.email,
            name: existing.name,
            taskCount,
            auditCount,
          },
          ipAddress,
        },
      });

      return NextResponse.json({
        mode: "SOFT_DELETED",
        user: softDeleted,
        message:
          "Cán bộ đã có dữ liệu công việc hoặc nhật ký hệ thống nên tài khoản được chuyển sang trạng thái khóa (Soft-Delete).",
      });
    }

    await prisma.user.delete({
      where: { id },
    });

    await prisma.auditLog.create({
      data: {
        actorId: sessionUser.id,
        action: "HARD_DELETE_USER",
        entityType: "User",
        entityId: id,
        details: {
          email: existing.email,
          name: existing.name,
        },
        ipAddress,
      },
    });

    return NextResponse.json({
      mode: "HARD_DELETED",
      message: "Đã xóa vĩnh viễn tài khoản chưa phát sinh dữ liệu khỏi hệ thống.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
