import { AccountLayer, ChatRoomCode, Prisma, Role } from "@prisma/client";
import { RbacError } from "@/lib/rbac";

export const CHAT_SENDER_SELECT = {
  id: true,
  name: true,
  position: true,
  role: true,
  orgCode: true,
  villageCode: true,
  villageName: true,
  avatarUrl: true,
} satisfies Prisma.UserSelect;

export const CHAT_MESSAGE_INCLUDE = {
  sender: {
    select: CHAT_SENDER_SELECT,
  },
  replyTo: {
    select: {
      id: true,
      content: true,
      deletedAt: true,
      sender: {
        select: {
          name: true,
        },
      },
    },
  },
} satisfies Prisma.GroupChatMessageInclude;

export type ChatMessageWithRelations = Prisma.GroupChatMessageGetPayload<{
  include: typeof CHAT_MESSAGE_INCLUDE;
}>;

export interface ChatMessageSender {
  id: string;
  name: string;
  position: string;
  role: Role;
  orgCode: string;
  villageCode: string | null;
  villageName: string | null;
  avatarUrl: string | null;
}

export interface ChatMessageReplyPreview {
  id: string;
  senderName: string;
  content: string;
}

export interface ChatMessageItem {
  id: string;
  roomCode: ChatRoomCode;
  senderId: string;
  content: string;
  mentionedUserIds: string[];
  replyToId: string | null;
  replyTo: ChatMessageReplyPreview | null;
  createdAt: string;
  deletedAt: string | null;
  sender: ChatMessageSender;
}

function toIsoString(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function parseMentionedUserIds(raw: Prisma.JsonValue): string[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.filter((item): item is string => typeof item === "string");
}

/**
 * Chuẩn hóa GroupChatMessage theo hợp đồng JSON Zero-Leak PII:
 * Tuyệt đối không chứa email, phone, passwordHash, vtvlCode.
 */
export function formatChatMessageItem(
  msg: ChatMessageWithRelations
): ChatMessageItem {
  const isDeleted = Boolean(msg.deletedAt);

  return {
    id: msg.id,
    roomCode: msg.roomCode,
    senderId: msg.senderId,
    content: isDeleted ? "" : msg.content,
    mentionedUserIds: isDeleted ? [] : parseMentionedUserIds(msg.mentionedUserIds),
    replyToId: msg.replyToId ?? null,
    replyTo: msg.replyTo
      ? {
          id: msg.replyTo.id,
          senderName: msg.replyTo.sender?.name ?? "Cán bộ",
          content: msg.replyTo.deletedAt ? "" : msg.replyTo.content,
        }
      : null,
    createdAt: toIsoString(msg.createdAt),
    deletedAt: msg.deletedAt ? toIsoString(msg.deletedAt) : null,
    sender: {
      id: msg.sender.id,
      name: msg.sender.name,
      position: msg.sender.position,
      role: msg.sender.role,
      orgCode: msg.sender.orgCode,
      villageCode: msg.sender.villageCode ?? null,
      villageName: msg.sender.villageName ?? null,
      avatarUrl: msg.sender.avatarUrl ?? null,
    },
  };
}

export function buildChatRoomMemberWhere(
  roomCode: ChatRoomCode
): Prisma.UserWhereInput {
  if (roomCode === ChatRoomCode.COMMUNE_AGENCY_GROUP) {
    return {
      isActive: true,
      deletedAt: null,
      accountLayer: AccountLayer.COMMUNE_AGENCY,
      role: {
        in: [Role.EXECUTIVE, Role.DEPUTY, Role.STAFF],
      },
    };
  }

  return {
    isActive: true,
    deletedAt: null,
    role: {
      in: [Role.EXECUTIVE, Role.DEPUTY, Role.STAFF, Role.VILLAGE_REP],
    },
  };
}

export function assertNotGuestForChat(user: { role: Role }): void {
  if (user.role === Role.GUEST) {
    throw new RbacError(
      403,
      "Tài khoản Khách (GUEST) không có quyền truy cập nhóm trao đổi nội bộ."
    );
  }
}
