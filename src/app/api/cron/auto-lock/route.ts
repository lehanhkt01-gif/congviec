import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { runAutoLockSweep } from "@/jobs/auto-lock-cron";
import { requireRole } from "@/lib/rbac";
import { handleApiError } from "@/app/api/_lib/response";

export async function POST(req: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    const headerSecret =
      req.headers.get("x-cron-secret") ??
      req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");

    if (!cronSecret || headerSecret !== cronSecret) {
      await requireRole([Role.EXECUTIVE]);
    }

    const result = await runAutoLockSweep();
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
