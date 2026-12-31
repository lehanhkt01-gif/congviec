import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  AccountLayer,
  ChatRoomCode,
  NotificationType,
  Role,
} from "@prisma/client";

const {
  mockAuth,
  mockUserFindUnique,
  mockUserFindMany,
  mockUserCount,
  mockMsgFindUnique,
  mockMsgFindFirst,
  mockMsgFindMany,
  mockMsgCreate,
  mockMsgUpdate,
  mockMsgCount,
  mockReadStateFindMany,
  mockReadStateUpsert,
  mockNotificationCreateMany,
} = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockUserFindUnique: vi.fn(),
  mockUserFindMany: vi.fn(),
  mockUserCount: vi.fn(),
  mockMsgFindUnique: vi.fn(),
  mockMsgFindFirst: vi.fn(),
  mockMsgFindMany: vi.fn(),
  mockMsgCreate: vi.fn(),
  mockMsgUpdate: vi.fn(),
  mockMsgCount: vi.fn(),
  mockReadStateFindMany: vi.fn(),
  mockReadStateUpsert: vi.fn(),
  mockNotificationCreateMany: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  auth: (...args: unknown[]) => mockAuth(...args),
  prisma: {
    user: {
      findUnique: (...args: unknown[]) => mockUserFindUnique(...args),
      findMany: (...args: unknown[]) => mockUserFindMany(...args),
      count: (...args: unknown[]) => mockUserCount(...args),
    },
    groupChatMessage: {
      findUnique: (...args: unknown[]) => mockMsgFindUnique(...args),
      findFirst: (...args: unknown[]) => mockMsgFindFirst(...args),
      findMany: (...args: unknown[]) => mockMsgFindMany(...args),
      create: (...args: unknown[]) => mockMsgCreate(...args),
      update: (...args: unknown[]) => mockMsgUpdate(...args),
      count: (...args: unknown[]) => mockMsgCount(...args),
    },
    groupChatReadState: {
      findMany: (...args: unknown[]) => mockReadStateFindMany(...args),
      upsert: (...args: unknown[]) => mockReadStateUpsert(...args),
    },
    notification: {
      createMany: (...args: unknown[]) => mockNotificationCreateMany(...args),
    },
  },
}));

import { GET as getRooms } from "@/app/api/chat/rooms/route";
import {
  GET as getMessages,
  POST as postMessage,
} from "@/app/api/chat/rooms/[roomCode]/messages/route";
import { DELETE as deleteMessage } from "@/app/api/chat/rooms/[roomCode]/messages/[id]/route";
import { PATCH as markRead } from "@/app/api/chat/rooms/[roomCode]/read/route";
import { GET as getMentionable } from "@/app/api/chat/rooms/[roomCode]/mentionable/route";
import { GET as streamRoom } from "@/app/api/chat/rooms/[roomCode]/stream/route";
import {
  emitChatEvent,
  getChatEventEmitter,
  subscribeChatRoom,
} from "@/lib/chat/event-bus";
import {
  canAccessChatRoom,
  getAllowedChatRooms,
} from "@/lib/chat/group-chat-guard";

const EXEC_USER = {
  id: "u-exec",
  email: "exec@easupso.com",
  name: "Nguyễn Văn Lãnh Đạo",
  position: "Chủ tịch UBMTTQ xã",
  role: Role.EXECUTIVE,
  orgCode: "MTTQ",
  accountLayer: AccountLayer.COMMUNE_AGENCY,
  villageCode: null,
  villageName: null,
  avatarUrl: null,
  isActive: true,
  deletedAt: null,
};

const STAFF_USER = {
  id: "u-staff",
  email: "staff@easupso.com",
  name: "Trần Thị Chuyên Viên",
  position: "Chuyên viên",
  role: Role.STAFF,
  orgCode: "MTTQ",
  accountLayer: AccountLayer.COMMUNE_AGENCY,
  villageCode: null,
  villageName: null,
  avatarUrl: null,
  isActive: true,
  deletedAt: null,
};

const VILLAGE_USER = {
  id: "u-village-1",
  email: "thon1@easupso.com",
  name: "Lê Văn Thôn Một",
  position: "Trưởng Ban CTMT Thôn 1",
  role: Role.VILLAGE_REP,
  orgCode: "BAN_CTMT",
  accountLayer: AccountLayer.GRASSROOTS_VILLAGE,
  villageCode: "THON_01",
  villageName: "Thôn 1",
  avatarUrl: null,
  isActive: true,
  deletedAt: null,
};

const GUEST_USER = {
  id: "u-guest",
  email: "guest@easupso.com",
  name: "Khách Đảng ủy",
  position: "Khách",
  role: Role.GUEST,
  orgCode: "MTTQ",
  accountLayer: AccountLayer.COMMUNE_AGENCY,
  villageCode: null,
  villageName: null,
  avatarUrl: null,
  isActive: true,
  deletedAt: null,
};

function asUser(user: typeof EXEC_USER | typeof STAFF_USER | typeof VILLAGE_USER | typeof GUEST_USER) {
  mockAuth.mockResolvedValue({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      orgCode: user.orgCode,
      isActive: user.isActive,
    },
  });
  mockUserFindUnique.mockResolvedValue({
    id: user.id,
    role: user.role,
    isActive: user.isActive,
    deletedAt: user.deletedAt,
    accountLayer: user.accountLayer,
    orgCode: user.orgCode,
    villageCode: user.villageCode,
    villageName: user.villageName,
    mustChangePassword: false,
  });
}

function makeMessageRecord(overrides: Partial<{
  id: string;
  roomCode: ChatRoomCode;
  senderId: string;
  content: string;
  mentionedUserIds: string[];
  replyToId: string | null;
  createdAt: Date;
  deletedAt: Date | null;
  sender: typeof EXEC_USER;
}> = {}) {
  const sender = overrides.sender ?? EXEC_USER;
  return {
    id: overrides.id ?? "msg-1",
    roomCode: overrides.roomCode ?? ChatRoomCode.COMMUNE_AGENCY_GROUP,
    senderId: overrides.senderId ?? sender.id,
    content: overrides.content ?? "Nội dung trao đổi mẫu",
    mentionedUserIds: overrides.mentionedUserIds ?? [],
    replyToId: overrides.replyToId ?? null,
    createdAt: overrides.createdAt ?? new Date("2026-12-31T03:00:00.000Z"),
    deletedAt: overrides.deletedAt ?? null,
    sender: {
      id: sender.id,
      name: sender.name,
      position: sender.position,
      role: sender.role,
      orgCode: sender.orgCode,
      villageCode: sender.villageCode,
      villageName: sender.villageName,
      avatarUrl: sender.avatarUrl,
    },
    replyTo: null,
  };
}

function assertNoPii(payload: unknown) {
  const text = JSON.stringify(payload);
  expect(text).not.toContain('"email"');
  expect(text).not.toContain('"phone"');
  expect(text).not.toContain('"passwordHash"');
  expect(text).not.toContain('"vtvlCode"');
}

describe("Group Chat Realtime & RBAC (v6)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockReadStateFindMany.mockResolvedValue([]);
    mockReadStateUpsert.mockResolvedValue({});
    mockNotificationCreateMany.mockResolvedValue({ count: 0 });
    mockMsgCount.mockResolvedValue(0);
    mockUserCount.mockResolvedValue(10);
    mockMsgFindFirst.mockResolvedValue(null);
    mockMsgFindMany.mockResolvedValue([]);
    mockUserFindMany.mockResolvedValue([]);
  });

  describe("Guard helpers", () => {
    it("maps allowed rooms accurately by role and layer", () => {
      expect(getAllowedChatRooms(EXEC_USER)).toEqual([
        ChatRoomCode.COMMUNE_AGENCY_GROUP,
        ChatRoomCode.GRASSROOTS_ALL_GROUP,
      ]);
      expect(getAllowedChatRooms(STAFF_USER)).toEqual([
        ChatRoomCode.COMMUNE_AGENCY_GROUP,
        ChatRoomCode.GRASSROOTS_ALL_GROUP,
      ]);
      expect(getAllowedChatRooms(VILLAGE_USER)).toEqual([
        ChatRoomCode.GRASSROOTS_ALL_GROUP,
      ]);
      expect(getAllowedChatRooms(GUEST_USER)).toEqual([]);
      expect(
        canAccessChatRoom(VILLAGE_USER, ChatRoomCode.COMMUNE_AGENCY_GROUP)
      ).toBe(false);
    });
  });

  describe("GET /api/chat/rooms", () => {
    it("returns 401 when unauthenticated", async () => {
      mockAuth.mockResolvedValue(null);
      const res = await getRooms();
      expect(res.status).toBe(401);
    });

    it("returns 403 for GUEST", async () => {
      asUser(GUEST_USER);
      const res = await getRooms();
      expect(res.status).toBe(403);
    });

    it("returns both rooms for COMMUNE_AGENCY staff and only grassroots room for VILLAGE_REP", async () => {
      asUser(STAFF_USER);
      mockMsgCount.mockResolvedValue(3);
      mockMsgFindFirst.mockResolvedValue(
        makeMessageRecord({ id: "msg-latest", content: "Tin mới nhất" })
      );

      const staffRes = await getRooms();
      expect(staffRes.status).toBe(200);
      const staffJson = await staffRes.json();
      expect(staffJson.rooms).toHaveLength(2);
      expect(
        staffJson.rooms.map((r: { roomCode: string }) => r.roomCode)
      ).toEqual([
        ChatRoomCode.COMMUNE_AGENCY_GROUP,
        ChatRoomCode.GRASSROOTS_ALL_GROUP,
      ]);
      expect(staffJson.rooms[0].unreadCount).toBe(3);
      assertNoPii(staffJson);

      asUser(VILLAGE_USER);
      const villageRes = await getRooms();
      expect(villageRes.status).toBe(200);
      const villageJson = await villageRes.json();
      expect(villageJson.rooms).toHaveLength(1);
      expect(villageJson.rooms[0].roomCode).toBe(
        ChatRoomCode.GRASSROOTS_ALL_GROUP
      );
      assertNoPii(villageJson);
    });
  });

  describe("Messages GET / POST & Mention Notifications", () => {
    it("blocks VILLAGE_REP from COMMUNE_AGENCY_GROUP (GET and POST) with 403", async () => {
      asUser(VILLAGE_USER);

      const getRes = await getMessages(
        new NextRequest(
          "http://localhost:3000/api/chat/rooms/COMMUNE_AGENCY_GROUP/messages"
        ),
        { params: Promise.resolve({ roomCode: "COMMUNE_AGENCY_GROUP" }) }
      );
      expect(getRes.status).toBe(403);

      const postRes = await postMessage(
        new NextRequest(
          "http://localhost:3000/api/chat/rooms/COMMUNE_AGENCY_GROUP/messages",
          {
            method: "POST",
            body: JSON.stringify({ content: "Xin chào" }),
            headers: { "content-type": "application/json" },
          }
        ),
        { params: Promise.resolve({ roomCode: "COMMUNE_AGENCY_GROUP" }) }
      );
      expect(postRes.status).toBe(403);
    });

    it("returns 404 for unknown roomCode", async () => {
      asUser(EXEC_USER);
      const res = await getMessages(
        new NextRequest("http://localhost:3000/api/chat/rooms/UNKNOWN/messages"),
        { params: Promise.resolve({ roomCode: "UNKNOWN" }) }
      );
      expect(res.status).toBe(404);
    });

    it("returns messages in chronological order with cursor pagination", async () => {
      asUser(EXEC_USER);
      const msg1 = makeMessageRecord({
        id: "m1",
        content: "Cũ hơn",
        createdAt: new Date("2026-12-31T01:00:00.000Z"),
      });
      const msg2 = makeMessageRecord({
        id: "m2",
        content: "Mới hơn",
        createdAt: new Date("2026-12-31T02:00:00.000Z"),
      });
      const msg3 = makeMessageRecord({
        id: "m3",
        content: "Mới nhất",
        createdAt: new Date("2026-12-31T03:00:00.000Z"),
      });
      // limit=2 -> returns 3 rows DESC so hasMore=true
      mockMsgFindMany.mockResolvedValue([msg3, msg2, msg1]);

      const res = await getMessages(
        new NextRequest(
          "http://localhost:3000/api/chat/rooms/COMMUNE_AGENCY_GROUP/messages?limit=2"
        ),
        { params: Promise.resolve({ roomCode: "COMMUNE_AGENCY_GROUP" }) }
      );
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.messages.map((m: { id: string }) => m.id)).toEqual([
        "m2",
        "m3",
      ]);
      expect(json.nextCursor).toBe("m2");
      assertNoPii(json);
    });

    it("validates empty content, too-long content, and cross-room replyToId", async () => {
      asUser(EXEC_USER);

      const emptyRes = await postMessage(
        new NextRequest(
          "http://localhost:3000/api/chat/rooms/COMMUNE_AGENCY_GROUP/messages",
          {
            method: "POST",
            body: JSON.stringify({ content: "   " }),
            headers: { "content-type": "application/json" },
          }
        ),
        { params: Promise.resolve({ roomCode: "COMMUNE_AGENCY_GROUP" }) }
      );
      expect(emptyRes.status).toBe(400);

      const longRes = await postMessage(
        new NextRequest(
          "http://localhost:3000/api/chat/rooms/COMMUNE_AGENCY_GROUP/messages",
          {
            method: "POST",
            body: JSON.stringify({ content: "a".repeat(4001) }),
            headers: { "content-type": "application/json" },
          }
        ),
        { params: Promise.resolve({ roomCode: "COMMUNE_AGENCY_GROUP" }) }
      );
      expect(longRes.status).toBe(400);

      mockMsgFindUnique.mockResolvedValue({
        id: "msg-other-room",
        roomCode: ChatRoomCode.GRASSROOTS_ALL_GROUP,
      });
      const crossReplyRes = await postMessage(
        new NextRequest(
          "http://localhost:3000/api/chat/rooms/COMMUNE_AGENCY_GROUP/messages",
          {
            method: "POST",
            body: JSON.stringify({
              content: "Trả lời chéo phòng",
              replyToId: "msg-other-room",
            }),
            headers: { "content-type": "application/json" },
          }
        ),
        { params: Promise.resolve({ roomCode: "COMMUNE_AGENCY_GROUP" }) }
      );
      expect(crossReplyRes.status).toBe(400);
    });

    it("posts message, emits event, filters invalid mentions, and creates CHAT_MENTION notifications", async () => {
      asUser(EXEC_USER);
      mockUserFindMany.mockResolvedValue([
        EXEC_USER,
        STAFF_USER,
        VILLAGE_USER,
      ]);

      const createdRecord = makeMessageRecord({
        id: "msg-new",
        roomCode: ChatRoomCode.GRASSROOTS_ALL_GROUP,
        senderId: EXEC_USER.id,
        content: "@Trần Thị Chuyên Viên @Lê Văn Thôn Một báo cáo nhé",
        mentionedUserIds: [STAFF_USER.id, VILLAGE_USER.id],
      });
      mockMsgCreate.mockResolvedValue(createdRecord);

      const receivedEvents: unknown[] = [];
      const unsub = subscribeChatRoom(
        ChatRoomCode.GRASSROOTS_ALL_GROUP,
        (payload) => receivedEvents.push(payload)
      );

      try {
        const res = await postMessage(
          new NextRequest(
            "http://localhost:3000/api/chat/rooms/GRASSROOTS_ALL_GROUP/messages",
            {
              method: "POST",
              body: JSON.stringify({
                content: "@Trần Thị Chuyên Viên @Lê Văn Thôn Một báo cáo nhé",
                mentionedUserIds: [
                  EXEC_USER.id, // self -> should NOT notify
                  STAFF_USER.id,
                  VILLAGE_USER.id,
                  "non-existent-id", // invalid -> stripped
                ],
              }),
              headers: { "content-type": "application/json" },
            }
          ),
          { params: Promise.resolve({ roomCode: "GRASSROOTS_ALL_GROUP" }) }
        );

        expect(res.status).toBe(201);
        const json = await res.json();
        expect(json.message.id).toBe("msg-new");
        assertNoPii(json);

        expect(mockReadStateUpsert).toHaveBeenCalledTimes(1);
        expect(receivedEvents).toHaveLength(1);
        expect(mockNotificationCreateMany).toHaveBeenCalledTimes(1);

        const notifArgs = mockNotificationCreateMany.mock.calls[0][0];
        expect(notifArgs.data).toHaveLength(2);

        const staffNotif = notifArgs.data.find(
          (n: { recipientId: string }) => n.recipientId === STAFF_USER.id
        );
        const villageNotif = notifArgs.data.find(
          (n: { recipientId: string }) => n.recipientId === VILLAGE_USER.id
        );

        expect(staffNotif.type).toBe(NotificationType.CHAT_MENTION);
        expect(staffNotif.linkUrl).toBe(
          `/dashboard?openChat=${ChatRoomCode.GRASSROOTS_ALL_GROUP}&msgId=msg-new`
        );
        expect(villageNotif.type).toBe(NotificationType.CHAT_MENTION);
        expect(villageNotif.linkUrl).toBe(
          `/grassroots?openChat=${ChatRoomCode.GRASSROOTS_ALL_GROUP}&msgId=msg-new`
        );
      } finally {
        unsub();
      }
    });
  });

  describe("DELETE /api/chat/rooms/[roomCode]/messages/[id]", () => {
    it("allows sender and EXECUTIVE to soft-delete, blocks other STAFF with 403", async () => {
      mockMsgFindUnique.mockResolvedValue({
        id: "msg-10",
        roomCode: ChatRoomCode.COMMUNE_AGENCY_GROUP,
        senderId: STAFF_USER.id,
        deletedAt: null,
      });
      mockMsgUpdate.mockResolvedValue({});

      // Another non-executive user cannot delete
      asUser({
        ...STAFF_USER,
        id: "u-other-staff",
      });
      const forbiddenRes = await deleteMessage(
        new NextRequest(
          "http://localhost:3000/api/chat/rooms/COMMUNE_AGENCY_GROUP/messages/msg-10",
          { method: "DELETE" }
        ),
        {
          params: Promise.resolve({
            roomCode: "COMMUNE_AGENCY_GROUP",
            id: "msg-10",
          }),
        }
      );
      expect(forbiddenRes.status).toBe(403);

      // Sender can delete
      asUser(STAFF_USER);
      const events: unknown[] = [];
      const unsub = subscribeChatRoom(
        ChatRoomCode.COMMUNE_AGENCY_GROUP,
        (payload) => events.push(payload)
      );
      try {
        const okRes = await deleteMessage(
          new NextRequest(
            "http://localhost:3000/api/chat/rooms/COMMUNE_AGENCY_GROUP/messages/msg-10",
            { method: "DELETE" }
          ),
          {
            params: Promise.resolve({
              roomCode: "COMMUNE_AGENCY_GROUP",
              id: "msg-10",
            }),
          }
        );
        expect(okRes.status).toBe(200);
        expect(mockMsgUpdate).toHaveBeenCalledTimes(1);
        expect(events).toHaveLength(1);
      } finally {
        unsub();
      }
    });
  });

  describe("PATCH /api/chat/rooms/[roomCode]/read", () => {
    it("upserts read state and blocks VILLAGE_REP on COMMUNE_AGENCY_GROUP", async () => {
      asUser(VILLAGE_USER);
      const denied = await markRead(
        new NextRequest(
          "http://localhost:3000/api/chat/rooms/COMMUNE_AGENCY_GROUP/read",
          { method: "PATCH" }
        ),
        { params: Promise.resolve({ roomCode: "COMMUNE_AGENCY_GROUP" }) }
      );
      expect(denied.status).toBe(403);

      asUser(STAFF_USER);
      const res = await markRead(
        new NextRequest(
          "http://localhost:3000/api/chat/rooms/COMMUNE_AGENCY_GROUP/read",
          {
            method: "PATCH",
            body: JSON.stringify({ lastReadMessageId: "msg-5" }),
            headers: { "content-type": "application/json" },
          }
        ),
        { params: Promise.resolve({ roomCode: "COMMUNE_AGENCY_GROUP" }) }
      );
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.ok).toBe(true);
      expect(json.unreadCount).toBe(0);
      expect(mockReadStateUpsert).toHaveBeenCalledTimes(1);
    });
  });

  describe("GET /api/chat/rooms/[roomCode]/mentionable", () => {
    it("supports Vietnamese diacritic-insensitive search and exposes zero PII", async () => {
      asUser(STAFF_USER);
      mockUserFindMany.mockResolvedValue([EXEC_USER, STAFF_USER]);

      const res = await getMentionable(
        new NextRequest(
          "http://localhost:3000/api/chat/rooms/COMMUNE_AGENCY_GROUP/mentionable?q=lanh%20dao"
        ),
        { params: Promise.resolve({ roomCode: "COMMUNE_AGENCY_GROUP" }) }
      );
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.users).toHaveLength(1);
      expect(json.users[0].id).toBe(EXEC_USER.id);
      assertNoPii(json);

      asUser(VILLAGE_USER);
      const denied = await getMentionable(
        new NextRequest(
          "http://localhost:3000/api/chat/rooms/COMMUNE_AGENCY_GROUP/mentionable"
        ),
        { params: Promise.resolve({ roomCode: "COMMUNE_AGENCY_GROUP" }) }
      );
      expect(denied.status).toBe(403);
    });
  });

  describe("GET /api/chat/rooms/[roomCode]/stream (SSE)", () => {
    it("blocks unauthorized users and streams live events until aborted", async () => {
      asUser(VILLAGE_USER);
      const denied = await streamRoom(
        new NextRequest(
          "http://localhost:3000/api/chat/rooms/COMMUNE_AGENCY_GROUP/stream"
        ),
        { params: Promise.resolve({ roomCode: "COMMUNE_AGENCY_GROUP" }) }
      );
      expect(denied.status).toBe(403);

      asUser(STAFF_USER);
      const controller = new AbortController();
      const beforeListeners = getChatEventEmitter().listenerCount(
        `group-chat:${ChatRoomCode.COMMUNE_AGENCY_GROUP}`
      );

      const res = await streamRoom(
        new NextRequest(
          "http://localhost:3000/api/chat/rooms/COMMUNE_AGENCY_GROUP/stream",
          { signal: controller.signal }
        ),
        { params: Promise.resolve({ roomCode: "COMMUNE_AGENCY_GROUP" }) }
      );

      expect(res.status).toBe(200);
      expect(res.headers.get("Content-Type")).toBe(
        "text/event-stream; charset=utf-8"
      );
      expect(res.headers.get("X-Accel-Buffering")).toBe("no");

      const reader = res.body?.getReader();
      expect(reader).toBeDefined();
      const decoder = new TextDecoder();

      const firstChunk = await reader!.read();
      const firstText = decoder.decode(firstChunk.value);
      expect(firstText).toContain('"type":"connected"');

      emitChatEvent(ChatRoomCode.COMMUNE_AGENCY_GROUP, {
        type: "new_message",
        message: { id: "msg-live", content: "Chào mọi người" },
      });

      const secondChunk = await reader!.read();
      const secondText = decoder.decode(secondChunk.value);
      expect(secondText).toContain('"type":"new_message"');
      expect(secondText).toContain("msg-live");

      controller.abort();
      const afterListeners = getChatEventEmitter().listenerCount(
        `group-chat:${ChatRoomCode.COMMUNE_AGENCY_GROUP}`
      );
      expect(afterListeners).toBe(beforeListeners);
    });
  });
});
