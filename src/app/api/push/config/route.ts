import { NextResponse } from "next/server";
import { requireSession } from "@/lib/rbac";
import { getPushConfig } from "@/lib/push/web-push";
import { handleApiError } from "@/app/api/_lib/response";

export async function GET() {
  try {
    await requireSession();
    return NextResponse.json(getPushConfig(), { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
