import { NextRequest, NextResponse } from "next/server";
import {
  getChatMentionableUsers,
  isValidChatRoomCode,
} from "@/lib/chat/group-chat-guard";
import { handleApiError } from "@/app/api/_lib/response";
import { requireGuardUser } from "@/app/api/grassroots/_lib";
import { assertNotGuestForChat } from "@/app/api/chat/rooms/_lib";

type RouteContext = { params: Promise<{ roomCode: string }> };

export async function GET(req: NextRequest, context: RouteContext) {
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

    const q = req.nextUrl.searchParams.get("q") ?? undefined;
    const users = await getChatMentionableUsers(user, roomCode, q);

    return NextResponse.json({ users });
  } catch (error) {
    return handleApiError(error);
  }
}
