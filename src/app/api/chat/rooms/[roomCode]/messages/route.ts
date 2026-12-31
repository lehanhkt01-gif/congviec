import { NextRequest, NextResponse } from "next/server";
import {
  AccountLayer,
  ChatRoomCode,
  NotificationType,
  Role,
} from "@prisma/client";
import { prisma } from "@/lib/auth";
import {
  assertCanAccessChatRoom,
  CHAT_ROOM_META,
  ChatMentionableUser,
  getChatMentionableUsers,
  isValidChatRoomCode,
} from "@/lib/chat/group-chat-guard";
import { emitChatEvent } from "@/lib/chat/event-bus";
import { dispatchPushInBackground } from "@/lib/push/web-push";
import { handleApiError } from "@/app/api/_lib/response";
import { requireGuardUser } from "@/app/api/grassroots/_lib";
import {
  assertNotGuestForChat,
  CHAT_MESSAGE_INCLUDE,
  formatChatMessageItem,
} from "@/app/api/chat/rooms/_lib";

type RouteContext = { params: Promise<{ roomCode: string }> };

const DEFAULT_MESSAGE_LIMIT = 40;
const MAX_MESSAGE_LIMIT = 80;
const MAX_MESSAGE_LENGTH = 4000;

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

    assertCanAccessChatRoom(user, roomCode);

    const rawCursor = req.nextUrl.searchParams.get("cursor");
    const cursor =
      typeof rawCursor === "string" && rawCursor.trim().length > 0
        ? rawCursor.trim()
        : null;

    const rawLimit = req.nextUrl.searchParams.get("limit");
    const parsedLimit = rawLimit ? Number.parseInt(rawLimit, 10) : DEFAULT_MESSAGE_LIMIT;
    const limit = Number.isFinite(parsedLimit)
      ? Math.min(MAX_MESSAGE_LIMIT, Math.max(1, parsedLimit))
      : DEFAULT_MESSAGE_LIMIT;

    if (cursor) {
      const cursorRecord = await prisma.groupChatMessage.findUnique({
        where: { id: cursor },
        select: { id: true, roomCode: true },
      });
      if (!cursorRecord || cursorRecord.roomCode !== roomCode) {
        return NextResponse.json(
          { error: "Con trỏ phân trang (cursor) không hợp lệ." },
          { status: 400 }
        );
      }
    }

    const rowsDesc = await prisma.groupChatMessage.findMany({
      where: { roomCode },
      include: CHAT_MESSAGE_INCLUDE,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });

    const hasMore = rowsDesc.length > limit;
    const pageDesc = hasMore ? rowsDesc.slice(0, limit) : rowsDesc;
    const orderedAsc = [...pageDesc].reverse();
    const messages = orderedAsc.map(formatChatMessageItem);
    const nextCursor =
      hasMore && orderedAsc.length > 0 ? orderedAsc[0].id : null;

    return NextResponse.json({
      messages,
      nextCursor,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest, context: RouteContext) {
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

    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "Dữ liệu JSON không hợp lệ." },
        { status: 400 }
      );
    }

    const content =
      typeof body.content === "string" ? body.content.trim() : "";
    if (!content) {
      return NextResponse.json(
        { error: "Nội dung tin nhắn không được để trống." },
        { status: 400 }
      );
    }
    if (content.length > MAX_MESSAGE_LENGTH) {
      return NextResponse.json(
        {
          error: `Nội dung tin nhắn không được vượt quá ${MAX_MESSAGE_LENGTH} ký tự.`,
        },
        { status: 400 }
      );
    }

    const rawReplyToId =
      typeof body.replyToId === "string" && body.replyToId.trim().length > 0
        ? body.replyToId.trim()
        : null;

    let validReplyToId: string | null = null;
    if (rawReplyToId) {
      const parentMsg = await prisma.groupChatMessage.findUnique({
        where: { id: rawReplyToId },
        select: { id: true, roomCode: true },
      });
      if (!parentMsg || parentMsg.roomCode !== roomCode) {
        return NextResponse.json(
          { error: "Tin nhắn phản hồi không tồn tại trong nhóm này." },
          { status: 400 }
        );
      }
      validReplyToId = parentMsg.id;
    }

    const rawMentionIds = Array.isArray(body.mentionedUserIds)
      ? body.mentionedUserIds
          .filter(
            (item): item is string =>
              typeof item === "string" && item.trim().length > 0
          )
          .map((item) => item.trim())
      : [];

    let validMentionIds: string[] = [];
    const mentionableMap = new Map<string, ChatMentionableUser>();

    if (rawMentionIds.length > 0) {
      const mentionableUsers = await getChatMentionableUsers(user, roomCode);
      for (const member of mentionableUsers) {
        mentionableMap.set(member.id, member);
      }
      validMentionIds = Array.from(
        new Set(rawMentionIds.filter((uid) => mentionableMap.has(uid)))
      );
    }

    const created = await prisma.groupChatMessage.create({
      data: {
        roomCode,
        senderId: user.id,
        content,
        mentionedUserIds: validMentionIds,
        replyToId: validReplyToId,
      },
      include: CHAT_MESSAGE_INCLUDE,
    });

    const createdDate =
      created.createdAt instanceof Date
        ? created.createdAt
        : new Date(created.createdAt);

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
        lastReadAt: createdDate,
        lastReadMessageId: created.id,
      },
      update: {
        lastReadAt: createdDate,
        lastReadMessageId: created.id,
      },
    });

    const formattedMessage = formatChatMessageItem(created);

    emitChatEvent(roomCode, {
      type: "new_message",
      message: formattedMessage as unknown as Record<string, unknown>,
    });

    const notifyRecipientIds = validMentionIds.filter((uid) => uid !== user.id);
    const roomTitle = CHAT_ROOM_META[roomCode].title;
    const snippet = `${user.name}: ${content.slice(0, 120)}`;

    if (notifyRecipientIds.length > 0) {
      const mentionNotifications = notifyRecipientIds.map((recipientId) => {
        const recipientRole = mentionableMap.get(recipientId)?.role;
        const basePath =
          recipientRole === Role.VILLAGE_REP ? "/grassroots" : "/dashboard";
        return {
          recipientId,
          actorId: user.id,
          type: NotificationType.CHAT_MENTION,
          title: `Bạn được nhắc tên trong ${roomTitle}`,
          body: snippet,
          linkUrl: `${basePath}?openChat=${roomCode}&msgId=${created.id}`,
        };
      });

      await prisma.notification.createMany({
        data: mentionNotifications,
      });

      const recipientsByLink = new Map<string, string[]>();
      for (const item of mentionNotifications) {
        const list = recipientsByLink.get(item.linkUrl) ?? [];
        list.push(item.recipientId);
        recipientsByLink.set(item.linkUrl, list);
      }

      for (const [linkUrl, recipientIds] of recipientsByLink.entries()) {
        dispatchPushInBackground(recipientIds, {
          title: `Bạn được nhắc tên trong ${roomTitle}`,
          body: snippet,
          url: linkUrl,
          tag: `chat-mention-${roomCode}`,
        });
      }
    }

    if (roomCode === ChatRoomCode.COMMUNE_AGENCY_GROUP) {
      const mentionedSet = new Set(notifyRecipientIds);
      const otherCommuneMembers = await prisma.user.findMany({
        where: {
          id: { not: user.id },
          accountLayer: AccountLayer.COMMUNE_AGENCY,
          role: { not: Role.GUEST },
          isActive: true,
          deletedAt: null,
        },
        select: { id: true },
      });

      const groupRecipientIds = otherCommuneMembers
        .map((m) => m.id)
        .filter((uid) => !mentionedSet.has(uid));

      if (groupRecipientIds.length > 0) {
        dispatchPushInBackground(groupRecipientIds, {
          title: roomTitle,
          body: snippet,
          url: `/dashboard?openChat=${roomCode}&msgId=${created.id}`,
          tag: "chat-commune",
        });
      }
    }

    return NextResponse.json({ message: formattedMessage }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
