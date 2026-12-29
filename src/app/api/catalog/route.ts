import { NextResponse } from "next/server";
import { prisma } from "@/lib/auth";
import { requireSession } from "@/lib/rbac";
import { handleApiError } from "@/app/api/_lib/response";

export async function GET() {
  try {
    await requireSession();
    const items = await prisma.taskCatalog.findMany({
      where: { isActive: true },
      orderBy: { code: "asc" },
    });
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error);
  }
}
