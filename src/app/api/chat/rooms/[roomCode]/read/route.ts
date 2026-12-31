import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/auth";
import {
  assertCanAccessChatRoom,
  isValidChatRoomCode,
} from "@/lib/chat/group-chat-guard";
import { handleApiError } from "@/app/api/_lib/response";
import { requireGuardUser } from "@/app/api/grassroots/_lib";
import { assertNotGuestForChat } from "@/app/api/chat/rooms/_lib";

type RouteContext = { params: Promise<{ roomCode: string }> };

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const user = await requireGuardUser();
    assertNotGuestForChat(user);

    const { roomCode } = await context.params;
    if (!isValidChatRoomCode(roomCode)) {
      return NextResponse.json(
        { error: "Không tìm thấy phòng trao đổi." },
        { status: 404 }
      );
    }

    assertCanAccessChatRoom(user, roomCode);

    let lastReadMessageId: string | undefined;
    const rawText = await req.text();
    if (rawText.trim().length > 0) {
      let body: Record<string, unknown>;
      try {
        body = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        return NextResponse.json(
          { error: "Dữ liệu JSON không hợp lệ." },
          { status: 400 }
        );
      }

      if (
        typeof body.lastReadMessageId === "string" &&
        body.lastReadMessageId.trim().length > 0
      ) {
        lastReadMessageId = body.lastReadMessageId.trim();
      }
    }

    const now = new Date();
    const latestMsg = await prisma.groupChatMessage.findFirst({
      where: {
        roomCode,
        deletedAt: null,
      },
      select: {
        createdAt: true,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });

    const latestCreatedAt =
      latestMsg?.createdAt instanceof Date
        ? latestMsg.createdAt
        : latestMsg?.createdAt
          ? new Date(latestMsg.createdAt)
          : null;

    const lastReadAt =
      latestCreatedAt && latestCreatedAt.getTime() > now.getTime()
        ? latestCreatedAt
        : now;

    await prisma.groupChatReadState.upsert({
      where: {
        roomCode_userId: {
          roomCode,
          userId: user.id,
        },
      },
      create: {
        roomCode,
        userId: user.id,
        lastReadAt,
        lastReadMessageId: lastReadMessageId ?? null,
      },
      update: {
        lastReadAt,
        ...(lastReadMessageId !== undefined ? { lastReadMessageId } : {}),
      },
    });

    return NextResponse.json({
      ok: true,
      unreadCount: 0,
      lastReadAt: lastReadAt.toISOString(),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
