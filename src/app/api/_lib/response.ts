import { NextResponse } from "next/server";
import { RbacError } from "@/lib/rbac";
import { TimeGuardError } from "@/lib/time-guard";

/**
 * Maps RbacError and TimeGuardError to proper HTTP status codes (400/401/403).
 */
export function handleApiError(error: unknown): NextResponse {
  if (error instanceof RbacError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.statusCode }
    );
  }

  if (error instanceof TimeGuardError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.statusCode }
    );
  }

  console.error("[API Error]", error);
  return NextResponse.json(
    { error: "Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau." },
    { status: 500 }
  );
}
