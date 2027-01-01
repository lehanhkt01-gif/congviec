import { NextResponse } from "next/server";
import { prisma } from "@/lib/auth";
import { requireSession } from "@/lib/rbac";
import { handleApiError } from "@/app/api/_lib/response";

export async function GET() {
  try {
    const user = await requireSession();

    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { recipientId: user.id, isRead: false },
        include: {
          actor: {
            select: {
              id: true,
              name: true,
              position: true,
              role: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      prisma.notification.count({
        where: {
          recipientId: user.id,
          isRead: false,
        },
      }),
    ]);

    return NextResponse.json({ notifications, unreadCount });
  } catch (error) {
    return handleApiError(error);
  }
}
