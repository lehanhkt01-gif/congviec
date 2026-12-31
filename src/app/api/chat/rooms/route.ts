import { NextResponse } from "next/server";
import { ChatRoomCode } from "@prisma/client";
import { prisma } from "@/lib/auth";
import {
  CHAT_ROOM_META,
  getAllowedChatRooms,
} from "@/lib/chat/group-chat-guard";
import { handleApiError } from "@/app/api/_lib/response";
import { requireGuardUser } from "@/app/api/grassroots/_lib";
import {
  assertNotGuestForChat,
  buildChatRoomMemberWhere,
  CHAT_MESSAGE_INCLUDE,
  formatChatMessageItem,
} from "@/app/api/chat/rooms/_lib";

export async function GET() {
  try {
    const user = await requireGuardUser();
    assertNotGuestForChat(user);

    const allowedRooms = getAllowedChatRooms(user);

    const readStates = await prisma.groupChatReadState.findMany({
      where: {
        userId: user.id,
      },
      select: {
        roomCode: true,
        lastReadAt: true,
      },
    });

    const readStateMap = new Map<ChatRoomCode, Date>();
    for (const rs of readStates) {
      const readDate =
        rs.lastReadAt instanceof Date ? rs.lastReadAt : new Date(rs.lastReadAt);
      readStateMap.set(rs.roomCode, readDate);
    }

    const rooms = await Promise.all(
      allowedRooms.map(async (roomCode) => {
        const meta = CHAT_ROOM_META[roomCode];
        const lastReadAt = readStateMap.get(roomCode);

        const [unreadCount, memberCount, latestMsg] = await Promise.all([
          prisma.groupChatMessage.count({
            where: {
              roomCode,
              deletedAt: null,
              senderId: { not: user.id },
              ...(lastReadAt ? { createdAt: { gt: lastReadAt } } : {}),
            },
          }),
          prisma.user.count({
            where: buildChatRoomMemberWhere(roomCode),
          }),
          prisma.groupChatMessage.findFirst({
            where: {
              roomCode,
              deletedAt: null,
            },
            include: CHAT_MESSAGE_INCLUDE,
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          }),
        ]);

        return {
          roomCode,
          title: meta.title,
          subtitle: meta.subtitle,
          unreadCount,
          memberCount,
          lastMessage: latestMsg ? formatChatMessageItem(latestMsg) : null,
        };
      })
    );

    return NextResponse.json({ rooms });
  } catch (error) {
    return handleApiError(error);
  }
}
