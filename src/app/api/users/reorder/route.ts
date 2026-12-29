import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/auth";
import { requireRole } from "@/lib/rbac";
import { handleApiError } from "@/app/api/_lib/response";

export async function PATCH(req: NextRequest) {
  try {
    const executive = await requireRole([Role.EXECUTIVE]);
    const body = await req.json();

    const orderedIds: string[] = Array.isArray(body.orderedIds)
      ? body.orderedIds.filter((id: unknown) => typeof id === "string")
      : [];

    if (orderedIds.length === 0) {
      return NextResponse.json(
        { error: "Danh sách thứ tự cán bộ không được trống." },
        { status: 400 }
      );
    }

    await prisma.$transaction(async (tx) => {
      // Pin EXECUTIVE at sortOrder = 0
      await tx.user.updateMany({
        where: { role: Role.EXECUTIVE },
        data: { sortOrder: 0 },
      });

      for (let idx = 0; idx < orderedIds.length; idx++) {
        const userId = orderedIds[idx];
        await tx.user.updateMany({
          where: {
            id: userId,
            role: { not: Role.EXECUTIVE },
          },
          data: { sortOrder: idx + 1 },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: executive.id,
          action: "REORDER_USERS",
          entityType: "User",
          entityId: orderedIds.join(","),
          details: { count: orderedIds.length },
        },
      });
    });

    return NextResponse.json({ reordered: true, count: orderedIds.length });
  } catch (error) {
    return handleApiError(error);
  }
}
