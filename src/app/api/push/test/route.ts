import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { RbacError, requireSession } from "@/lib/rbac";
import { isWebPushConfigured, sendPushToUsers } from "@/lib/push/web-push";
import { handleApiError } from "@/app/api/_lib/response";

export async function POST() {
  try {
    const user = await requireSession();
    if (user.role === Role.GUEST) {
      throw new RbacError(
        403,
        "Tài khoản Khách (GUEST) chỉ có quyền xem, không thể gửi thông báo thử."
      );
    }

    if (!isWebPushConfigured()) {
      return NextResponse.json(
        {
          ok: false,
          error: "Máy chủ chưa cấu hình VAPID key cho thông báo đẩy.",
        },
        { status: 503 }
      );
    }

    const result = await sendPushToUsers([user.id], {
      title: "KPI Mặt trận xã Ea Súp",
      body: "Thông báo đẩy đã hoạt động trên thiết bị này!",
      url: "/dashboard",
      tag: "push-test",
    });

    return NextResponse.json(
      {
        ok: result.sent > 0,
        sent: result.sent,
        failed: result.failed,
        removed: result.removed,
        message:
          result.sent > 0
            ? `Đã gửi thông báo thử tới ${result.sent} thiết bị.`
            : result.skipped === "NO_SUBSCRIPTIONS"
              ? "Chưa có thiết bị nào đăng ký nhận thông báo đẩy."
              : "Không thể gửi thông báo thử tới thiết bị.",
      },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
