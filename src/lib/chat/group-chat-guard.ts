import { AccountLayer, ChatRoomCode, Role } from "@prisma/client";
import { prisma } from "@/lib/auth";
import { RbacError } from "@/lib/rbac";

export interface ChatRoomMeta {
  code: ChatRoomCode;
  name: string;
  title: string;
  subtitle: string;
  description: string;
}

export const CHAT_ROOM_CODES: readonly ChatRoomCode[] = [
  ChatRoomCode.COMMUNE_AGENCY_GROUP,
  ChatRoomCode.GRASSROOTS_ALL_GROUP,
] as const;

export const CHAT_ROOM_META: Record<ChatRoomCode, ChatRoomMeta> = {
  [ChatRoomCode.COMMUNE_AGENCY_GROUP]: {
    code: ChatRoomCode.COMMUNE_AGENCY_GROUP,
    name: "Nhóm Cơ quan Mặt trận xã",
    title: "Nhóm Cơ quan Mặt trận xã",
    subtitle: "10 cán bộ cơ quan xã",
    description: "10 cán bộ cơ quan xã",
  },
  [ChatRoomCode.GRASSROOTS_ALL_GROUP]: {
    code: ChatRoomCode.GRASSROOTS_ALL_GROUP,
    name: "Nhóm Cán bộ 20 Thôn, Buôn",
    title: "Nhóm Cán bộ 20 Thôn, Buôn",
    subtitle: "Cán bộ xã & 20 thôn, buôn",
    description: "Cán bộ xã & 20 thôn, buôn",
  },
};

export interface ChatGuardUser {
  id: string;
  role: Role;
  accountLayer?: AccountLayer | null;
  isActive?: boolean | null;
  deletedAt?: Date | null;
  orgCode?: string | null;
  villageCode?: string | null;
  villageName?: string | null;
}

export interface ChatMentionableUser {
  id: string;
  name: string;
  position: string;
  role: Role;
  orgCode: string;
  accountLayer: AccountLayer;
  villageCode: string | null;
  villageName: string | null;
  avatarUrl: string | null;
}

const COMMUNE_AGENCY_ALLOWED_ROLES: ReadonlySet<Role> = new Set<Role>([
  Role.EXECUTIVE,
  Role.DEPUTY,
  Role.STAFF,
]);

const GRASSROOTS_GROUP_ALLOWED_ROLES: ReadonlySet<Role> = new Set<Role>([
  Role.EXECUTIVE,
  Role.DEPUTY,
  Role.STAFF,
  Role.VILLAGE_REP,
]);

export function isValidChatRoomCode(value: unknown): value is ChatRoomCode {
  return (
    typeof value === "string" &&
    (value === ChatRoomCode.COMMUNE_AGENCY_GROUP ||
      value === ChatRoomCode.GRASSROOTS_ALL_GROUP)
  );
}

function isUserActiveForChat(user: ChatGuardUser | null | undefined): user is ChatGuardUser {
  if (!user || !user.id) {
    return false;
  }
  if (user.isActive === false || Boolean(user.deletedAt)) {
    return false;
  }
  if (user.role === Role.GUEST) {
    return false;
  }
  return true;
}

/**
 * Zero-Trust kiểm tra quyền truy cập phòng chat nhóm:
 * - GUEST hoặc tài khoản không active / đã xóa -> chặn cả 02 phòng.
 * - COMMUNE_AGENCY_GROUP: CHỈ cho phép tài khoản tầng COMMUNE_AGENCY có role EXECUTIVE | DEPUTY | STAFF
 *   (chặn cứng mọi VILLAGE_REP / GRASSROOTS_VILLAGE).
 * - GRASSROOTS_ALL_GROUP: cho phép EXECUTIVE | DEPUTY | STAFF | VILLAGE_REP.
 */
export function canAccessChatRoom(
  user: ChatGuardUser | null | undefined,
  roomCode: ChatRoomCode | string
): boolean {
  if (!isUserActiveForChat(user) || !isValidChatRoomCode(roomCode)) {
    return false;
  }

  if (roomCode === ChatRoomCode.COMMUNE_AGENCY_GROUP) {
    if (
      user.role === Role.VILLAGE_REP ||
      user.accountLayer === AccountLayer.GRASSROOTS_VILLAGE
    ) {
      return false;
    }
    const effectiveLayer = user.accountLayer ?? AccountLayer.COMMUNE_AGENCY;
    return (
      effectiveLayer === AccountLayer.COMMUNE_AGENCY &&
      COMMUNE_AGENCY_ALLOWED_ROLES.has(user.role)
    );
  }

  if (roomCode === ChatRoomCode.GRASSROOTS_ALL_GROUP) {
    return GRASSROOTS_GROUP_ALLOWED_ROLES.has(user.role);
  }

  return false;
}

/**
 * Ném RbacError(403) khi user không đủ quyền truy cập phòng chat.
 */
export function assertCanAccessChatRoom(
  user: ChatGuardUser | null | undefined,
  roomCode: ChatRoomCode | string
): asserts roomCode is ChatRoomCode {
  if (!isValidChatRoomCode(roomCode)) {
    throw new RbacError(403, "Phòng trao đổi không hợp lệ hoặc không có quyền truy cập.");
  }

  if (!user || user.isActive === false || Boolean(user.deletedAt)) {
    throw new RbacError(403, "Tài khoản không hoạt động, không thể truy cập phòng chat.");
  }

  if (user.role === Role.GUEST) {
    throw new RbacError(
      403,
      "Tài khoản Khách (GUEST) không có quyền truy cập nhóm trao đổi nội bộ."
    );
  }

  if (!canAccessChatRoom(user, roomCode)) {
    throw new RbacError(
      403,
      roomCode === ChatRoomCode.COMMUNE_AGENCY_GROUP
        ? "Tài khoản cơ sở thôn/buôn không có quyền truy cập Nhóm Cơ quan Mặt trận xã."
        : "Bạn không có quyền truy cập nhóm trao đổi này."
    );
  }
}

/**
 * Trả danh sách mã phòng chat hợp lệ của user:
 * - EXECUTIVE / DEPUTY / STAFF (COMMUNE_AGENCY): [COMMUNE_AGENCY_GROUP, GRASSROOTS_ALL_GROUP]
 * - VILLAGE_REP: [GRASSROOTS_ALL_GROUP]
 * - GUEST hoặc không active: []
 */
export function getAllowedChatRooms(
  user: ChatGuardUser | null | undefined
): ChatRoomCode[] {
  return CHAT_ROOM_CODES.filter((code) => canAccessChatRoom(user, code));
}

function foldVietnameseText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

/**
 * Truy vấn danh sách thành viên active trong phòng để @mention (Zero-Leak PII):
 * - Bắt buộc kiểm tra assertCanAccessChatRoom(actor, roomCode).
 * - CHỈ trả { id, name, position, role, orgCode, accountLayer, villageCode, villageName, avatarUrl }.
 * - TUYỆT ĐỐI KHÔNG trả email, phone, passwordHash, vtvlCode.
 */
export async function getChatMentionableUsers(
  actor: ChatGuardUser,
  roomCode: ChatRoomCode | string,
  q?: string
): Promise<ChatMentionableUser[]> {
  assertCanAccessChatRoom(actor, roomCode);

  const where =
    roomCode === ChatRoomCode.COMMUNE_AGENCY_GROUP
      ? {
          isActive: true,
          deletedAt: null,
          accountLayer: AccountLayer.COMMUNE_AGENCY,
          role: { in: [Role.EXECUTIVE, Role.DEPUTY, Role.STAFF] },
        }
      : {
          isActive: true,
          deletedAt: null,
          role: {
            in: [Role.EXECUTIVE, Role.DEPUTY, Role.STAFF, Role.VILLAGE_REP],
          },
        };

  const rows = await prisma.user.findMany({
    where,
    select: {
      id: true,
      name: true,
      position: true,
      role: true,
      orgCode: true,
      accountLayer: true,
      villageCode: true,
      villageName: true,
      avatarUrl: true,
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });

  const safeUsers: ChatMentionableUser[] = rows.map((u) => ({
    id: u.id,
    name: u.name,
    position: u.position,
    role: u.role,
    orgCode: u.orgCode,
    accountLayer: u.accountLayer,
    villageCode: u.villageCode ?? null,
    villageName: u.villageName ?? null,
    avatarUrl: u.avatarUrl ?? null,
  }));

  const keyword = typeof q === "string" ? q.trim() : "";
  if (!keyword) {
    return safeUsers;
  }

  const lowerQ = keyword.toLowerCase();
  const foldedQ = foldVietnameseText(keyword);

  return safeUsers.filter((u) => {
    const fields = [u.name, u.position, u.villageName ?? "", u.orgCode];
    return fields.some(
      (field) =>
        field.toLowerCase().includes(lowerQ) ||
        foldVietnameseText(field).includes(foldedQ)
    );
  });
}
