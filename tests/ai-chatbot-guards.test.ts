import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { Complexity, HourType, LockWindowMode, Role, TaskStatus } from "@prisma/client";

const mockAuth = vi.fn();
const mockUserFindUnique = vi.fn();
const mockUserFindMany = vi.fn();
const mockTaskFindUnique = vi.fn();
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
      findMany: (...args: unknown[]) => mockUserFindMany(...args),
    },
    task: {
      findUnique: (...args: unknown[]) => mockTaskFindUnique(...args),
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
import { AiClientError, checkAiRateLimit } from "@/lib/ai/client";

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

describe("AI Chatbot Guards — RBAC, Time Guard, Human-in-the-loop & Env Security", () => {
  const staffUser = {
    id: "user-staff-ai",
    email: "staff.ai@easupso.com",
    name: "Cán bộ AI",
    role: Role.STAFF,
    position: "Chuyên viên",
    orgCode: "MTTQ",
  };

  const guestUser = {
    id: "user-guest-ai",
    email: "khach.danguy@easupso.com",
    name: "Khách",
    role: Role.GUEST,
    position: "Khách",
    orgCode: "MTTQ",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.AI_API_KEY = "";
    process.env.AI_CHAT_ENABLED = "true";
    process.env.AI_RATE_LIMIT_PER_MIN = "20";

    mockCatalogFindMany.mockResolvedValue([
      {
        id: "cat-1",
        code: "CV-03",
        title: "Họp giao ban Thường trực",
        defaultComplexity: Complexity.EASY,
        defaultHourType: HourType.MEETING,
        estimatedMinutes: 120,
      },
    ]);
    mockCatalogFindFirst.mockResolvedValue(null);
    mockUserFindMany.mockResolvedValue([]);
    mockTaskFindMany.mockResolvedValue([]);
    mockAiChatLogCreate.mockResolvedValue({ id: "log-1" });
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

  it("hides all mutating tools from GUEST and blocks GUEST on /api/ai/chat write & /api/ai/confirm (403)", async () => {
    const guestTools = getAiToolDeclarations(Role.GUEST);
    expect(guestTools.map((t) => t.name)).toEqual(["query_tasks"]);

    setSessionUser(guestUser);

    const chatRes = await aiChatHandler(
      new NextRequest("http://localhost/api/ai/chat", {
        method: "POST",
        body: JSON.stringify({
          message: "Thêm việc họp triển khai NTM chiều mai 14h-16h",
        }),
      })
    );
    expect(chatRes.status).toBe(403);

    const confirmRes = await aiConfirmHandler(
      new NextRequest("http://localhost/api/ai/confirm", {
        method: "POST",
        body: JSON.stringify({
          action: {
            type: "create_task",
            payload: { title: "Việc thử nghiệm" },
          },
        }),
      })
    );
    expect(confirmRes.status).toBe(403);
    expect(mockTaskCreate).not.toHaveBeenCalled();
  });

  it("returns pendingAction on /api/ai/chat without writing DB, and writes DB + AI_* AuditLog only on /api/ai/confirm", async () => {
    setSessionUser(staffUser);

    const chatRes = await aiChatHandler(
      new NextRequest("http://localhost/api/ai/chat", {
        method: "POST",
        body: JSON.stringify({
          message: "Thêm việc họp triển khai NTM chiều mai 14h-16h mức bình thường",
        }),
      })
    );
    expect(chatRes.status).toBe(200);
    const chatJson = await chatRes.json();
    expect(chatJson.pendingAction).toBeTruthy();
    expect(chatJson.pendingAction.type).toBe("create_task");
    expect(mockTaskCreate).not.toHaveBeenCalled();

    const future = new Date(Date.now() + 86400_000);
    const startAt = new Date(future.getTime() + 3600_000);
    const dueAt = new Date(future.getTime() + 7200_000);
    mockTaskCreate.mockResolvedValue({
      id: "task-ai-1",
      code: "CV-2026-AI01",
      title: "Họp triển khai NTM",
      assigneeId: staffUser.id,
      creatorId: staffUser.id,
      scheduledDate: future,
      dueAt,
      resultLockAt: new Date(dueAt.getTime() + 86400_000),
    });

    const confirmRes = await aiConfirmHandler(
      new NextRequest("http://localhost/api/ai/confirm", {
        method: "POST",
        body: JSON.stringify({
          action: {
            type: "create_task",
            payload: {
              title: "Họp triển khai NTM",
              scheduledDate: future.toISOString(),
              startAt: startAt.toISOString(),
              dueAt: dueAt.toISOString(),
              complexity: "NORMAL",
              hourType: "MEETING",
              estimatedMinutes: 120,
            },
          },
        }),
      })
    );
    expect(confirmRes.status).toBe(201);
    expect(mockTaskCreate).toHaveBeenCalledTimes(1);
    expect(mockAuditCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: "AI_CREATE_TASK",
        }),
      })
    );
  });

  it("enforces Time Guard 403 on /api/ai/confirm for expired update_task and locked submit_task_result", async () => {
    setSessionUser(staffUser);

    // Expired dueAt (>24h since creation)
    mockTaskFindUnique.mockResolvedValueOnce({
      id: "task-expired-ai",
      code: "CV-2026-EXP",
      title: "Việc đã quá hạn gốc",
      assigneeId: staffUser.id,
      creatorId: staffUser.id,
      createdAt: new Date(Date.now() - 48 * 3600_000),
      dueAt: new Date(Date.now() - 24 * 3600_000),
      resultLockAt: new Date(Date.now() + 3600_000),
      isDefinitionLocked: false,
      isResultLocked: false,
      status: TaskStatus.IN_PROGRESS,
      assignee: { orgCode: "MTTQ" },
    });

    const updateRes = await aiConfirmHandler(
      new NextRequest("http://localhost/api/ai/confirm", {
        method: "POST",
        body: JSON.stringify({
          action: {
            type: "update_task",
            payload: { taskId: "task-expired-ai", title: "Cố sửa qua AI" },
          },
        }),
      })
    );
    expect(updateRes.status).toBe(403);

    // Expired resultLockAt
    mockTaskFindUnique.mockResolvedValueOnce({
      id: "task-locked-result-ai",
      code: "CV-2026-LOCK",
      title: "Việc đã khóa kết quả T+1",
      assigneeId: staffUser.id,
      creatorId: staffUser.id,
      dueAt: new Date(Date.now() - 72 * 3600_000),
      resultLockAt: new Date(Date.now() - 3600_000),
      estimatedMinutes: 60,
      isDefinitionLocked: true,
      isResultLocked: false,
      status: TaskStatus.IN_PROGRESS,
    });

    const resultRes = await aiConfirmHandler(
      new NextRequest("http://localhost/api/ai/confirm", {
        method: "POST",
        body: JSON.stringify({
          action: {
            type: "submit_task_result",
            payload: {
              taskId: "task-locked-result-ai",
              resultSummary: "Nộp trễ qua AI",
            },
          },
        }),
      })
    );
    expect(resultRes.status).toBe(403);
  });

  it("enforces per-user rate limit and ensures no NEXT_PUBLIC_AI_ variables exist", () => {
    process.env.AI_RATE_LIMIT_PER_MIN = "2";
    const rateUser = `rate-test-${Date.now()}`;
    expect(() => checkAiRateLimit(rateUser)).not.toThrow();
    expect(() => checkAiRateLimit(rateUser)).not.toThrow();
    expect(() => checkAiRateLimit(rateUser)).toThrow(AiClientError);

    const envExample = fs.readFileSync(
      path.join(process.cwd(), ".env.example"),
      "utf8"
    );
    expect(envExample).not.toContain("NEXT_PUBLIC_AI_");
    expect(envExample).toContain("AI_PROVIDER=");
    expect(envExample).toContain("AI_API_KEY=");
  });
});
