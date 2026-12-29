import { NextResponse } from "next/server";
import { prisma } from "@/lib/auth";
import { VN_TIMEZONE } from "@/lib/time-guard";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      status: "ok",
      timezone: VN_TIMEZONE,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[Health Check Error]", error);
    return NextResponse.json(
      { status: "error", message: "Database connection failed" },
      { status: 503 }
    );
  }
}
