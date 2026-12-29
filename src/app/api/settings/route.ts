import { NextRequest, NextResponse } from "next/server";
import { LockWindowMode, Role } from "@prisma/client";
import { prisma } from "@/lib/auth";
import { requireRole, requireSession } from "@/lib/rbac";
import { handleApiError } from "@/app/api/_lib/response";

const AUTO_APPROVE_KEY = "AUTO_APPROVE_SELF_REGISTERED";
const LOCK_WINDOW_KEY = "LOCK_WINDOW_MODE";

export async function GET() {
  try {
    await requireSession();
    const [autoApproveSetting, lockWindowSetting] = await Promise.all([
      prisma.systemSetting.findUnique({ where: { key: AUTO_APPROVE_KEY } }),
      prisma.systemSetting.findUnique({ where: { key: LOCK_WINDOW_KEY } }),
    ]);

    return NextResponse.json({
      autoApproveSelfRegistered: autoApproveSetting?.value === "true",
      lockWindowMode:
        lockWindowSetting?.value === LockWindowMode.WORKING_DAY
          ? LockWindowMode.WORKING_DAY
          : LockWindowMode.CALENDAR_DAY,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const executive = await requireRole([Role.EXECUTIVE]);
    const body = await req.json();

    const updates: Array<{ key: string; value: string; description: string }> =
      [];

    if (typeof body.autoApproveSelfRegistered === "boolean") {
      updates.push({
        key: AUTO_APPROVE_KEY,
        value: body.autoApproveSelfRegistered ? "true" : "false",
        description:
          "Chế độ tự động phê duyệt công việc do cán bộ tự đăng ký",
      });
    }

    if (
      body.lockWindowMode === LockWindowMode.CALENDAR_DAY ||
      body.lockWindowMode === LockWindowMode.WORKING_DAY
    ) {
      updates.push({
        key: LOCK_WINDOW_KEY,
        value: body.lockWindowMode,
        description: "Cơ chế tính cửa sổ cập nhật kết quả T+1",
      });
    }

    if (updates.length === 0) {
      return NextResponse.json(
        { error: "Không có thiết lập hợp lệ để cập nhật." },
        { status: 400 }
      );
    }

    await prisma.$transaction(async (tx) => {
      for (const item of updates) {
        await tx.systemSetting.upsert({
          where: { key: item.key },
          update: { value: item.value, description: item.description },
          create: item,
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: executive.id,
          action: "UPDATE_SYSTEM_SETTINGS",
          entityType: "SystemSetting",
          entityId: updates.map((u) => u.key).join(","),
          details: updates.reduce<Record<string, string>>((acc, u) => {
            acc[u.key] = u.value;
            return acc;
          }, {}),
        },
      });
    });

    const [autoApproveSetting, lockWindowSetting] = await Promise.all([
      prisma.systemSetting.findUnique({ where: { key: AUTO_APPROVE_KEY } }),
      prisma.systemSetting.findUnique({ where: { key: LOCK_WINDOW_KEY } }),
    ]);

    return NextResponse.json({
      autoApproveSelfRegistered: autoApproveSetting?.value === "true",
      lockWindowMode:
        lockWindowSetting?.value === LockWindowMode.WORKING_DAY
          ? LockWindowMode.WORKING_DAY
          : LockWindowMode.CALENDAR_DAY,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
