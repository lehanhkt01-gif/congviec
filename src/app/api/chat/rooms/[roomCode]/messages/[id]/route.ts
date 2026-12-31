import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/auth";
import {
  assertCanAccessChatRoom,
  isValidChatRoomCode,
} from "@/lib/chat/group-chat-guard";
import { emitChatEvent } from "@/lib/chat/event-bus";
import { RbacError } from "@/lib/rbac";
import { handleApiError } from "@/app/api/_lib/response";
import { requireGuardUser } from "@/app/api/grassroots/_lib";
import { assertNotGuestForChat } from "@/app/api/chat/rooms/_lib";

type RouteContext = { params: Promise<{ roomCode: string; id: string }> };

export async function DELETE(_req: NextRequest, context: RouteContext) {
  try {
    const user = await requireGuardUser();
    assertNotGuestForChat(user);

    const { roomCode, id } = await context.params;
    if (!isValidChatRoomCode(roomCode)) {
      return NextResponse.json(
        { error: "Không tìm thấy phòng trao đổi." },
        { status: 404 }
      );
    }

    assertCanAccessChatRoom(user, roomCode);

    const msg = await prisma.groupChatMessage.findUnique({
      where: { id },
      select: {
        id: true,
        roomCode: true,
        senderId: true,
        deletedAt: true,
      },
    });

    if (!msg || msg.roomCode !== roomCode) {
      return NextResponse.json(
        { error: "Không tìm thấy tin nhắn trong nhóm trao đổi này." },
        { status: 404 }
      );
    }

    if (msg.senderId !== user.id && user.role !== Role.EXECUTIVE) {
      throw new RbacError(
        403,
        "Bạn chỉ có quyền thu hồi tin nhắn do chính mình gửi."
      );
    }

    if (!msg.deletedAt) {
      await prisma.groupChatMessage.update({
        where: { id: msg.id },
        data: {
          deletedAt: new Date(),
        },
      });
    }

    emitChatEvent(roomCode, {
      type: "delete_message",
      messageId: msg.id,
    });

    return NextResponse.json({
      ok: true,
      messageId: msg.id,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
