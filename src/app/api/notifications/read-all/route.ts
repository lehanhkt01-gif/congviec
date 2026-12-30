import { NextResponse } from "next/server";
import { prisma } from "@/lib/auth";
import { requireSession } from "@/lib/rbac";
import { handleApiError } from "@/app/api/_lib/response";

export async function PATCH() {
  try {
    const user = await requireSession();

    const result = await prisma.notification.updateMany({
      where: {
        recipientId: user.id,
        isRead: false,
      },
      data: {
        isRead: true,
        readAt: new Date(),
      },
    });

    return NextResponse.json({ ok: true, updatedCount: result.count });
  } catch (error) {
    return handleApiError(error);
  }
}
