import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/auth";
import { RbacError, requireSession } from "@/lib/rbac";
import { handleApiError } from "@/app/api/_lib/response";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(_req: NextRequest, context: RouteContext) {
  try {
    const user = await requireSession();
    const { id } = await context.params;

    const existing = await prisma.notification.findUnique({
      where: { id },
      select: { id: true, recipientId: true, isRead: true, readAt: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Không tìm thấy thông báo." },
        { status: 404 }
      );
    }

    if (existing.recipientId !== user.id) {
      throw new RbacError(
        403,
        "Bạn không có quyền cập nhật thông báo của người khác."
      );
    }

    const updated = await prisma.notification.update({
      where: { id: existing.id },
      data: {
        isRead: true,
        readAt: existing.readAt ?? new Date(),
      },
    });

    return NextResponse.json({ notification: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
