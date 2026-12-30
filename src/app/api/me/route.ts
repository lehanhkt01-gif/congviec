import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/auth";
import { RbacError, requireSession } from "@/lib/rbac";
import { handleApiError } from "@/app/api/_lib/response";

export async function GET() {
  try {
    const user = await requireSession();
    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        position: user.position,
        ...(user.orgCode !== undefined ? { orgCode: user.orgCode } : {}),
        ...(user.villageCode !== undefined
          ? { villageCode: user.villageCode }
          : {}),
        ...(user.villageName !== undefined
          ? { villageName: user.villageName }
          : {}),
        ...(user.avatarUrl !== undefined ? { avatarUrl: user.avatarUrl } : {}),
        ...(user.vtvlCode !== undefined ? { vtvlCode: user.vtvlCode } : {}),
        ...(user.weeklyHoursQuota !== undefined
          ? { weeklyHoursQuota: user.weeklyHoursQuota }
          : {}),
        ...(user.mustChangePassword !== undefined
          ? { mustChangePassword: user.mustChangePassword }
          : {}),
        ...(user.permissions !== undefined
          ? { permissions: user.permissions }
          : {}),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const sessionUser = await requireSession();
    if (sessionUser.role === Role.GUEST) {
      throw new RbacError(
        403,
        "Tài khoản Khách (GUEST) chỉ có quyền xem, không thể chỉnh sửa hồ sơ."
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

    const updateData: {
      name?: string;
      position?: string;
      avatarUrl?: string | null;
      passwordHash?: string;
      mustChangePassword?: boolean;
    } = {};

    if (body.name !== undefined) {
      const name = typeof body.name === "string" ? body.name.trim() : "";
      if (!name) {
        return NextResponse.json(
          { error: "Họ và tên không được để trống." },
          { status: 400 }
        );
      }
      updateData.name = name;
    }

    if (body.position !== undefined) {
      const position =
        typeof body.position === "string" ? body.position.trim() : "";
      if (!position) {
        return NextResponse.json(
          { error: "Chức vụ / Chức danh không được để trống." },
          { status: 400 }
        );
      }
      updateData.position = position;
    }

    if (body.avatarUrl !== undefined) {
      if (body.avatarUrl === null || body.avatarUrl === "") {
        updateData.avatarUrl = null;
      } else if (typeof body.avatarUrl === "string") {
        const trimmed = body.avatarUrl.trim();
        if (
          !trimmed.startsWith("/api/uploads/") &&
          !trimmed.startsWith("https://") &&
          !trimmed.startsWith("data:image/")
        ) {
          return NextResponse.json(
            { error: "Đường dẫn ảnh đại diện không hợp lệ." },
            { status: 400 }
          );
        }
        updateData.avatarUrl = trimmed;
      }
    }

    const newPassword =
      typeof body.newPassword === "string" ? body.newPassword : "";
    const confirmPassword =
      typeof body.confirmPassword === "string" ? body.confirmPassword : "";
    const currentPassword =
      typeof body.currentPassword === "string" ? body.currentPassword : "";

    if (newPassword) {
      if (newPassword.length < 6) {
        return NextResponse.json(
          { error: "Mật khẩu mới phải có ít nhất 6 ký tự." },
          { status: 400 }
        );
      }
      if (newPassword !== confirmPassword) {
        return NextResponse.json(
          { error: "Mật khẩu mới nhập lại không khớp." },
          { status: 400 }
        );
      }

      const dbUser = await prisma.user.findUnique({
        where: { id: sessionUser.id },
        select: { passwordHash: true },
      });

      if (dbUser?.passwordHash) {
        if (!currentPassword) {
          return NextResponse.json(
            { error: "Vui lòng nhập mật khẩu hiện tại để đổi mật khẩu." },
            { status: 400 }
          );
        }
        const ok = await bcrypt.compare(currentPassword, dbUser.passwordHash);
        if (!ok) {
          return NextResponse.json(
            { error: "Mật khẩu hiện tại không chính xác." },
            { status: 400 }
          );
        }
      }

      updateData.passwordHash = await bcrypt.hash(newPassword, 10);
      updateData.mustChangePassword = false;
    }

    const updated = await prisma.user.update({
      where: { id: sessionUser.id },
      data: updateData,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        position: true,
        orgCode: true,
        villageCode: true,
        villageName: true,
        avatarUrl: true,
        vtvlCode: true,
        weeklyHoursQuota: true,
        mustChangePassword: true,
        permissions: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        action: newPassword ? "PROFILE_AND_PASSWORD_UPDATED" : "PROFILE_UPDATED",
        entityType: "USER",
        entityId: sessionUser.id,
        actorId: sessionUser.id,
        details: {
          updatedFields: Object.keys(updateData).filter(
            (k) => k !== "passwordHash"
          ),
          passwordChanged: Boolean(newPassword),
        },
      },
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
