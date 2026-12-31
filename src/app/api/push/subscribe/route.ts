import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/auth";
import { RbacError, requireSession } from "@/lib/rbac";
import { handleApiError } from "@/app/api/_lib/response";

function isValidHttpsEndpoint(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireSession();
    if (user.role === Role.GUEST) {
      throw new RbacError(
        403,
        "Tài khoản Khách (GUEST) chỉ có quyền xem, không thể đăng ký thông báo đẩy."
      );
    }

    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "Dữ liệu JSON không hợp lệ." },
        { status: 400 }
      );
    }

    if (!isValidHttpsEndpoint(body.endpoint)) {
      return NextResponse.json(
        { error: "Endpoint thông báo đẩy không hợp lệ (bắt buộc giao thức https://)." },
        { status: 400 }
      );
    }

    const keys =
      typeof body.keys === "object" && body.keys !== null
        ? (body.keys as Record<string, unknown>)
        : null;
    const p256dh = typeof keys?.p256dh === "string" ? keys.p256dh.trim() : "";
    const auth = typeof keys?.auth === "string" ? keys.auth.trim() : "";

    if (!p256dh || !auth) {
      return NextResponse.json(
        { error: "Thiếu khóa mã hóa p256dh hoặc auth của đăng ký thông báo đẩy." },
        { status: 400 }
      );
    }

    const endpoint = body.endpoint.trim();
    const rawUserAgent =
      typeof body.userAgent === "string"
        ? body.userAgent.trim()
        : req.headers.get("user-agent")?.trim() ?? null;
    const userAgent = rawUserAgent ? rawUserAgent.slice(0, 512) : null;

    const record = await prisma.pushSubscription.upsert({
      where: { endpoint },
      create: {
        userId: user.id,
        endpoint,
        p256dh,
        auth,
        userAgent,
        isActive: true,
      },
      update: {
        userId: user.id,
        p256dh,
        auth,
        userAgent,
        isActive: true,
      },
      select: { id: true },
    });

    return NextResponse.json({ ok: true, id: record.id }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireSession();
    if (user.role === Role.GUEST) {
      throw new RbacError(
        403,
        "Tài khoản Khách (GUEST) chỉ có quyền xem, không thể hủy đăng ký thông báo đẩy."
      );
    }

    let endpoint: string | null = null;
    const rawText = await req.text();
    if (rawText.trim().length > 0) {
      try {
        const parsed = JSON.parse(rawText) as Record<string, unknown>;
        if (typeof parsed.endpoint === "string" && parsed.endpoint.trim().length > 0) {
          endpoint = parsed.endpoint.trim();
        }
      } catch {
        return NextResponse.json(
          { error: "Dữ liệu JSON không hợp lệ." },
          { status: 400 }
        );
      }
    }

    const result = await prisma.pushSubscription.deleteMany({
      where: endpoint
        ? { endpoint, userId: user.id }
        : { userId: user.id },
    });

    return NextResponse.json({ ok: true, removed: result.count }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
