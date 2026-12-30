import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  Complexity,
  HourType,
  LockWindowMode,
  Role,
  TaskStatus,
} from "@prisma/client";

const mockAuth = vi.fn();
const mockUserFindUnique = vi.fn();
const mockUserFindFirst = vi.fn();
const mockUserFindMany = vi.fn();
const mockTaskFindUnique = vi.fn();
const mockTaskFindFirst = vi.fn();
const mockTaskFindMany = vi.fn();
const mockTaskCreate = vi.fn();
const mockTaskUpdate = vi.fn();
const mockCatalogFindMany = vi.fn();
const mockCatalogFindFirst = vi.fn();
const mockSystemSettingFindUnique = vi.fn();
const mockAuditCreate = vi.fn();
const mockAiChatLogCreate = vi.fn();
const mockTransaction = vi.fn();

vi.mock("@/lib/auth", () => ({
  auth: () => mockAuth(),
  prisma: {
    user: {
      findUnique: (...args: unknown[]) => mockUserFindUnique(...args),
      findFirst: (...args: unknown[]) => mockUserFindFirst(...args),
      findMany: (...args: unknown[]) => mockUserFindMany(...args),
    },
    task: {
      findUnique: (...args: unknown[]) => mockTaskFindUnique(...args),
      findFirst: (...args: unknown[]) => mockTaskFindFirst(...args),
      findMany: (...args: unknown[]) => mockTaskFindMany(...args),
    },
    taskCatalog: {
      findMany: (...args: unknown[]) => mockCatalogFindMany(...args),
      findFirst: (...args: unknown[]) => mockCatalogFindFirst(...args),
    },
    systemSetting: {
      findUnique: (...args: unknown[]) => mockSystemSettingFindUnique(...args),
    },
    aiChatLog: {
      create: (...args: unknown[]) => mockAiChatLogCreate(...args),
    },
    $transaction: (cb: (tx: unknown) => Promise<unknown>) => mockTransaction(cb),
  },
}));

import { POST as aiChatHandler } from "@/app/api/ai/chat/route";
import { POST as aiConfirmHandler } from "@/app/api/ai/confirm/route";
import { getAiToolDeclarations } from "@/lib/ai/tools";
import {
  AiClientError,
  checkAiRateLimit,
  resetAiRateLimitForTest,
} from "@/lib/ai/client";

function makeJsonReq(url: string, body: unknown): NextRequest {
  return new NextRequest(url, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

function collectFilesRecursive(dirPath: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFilesRecursive(fullPath));
    } else if (entry.isFile()) {
      results.push(fullPath);
    }
  }
  return results;
}

function setSessionUser(user: {
  id: string;
  email: string;
  name: string;
  role: Role;
  position: string;
  orgCode?: string;
}) {
  mockAuth.mockResolvedValue({ user: { id: user.id } });
  mockUserFindUnique.mockImplementation(
    async ({ where }: { where: { id?: string } }) => {
      if (where.id === user.id) {
        return {
          ...user,
          orgCode: user.orgCode ?? "MTTQ",
          isActive: true,
          deletedAt: null,
          permissions: null,
        };
      }
      return {
        id: where.id,
        orgCode: "MTTQ",
        isActive: true,
        deletedAt: null,
      };
    }
  );
}

describe("AI Chatbot RBAC, Time Guard, Human-in-the-loop & Security Verification", () => {
  const staffUser = {
    id: "user-staff-rbac-1",
    email: "canbo.mttq@easupso.com",
    name: "Cán bộ MTTQ",
    role: Role.STAFF,
    position: "Chuyên viên",
    orgCode: "MTTQ",
  };

  const guestUser = {
    id: "user-guest-rbac-1",
    email: "khach.danguy@easupso.com",
    name: "Khách Đảng ủy",
    role: Role.GUEST,
    position: "Khách",
    orgCode: "MTTQ",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    resetAiRateLimitForTest();
    process.env.AI_API_KEY = "";
    process.env.AI_CHAT_ENABLED = "true";
    process.env.AI_RATE_LIMIT_PER_MIN = "20";

    mockCatalogFindMany.mockResolvedValue([
      {
        id: "cat-cv01",
        code: "CV-01",
        title: "Tham mưu văn bản chỉ đạo",
        defaultComplexity: Complexity.NORMAL,
        defaultHourType: HourType.PRODUCT,
        estimatedMinutes: 120,
        standardHours: 2,
      },
    ]);
    mockCatalogFindFirst.mockResolvedValue(null);
    mockUserFindFirst.mockResolvedValue(null);
    mockUserFindMany.mockResolvedValue([]);
    mockTaskFindMany.mockResolvedValue([]);
    mockAiChatLogCreate.mockResolvedValue({ id: "ai-log-1" });
    mockSystemSettingFindUnique.mockResolvedValue({
      key: "LOCK_WINDOW_MODE",
      value: LockWindowMode.CALENDAR_DAY,
    });
    mockTransaction.mockImplementation(async (cb) =>
      cb({
        task: {
          create: mockTaskCreate,
          update: mockTaskUpdate,
        },
        auditLog: { create: mockAuditCreate },
        aiChatLog: { create: mockAiChatLogCreate },
      })
    );
  });

  it("blocks GUEST with 403 on POST /api/ai/confirm and mutating tools in POST /api/ai/chat, allowing only query_tasks", async () => {
    const guestTools = getAiToolDeclarations(Role.GUEST);
    expect(guestTools.map((t) => t.name)).toEqual(["query_tasks"]);

    setSessionUser(guestUser);

    // 1. GUEST allowed to query_tasks on /api/ai/chat
    const queryRes = await aiChatHandler(
      makeJsonReq("http://localhost/api/ai/chat", {
        message: "Việc quá hạn?",
      })
    );
    expect(queryRes.status).toBe(200);
    const queryBody = await queryRes.json();
    expect(queryBody.toolUsed).toBe("query_tasks");
    expect(queryBody.pendingAction).toBeNull();

    // 2. GUEST blocked (403) on all 3 mutating tools via /api/ai/chat
    const writePrompts = [
      "Thêm việc họp giao ban ngày mai",
      "Sửa việc CV-2026-1001-001 tiêu đề: Đổi tên",
      "Nộp kết quả việc CV-2026-1001-001",
    ];
    for (const prompt of writePrompts) {
      const res = await aiChatHandler(
        makeJsonReq("http://localhost/api/ai/chat", { message: prompt })
      );
      expect(res.status).toBe(403);
    }

    // 3. GUEST blocked (403) on /api/ai/confirm for all action types
    for (const type of [
      "create_task",
      "update_task",
      "submit_task_result",
    ] as const) {
      const confirmRes = await aiConfirmHandler(
        makeJsonReq("http://localhost/api/ai/confirm", {
          action: {
            type,
            payload: { taskId: "task-1", title: "Test", resultSummary: "Done" },
          },
        })
      );
      expect(confirmRes.status).toBe(403);
    }

    expect(mockTaskCreate).not.toHaveBeenCalled();
    expect(mockTaskUpdate).not.toHaveBeenCalled();
  });

  it("create_task via POST /api/ai/chat returns pendingAction without DB write, and POST /api/ai/confirm persists Task + AI_CREATE_TASK AuditLog", async () => {
    setSessionUser(staffUser);

    const chatRes = await aiChatHandler(
      makeJsonReq("http://localhost/api/ai/chat", {
        message: "Thêm việc chuẩn bị hội nghị ngày mai 90 phút",
      })
    );
    expect(chatRes.status).toBe(200);
    const chatJson = await chatRes.json();
    expect(chatJson.toolUsed).toBe("create_task");
    expect(chatJson.pendingAction).toBeTruthy();
    expect(chatJson.pendingAction.type).toBe("create_task");
    expect(mockTaskCreate).not.toHaveBeenCalled();
    expect(mockAuditCreate).not.toHaveBeenCalled();

    const futureDate = new Date(Date.now() + 86400_000);
    const startAt = new Date(futureDate.getTime() + 3600_000);
    const dueAt = new Date(futureDate.getTime() + 7200_000);
    mockTaskCreate.mockResolvedValue({
      id: "task-created-ai",
      code: "CV-2026-2001-001",
      title: "Chuẩn bị hội nghị",
      assigneeId: staffUser.id,
      creatorId: staffUser.id,
      scheduledDate: futureDate,
      dueAt,
      resultLockAt: new Date(dueAt.getTime() + 86400_000),
    });

    const confirmRes = await aiConfirmHandler(
      makeJsonReq("http://localhost/api/ai/confirm", {
        action: {
          type: "create_task",
          payload: chatJson.pendingAction.payload ?? {
            title: "Chuẩn bị hội nghị",
            scheduledDate: futureDate.toISOString(),
            startAt: startAt.toISOString(),
            dueAt: dueAt.toISOString(),
          },
        },
      })
    );
    expect(confirmRes.status).toBe(201);
    expect(mockTaskCreate).toHaveBeenCalledTimes(1);
    expect(mockAuditCreate).toHaveBeenCalledTimes(1);
    const auditArg = mockAuditCreate.mock.calls[0][0] as {
      data: { action: string };
    };
    expect(auditArg.data.action).toMatch(/^AI_/);
    expect(auditArg.data.action).toBe("AI_CREATE_TASK");
  });

  it("blocks update_task with 403 Forbidden on both POST /api/ai/chat and POST /api/ai/confirm when now() > dueAt", async () => {
    setSessionUser(staffUser);

    const expiredTask = {
      id: "task-expired-due",
      code: "CV-2026-3001-001",
      title: "Nhiệm vụ quá hạn gốc",
      description: "Mô tả gốc",
      assigneeId: staffUser.id,
      creatorId: staffUser.id,
      createdAt: new Date(Date.now() - 2 * 3600_000), // within 24h so RBAC passes, Time Guard triggers
      scheduledDate: new Date(Date.now() - 3600_000),
      startAt: new Date(Date.now() - 3600_000),
      dueAt: new Date(Date.now() - 60_000), // now() > dueAt
      resultLockAt: new Date(Date.now() + 86400_000),
      complexity: Complexity.NORMAL,
      hourType: HourType.PRODUCT,
      estimatedMinutes: 120,
      isDefinitionLocked: false,
      isResultLocked: false,
      status: TaskStatus.IN_PROGRESS,
      assignee: { id: staffUser.id, name: staffUser.name, orgCode: "MTTQ" },
    };

    mockTaskFindFirst.mockResolvedValue(expiredTask);
    const chatRes = await aiChatHandler(
      makeJsonReq("http://localhost/api/ai/chat", {
        message: "Sửa việc CV-2026-3001-001 tiêu đề: Cố sửa sau hạn",
      })
    );
    expect(chatRes.status).toBe(403);

    mockTaskFindUnique.mockResolvedValue(expiredTask);
    const confirmRes = await aiConfirmHandler(
      makeJsonReq("http://localhost/api/ai/confirm", {
        action: {
          type: "update_task",
          payload: {
            taskId: expiredTask.id,
            title: "Cố sửa sau hạn",
          },
        },
      })
    );
    expect(confirmRes.status).toBe(403);
    expect(mockTaskUpdate).not.toHaveBeenCalled();
  });

  it("blocks submit_task_result with 403 Forbidden on both POST /api/ai/chat and POST /api/ai/confirm when now() > resultLockAt", async () => {
    setSessionUser(staffUser);

    const lockedResultTask = {
      id: "task-locked-result",
      code: "CV-2026-4001-001",
      title: "Nhiệm vụ quá hạn chốt kết quả T+1",
      assigneeId: staffUser.id,
      creatorId: staffUser.id,
      dueAt: new Date(Date.now() - 48 * 3600_000),
      resultLockAt: new Date(Date.now() - 60_000), // now() > resultLockAt
      estimatedMinutes: 60,
      isDefinitionLocked: true,
      isResultLocked: false,
      status: TaskStatus.IN_PROGRESS,
      assignee: { id: staffUser.id, name: staffUser.name, orgCode: "MTTQ" },
    };

    mockTaskFindFirst.mockResolvedValue(lockedResultTask);
    const chatRes = await aiChatHandler(
      makeJsonReq("http://localhost/api/ai/chat", {
        message: "Nộp kết quả việc CV-2026-4001-001: Đã xong muộn",
      })
    );
    expect(chatRes.status).toBe(403);

    mockTaskFindUnique.mockResolvedValue(lockedResultTask);
    const confirmRes = await aiConfirmHandler(
      makeJsonReq("http://localhost/api/ai/confirm", {
        action: {
          type: "submit_task_result",
          payload: {
            taskId: lockedResultTask.id,
            resultSummary: "Đã xong muộn",
          },
        },
      })
    );
    expect(confirmRes.status).toBe(403);
    expect(mockTaskUpdate).not.toHaveBeenCalled();
  });

  it("returns 429 when exceeding AI_RATE_LIMIT_PER_MIN in checkAiRateLimit and POST /api/ai/chat", async () => {
    process.env.AI_RATE_LIMIT_PER_MIN = "2";
    const unitUser = "rate-limit-unit-user";

    expect(() => checkAiRateLimit(unitUser)).not.toThrow();
    expect(() => checkAiRateLimit(unitUser)).not.toThrow();
    try {
      checkAiRateLimit(unitUser);
      expect.fail("Expected checkAiRateLimit to throw AiClientError(429)");
    } catch (err) {
      expect(err).toBeInstanceOf(AiClientError);
      expect((err as AiClientError).statusCode).toBe(429);
    }

    setSessionUser(staffUser);
    const res1 = await aiChatHandler(
      makeJsonReq("http://localhost/api/ai/chat", { message: "Việc quá hạn?" })
    );
    const res2 = await aiChatHandler(
      makeJsonReq("http://localhost/api/ai/chat", { message: "Việc quá hạn?" })
    );
    const res3 = await aiChatHandler(
      makeJsonReq("http://localhost/api/ai/chat", { message: "Việc quá hạn?" })
    );

    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);
    expect(res3.status).toBe(429);
  });

  it("static security check: no NEXT_PUBLIC_AI_ exists anywhere in src/ or .env.example", () => {
    const rootDir = process.cwd();
    const srcFiles = collectFilesRecursive(path.join(rootDir, "src"));
    expect(srcFiles.length).toBeGreaterThan(0);

    for (const filePath of srcFiles) {
      const content = fs.readFileSync(filePath, "utf8");
      expect(content).not.toContain("NEXT_PUBLIC_AI_");
    }

    const envExamplePath = path.join(rootDir, ".env.example");
    const envExample = fs.readFileSync(envExamplePath, "utf8");
    expect(envExample).not.toContain("NEXT_PUBLIC_AI_");
  });
});
