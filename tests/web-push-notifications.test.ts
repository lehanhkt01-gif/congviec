import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { Role } from "@prisma/client";

const {
  mockAuth,
  mockUserFindUnique,
  mockPushSubFindMany,
  mockPushSubUpsert,
  mockPushSubDeleteMany,
  mockSetVapidDetails,
  mockSendNotification,
} = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockUserFindUnique: vi.fn(),
  mockPushSubFindMany: vi.fn(),
  mockPushSubUpsert: vi.fn(),
  mockPushSubDeleteMany: vi.fn(),
  mockSetVapidDetails: vi.fn(),
  mockSendNotification: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  auth: (...args: unknown[]) => mockAuth(...args),
  prisma: {
    user: {
      findUnique: (...args: unknown[]) => mockUserFindUnique(...args),
    },
    pushSubscription: {
      findMany: (...args: unknown[]) => mockPushSubFindMany(...args),
      upsert: (...args: unknown[]) => mockPushSubUpsert(...args),
      deleteMany: (...args: unknown[]) => mockPushSubDeleteMany(...args),
    },
  },
}));

vi.mock("web-push", () => ({
  setVapidDetails: (...args: unknown[]) => mockSetVapidDetails(...args),
  sendNotification: (...args: unknown[]) => mockSendNotification(...args),
  default: {
    setVapidDetails: (...args: unknown[]) => mockSetVapidDetails(...args),
    sendNotification: (...args: unknown[]) => mockSendNotification(...args),
  },
}));

import {
  getPushConfig,
  isWebPushConfigured,
  sendPushToUsers,
} from "@/lib/push/web-push";
import { GET as GET_CONFIG } from "@/app/api/push/config/route";
import {
  DELETE as DELETE_SUBSCRIBE,
  POST as POST_SUBSCRIBE,
} from "@/app/api/push/subscribe/route";
import { POST as POST_TEST } from "@/app/api/push/test/route";

const TEST_PUBLIC_KEY = "BTestPublicKeyForWebPushUnitTest1234567890";
const TEST_PRIVATE_KEY = "SuperSecretPrivateKeyNEVERLeakThisValue999";

const ORIGINAL_ENV = {
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
  VAPID_PRIVATE_KEY: process.env.VAPID_PRIVATE_KEY,
  VAPID_SUBJECT: process.env.VAPID_SUBJECT,
};

function makeDbUser(overrides?: Partial<{ id: string; role: Role; email: string; name: string }>) {
  return {
    id: overrides?.id ?? "user-staff-1",
    email: overrides?.email ?? "canbo@easupso.com",
    name: overrides?.name ?? "Cán bộ kiểm thử",
    role: overrides?.role ?? Role.STAFF,
    position: "Chuyên viên",
    orgCode: "BAN_CTMT",
    villageCode: null,
    villageName: null,
    avatarUrl: null,
    vtvlCode: "CV-01",
    weeklyHoursQuota: 40,
    isActive: true,
    mustChangePassword: false,
    permissions: null,
    deletedAt: null,
  };
}

function setVapidEnv(configured: boolean) {
  if (configured) {
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = TEST_PUBLIC_KEY;
    process.env.VAPID_PRIVATE_KEY = TEST_PRIVATE_KEY;
    process.env.VAPID_SUBJECT = "mailto:lehanhkt01@gmail.com";
  } else {
    delete process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    delete process.env.VAPID_PRIVATE_KEY;
    delete process.env.VAPID_SUBJECT;
  }
}

describe("Web Push Notifications (VAPID, RBAC, Zero-Leak & Cleanup)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setVapidEnv(false);

    const staff = makeDbUser();
    mockAuth.mockResolvedValue({ user: { id: staff.id } });
    mockUserFindUnique.mockResolvedValue(staff);
    mockPushSubFindMany.mockResolvedValue([]);
    mockPushSubUpsert.mockResolvedValue({ id: "sub-1" });
    mockPushSubDeleteMany.mockResolvedValue({ count: 1 });
    mockSendNotification.mockResolvedValue({ statusCode: 201 });
  });

  afterAll(() => {
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY =
      ORIGINAL_ENV.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    process.env.VAPID_PRIVATE_KEY = ORIGINAL_ENV.VAPID_PRIVATE_KEY;
    process.env.VAPID_SUBJECT = ORIGINAL_ENV.VAPID_SUBJECT;
  });

  it("handles missing VAPID keys gracefully without throwing and returns 503 on POST /api/push/test", async () => {
    setVapidEnv(false);

    expect(isWebPushConfigured()).toBe(false);
    expect(getPushConfig()).toEqual({
      enabled: false,
      configured: false,
      publicKey: null,
    });

    const result = await sendPushToUsers(["user-staff-1"], {
      title: "Kiểm thử",
      body: "Nội dung thông báo",
      url: "/dashboard",
    });
    expect(result).toEqual({
      sent: 0,
      failed: 0,
      removed: 0,
      skipped: "VAPID_NOT_CONFIGURED",
    });
    expect(mockSendNotification).not.toHaveBeenCalled();

    const testRes = await POST_TEST();
    expect(testRes.status).toBe(503);
    const body = await testRes.json();
    expect(body.ok).toBe(false);
  });

  it("enforces Zero-Leak: VAPID_PRIVATE_KEY never appears in getPushConfig() or GET /api/push/config", async () => {
    setVapidEnv(true);

    expect(isWebPushConfigured()).toBe(true);
    const cfg = getPushConfig();
    expect(cfg).toEqual({
      enabled: true,
      configured: true,
      publicKey: TEST_PUBLIC_KEY,
    });
    expect(JSON.stringify(cfg)).not.toContain(TEST_PRIVATE_KEY);
    expect(JSON.stringify(cfg)).not.toContain("privateKey");

    const res = await GET_CONFIG();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({
      enabled: true,
      configured: true,
      publicKey: TEST_PUBLIC_KEY,
    });
    expect(JSON.stringify(json)).not.toContain(TEST_PRIVATE_KEY);
    expect(JSON.stringify(json)).not.toContain("privateKey");
  });

  it("blocks GUEST with 403 on POST /api/push/subscribe, DELETE /api/push/subscribe, and POST /api/push/test", async () => {
    setVapidEnv(true);
    const guest = makeDbUser({
      id: "user-guest-1",
      role: Role.GUEST,
      email: "khach.danguy@easupso.com",
      name: "Khách Đảng ủy",
    });
    mockAuth.mockResolvedValue({ user: { id: guest.id } });
    mockUserFindUnique.mockResolvedValue(guest);

    const postReq = new NextRequest("http://localhost:3000/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        endpoint: "https://fcm.googleapis.com/fcm/send/guest-endpoint",
        keys: { p256dh: "p256dh-val", auth: "auth-val" },
      }),
    });
    const postRes = await POST_SUBSCRIBE(postReq);
    expect(postRes.status).toBe(403);
    expect(mockPushSubUpsert).not.toHaveBeenCalled();

    const deleteReq = new NextRequest("http://localhost:3000/api/push/subscribe", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        endpoint: "https://fcm.googleapis.com/fcm/send/guest-endpoint",
      }),
    });
    const deleteRes = await DELETE_SUBSCRIBE(deleteReq);
    expect(deleteRes.status).toBe(403);
    expect(mockPushSubDeleteMany).not.toHaveBeenCalled();

    const testRes = await POST_TEST();
    expect(testRes.status).toBe(403);
    expect(mockSendNotification).not.toHaveBeenCalled();
  });

  it("upserts valid https endpoint, rejects non-https endpoint with 400, and scopes DELETE to current userId (IDOR protection)", async () => {
    const validEndpoint = "https://fcm.googleapis.com/fcm/send/valid-endpoint-123";
    const upsertReq = new NextRequest("http://localhost:3000/api/push/subscribe", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "user-agent": "Vitest-UA/1.0",
      },
      body: JSON.stringify({
        endpoint: validEndpoint,
        keys: { p256dh: "test-p256dh", auth: "test-auth" },
      }),
    });
    const upsertRes = await POST_SUBSCRIBE(upsertReq);
    expect(upsertRes.status).toBe(200);
    expect(await upsertRes.json()).toEqual({ ok: true, id: "sub-1" });
    expect(mockPushSubUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { endpoint: validEndpoint },
        create: expect.objectContaining({
          userId: "user-staff-1",
          endpoint: validEndpoint,
          p256dh: "test-p256dh",
          auth: "test-auth",
          isActive: true,
        }),
        update: expect.objectContaining({
          userId: "user-staff-1",
          p256dh: "test-p256dh",
          auth: "test-auth",
          isActive: true,
        }),
      })
    );

    const invalidReq = new NextRequest("http://localhost:3000/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        endpoint: "http://insecure.example.com/push",
        keys: { p256dh: "test-p256dh", auth: "test-auth" },
      }),
    });
    const invalidRes = await POST_SUBSCRIBE(invalidReq);
    expect(invalidRes.status).toBe(400);

    const deleteReq = new NextRequest("http://localhost:3000/api/push/subscribe", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint: validEndpoint }),
    });
    const deleteRes = await DELETE_SUBSCRIBE(deleteReq);
    expect(deleteRes.status).toBe(200);
    expect(await deleteRes.json()).toEqual({ ok: true, removed: 1 });
    expect(mockPushSubDeleteMany).toHaveBeenCalledWith({
      where: {
        endpoint: validEndpoint,
        userId: "user-staff-1",
      },
    });
  });

  it("auto-cleans expired subscriptions returning HTTP 410 and 404", async () => {
    setVapidEnv(true);

    const sub410 = {
      id: "sub-410",
      endpoint: "https://fcm.googleapis.com/fcm/send/expired-410",
      p256dh: "p256dh-410",
      auth: "auth-410",
    };
    const sub404 = {
      id: "sub-404",
      endpoint: "https://fcm.googleapis.com/fcm/send/expired-404",
      p256dh: "p256dh-404",
      auth: "auth-404",
    };
    const subOk = {
      id: "sub-ok",
      endpoint: "https://fcm.googleapis.com/fcm/send/active-ok",
      p256dh: "p256dh-ok",
      auth: "auth-ok",
    };

    mockPushSubFindMany.mockResolvedValue([sub410, sub404, subOk]);
    mockSendNotification
      .mockRejectedValueOnce({ statusCode: 410, message: "Gone" })
      .mockRejectedValueOnce({ statusCode: 404, message: "Not Found" })
      .mockResolvedValueOnce({ statusCode: 201 });
    mockPushSubDeleteMany.mockResolvedValue({ count: 1 });

    const result = await sendPushToUsers(["user-staff-1"], {
      title: "Thông báo nhiệm vụ mới",
      body: "Bạn được giao 01 nhiệm vụ mới.",
      url: "/tasks",
      tag: "new-task-1",
    });

    expect(result).toEqual({ sent: 1, failed: 2, removed: 2 });
    expect(mockSetVapidDetails).toHaveBeenCalledWith(
      "mailto:lehanhkt01@gmail.com",
      TEST_PUBLIC_KEY,
      TEST_PRIVATE_KEY
    );
    expect(mockPushSubDeleteMany).toHaveBeenCalledTimes(2);
    expect(mockPushSubDeleteMany).toHaveBeenCalledWith({
      where: { endpoint: sub410.endpoint },
    });
    expect(mockPushSubDeleteMany).toHaveBeenCalledWith({
      where: { endpoint: sub404.endpoint },
    });
  });
});
