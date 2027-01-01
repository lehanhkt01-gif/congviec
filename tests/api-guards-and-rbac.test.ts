import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { Complexity, HourType, LockWindowMode, Role, TaskStatus } from "@prisma/client";

const mockAuth = vi.fn();
const mockUserFindUnique = vi.fn();
const mockUserFindMany = vi.fn();
const mockTaskFindUnique = vi.fn();
const mockTaskFindMany = vi.fn();
const mockSystemSettingFindUnique = vi.fn();
const mockTaskCreate = vi.fn();
const mockTaskUpdate = vi.fn();
const mockTaskDelete = vi.fn();
const mockEvidenceCreateMany = vi.fn();
const mockAuditCreate = vi.fn();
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
    systemSetting: {
      findUnique: (...args: unknown[]) => mockSystemSettingFindUnique(...args),
    },
    $transaction: (cb: (tx: unknown) => Promise<unknown>) => mockTransaction(cb),
  },
}));

import { POST as createTaskHandler } from "@/app/api/tasks/route";
import {
  GET as getTaskByIdHandler,
  PATCH as patchTaskByIdHandler,
  DELETE as deleteTaskByIdHandler,
} from "@/app/api/tasks/[id]/route";
import { POST as submitResultHandler } from "@/app/api/tasks/[id]/result/route";
import { POST as reviewTaskHandler } from "@/app/api/tasks/[id]/review/route";
import { GET as exportDocxHandler } from "@/app/api/reports/docx/route";
import { GET as exportXlsxHandler } from "@/app/api/reports/xlsx/route";
import { buildTaskWhereScope, canViewTask, type DeputyPermissions } from "@/lib/rbac";

function setSessionUser(user: {
  id: string;
  email: string;
  name: string;
  role: Role;
  position: string;
  permissions?: DeputyPermissions | null;
}) {
  mockAuth.mockResolvedValue({ user: { id: user.id } });
  mockUserFindUnique.mockImplementation(async ({ where }: { where: { id: string } }) => {
    if (where.id === user.id) {
      return { ...user, isActive: true };
    }
    return { id: where.id, isActive: true };
  });
}

function makeCtx(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe("API Route Guards — Time Locks, Zero-Trust RBAC & Anti-IDOR", () => {
  const staffA = {
    id: "user-staff-a",
    email: "staffa@easup.gov.vn",
    name: "Cán bộ A",
    role: Role.STAFF,
    position: "Chuyên viên",
  };
  const guestUser = {
    id: "user-guest",
    email: "guest@easup.gov.vn",
    name: "Khách",
    role: Role.GUEST,
    position: "Khách",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockSystemSettingFindUnique.mockResolvedValue({
      key: "LOCK_WINDOW_MODE",
      value: LockWindowMode.CALENDAR_DAY,
    });
    mockTransaction.mockImplementation(async (cb) =>
      cb({
        task: {
          create: mockTaskCreate,
          update: mockTaskUpdate,
          delete: mockTaskDelete,
        },
        taskEvidence: { createMany: mockEvidenceCreateMany },
        auditLog: { create: mockAuditCreate },
      })
    );
  });

  it("(a) POST /api/tasks allows future scheduledDate (201) and rejects past date (400)", async () => {
    setSessionUser(staffA);
    const future = new Date(Date.now() + 2 * 86400_000);
    const startAt = new Date(future.getTime() + 3600_000);
    const dueAt = new Date(future.getTime() + 7200_000);

    mockTaskCreate.mockResolvedValue({
      id: "task-new-1",
      code: "CV-2026-1234",
      title: "Nhiệm vụ tương lai",
      assigneeId: staffA.id,
      creatorId: staffA.id,
      scheduledDate: future,
      dueAt,
      resultLockAt: new Date(dueAt.getTime() + 86400_000),
    });

    const okReq = new NextRequest("http://localhost/api/tasks", {
      method: "POST",
      body: JSON.stringify({
        title: "Nhiệm vụ tương lai",
        scheduledDate: future.toISOString(),
        startAt: startAt.toISOString(),
        dueAt: dueAt.toISOString(),
      }),
    });
    const okRes = await createTaskHandler(okReq);
    expect(okRes.status).toBe(201);

    const pastDate = new Date(Date.now() - 3 * 86400_000);
    const pastReq = new NextRequest("http://localhost/api/tasks", {
      method: "POST",
      body: JSON.stringify({
        title: "Nhiệm vụ quá khứ",
        scheduledDate: pastDate.toISOString(),
      }),
    });
    const pastRes = await createTaskHandler(pastReq);
    expect(pastRes.status).toBe(400);
  });

  it("(b) PATCH & DELETE /api/tasks/[id] return 403 Forbidden when now > dueAt", async () => {
    setSessionUser(staffA);
    const pastDueAt = new Date(Date.now() - 60_000); // 1 min ago
    mockTaskFindUnique.mockResolvedValue({
      id: "task-expired-def",
      code: "CV-2026-9999",
      title: "Việc đã hết hạn gốc",
      description: "Mô tả",
      assigneeId: staffA.id,
      creatorId: staffA.id,
      scheduledDate: new Date(Date.now() - 86400_000),
      startAt: new Date(Date.now() - 7200_000),
      dueAt: pastDueAt,
      resultLockAt: new Date(Date.now() + 86400_000),
      isDefinitionLocked: false,
      isResultLocked: false,
      complexity: Complexity.NORMAL,
      hourType: HourType.PRODUCT,
      estimatedMinutes: 120,
      status: TaskStatus.IN_PROGRESS,
    });

    const patchRes = await patchTaskByIdHandler(
      new NextRequest("http://localhost/api/tasks/task-expired-def", {
        method: "PATCH",
        body: JSON.stringify({ title: "Cố sửa tiêu đề" }),
      }),
      makeCtx("task-expired-def")
    );
    expect(patchRes.status).toBe(403);

    const deleteRes = await deleteTaskByIdHandler(
      new NextRequest("http://localhost/api/tasks/task-expired-def", {
        method: "DELETE",
      }),
      makeCtx("task-expired-def")
    );
    expect(deleteRes.status).toBe(403);
  });

  it("(c) POST /api/tasks/[id]/result succeeds within T+1 and returns 403 Forbidden after resultLockAt", async () => {
    setSessionUser(staffA);
    const openTask = {
      id: "task-result-open",
      code: "CV-2026-2001",
      assigneeId: staffA.id,
      creatorId: staffA.id,
      dueAt: new Date(Date.now() - 3600_000),
      resultLockAt: new Date(Date.now() + 3600_000), // still within T+1
      isResultLocked: false,
      estimatedMinutes: 60,
      status: TaskStatus.IN_PROGRESS,
    };
    mockTaskFindUnique.mockResolvedValueOnce(openTask);
    mockTaskUpdate.mockResolvedValueOnce({
      ...openTask,
      status: TaskStatus.PENDING_REVIEW,
      resultSummary: "Đã hoàn thành báo cáo",
      evidences: [],
    });

    const okRes = await submitResultHandler(
      new NextRequest("http://localhost/api/tasks/task-result-open/result", {
        method: "POST",
        body: JSON.stringify({ resultSummary: "Đã hoàn thành báo cáo" }),
      }),
      makeCtx("task-result-open")
    );
    expect(okRes.status).toBe(200);

    // Now past resultLockAt
    mockTaskFindUnique.mockResolvedValueOnce({
      ...openTask,
      resultLockAt: new Date(Date.now() - 1000),
    });

    const lockedRes = await submitResultHandler(
      new NextRequest("http://localhost/api/tasks/task-result-open/result", {
        method: "POST",
        body: JSON.stringify({ resultSummary: "Nộp trễ sau T+1" }),
      }),
      makeCtx("task-result-open")
    );
    expect(lockedRes.status).toBe(403);
  });

  it("(e) GUEST is blocked 403 on all mutating endpoints and report exports", async () => {
    setSessionUser(guestUser);
    mockTaskFindUnique.mockResolvedValue({
      id: "task-1",
      assigneeId: staffA.id,
      creatorId: staffA.id,
      dueAt: new Date(Date.now() + 86400_000),
      resultLockAt: new Date(Date.now() + 2 * 86400_000),
      isDefinitionLocked: false,
      isResultLocked: false,
    });

    const postRes = await createTaskHandler(
      new NextRequest("http://localhost/api/tasks", {
        method: "POST",
        body: JSON.stringify({ title: "Guest try" }),
      })
    );
    expect(postRes.status).toBe(403);

    const patchRes = await patchTaskByIdHandler(
      new NextRequest("http://localhost/api/tasks/task-1", {
        method: "PATCH",
        body: JSON.stringify({ title: "Guest patch" }),
      }),
      makeCtx("task-1")
    );
    expect(patchRes.status).toBe(403);

    const delRes = await deleteTaskByIdHandler(
      new NextRequest("http://localhost/api/tasks/task-1", {
        method: "DELETE",
      }),
      makeCtx("task-1")
    );
    expect(delRes.status).toBe(403);

    const resultRes = await submitResultHandler(
      new NextRequest("http://localhost/api/tasks/task-1/result", {
        method: "POST",
        body: JSON.stringify({ resultSummary: "Guest submit" }),
      }),
      makeCtx("task-1")
    );
    expect(resultRes.status).toBe(403);

    const reviewRes = await reviewTaskHandler(
      new NextRequest("http://localhost/api/tasks/task-1/review", {
        method: "POST",
        body: JSON.stringify({ decision: "APPROVE" }),
      }),
      makeCtx("task-1")
    );
    expect(reviewRes.status).toBe(403);

    const docxRes = await exportDocxHandler(
      new NextRequest("http://localhost/api/reports/docx")
    );
    expect(docxRes.status).toBe(403);

    const xlsxRes = await exportXlsxHandler(
      new NextRequest("http://localhost/api/reports/xlsx")
    );
    expect(xlsxRes.status).toBe(403);
  });

  it("(e) Anti-IDOR: STAFF cannot view/edit other user's task or self-approve HARD task (403)", async () => {
    setSessionUser(staffA);
    mockTaskFindUnique.mockResolvedValue({
      id: "task-other",
      code: "CV-2026-3001",
      assigneeId: "user-staff-b",
      creatorId: "user-exec",
      approverId: null,
      dueAt: new Date(Date.now() + 86400_000),
      resultLockAt: new Date(Date.now() + 2 * 86400_000),
      isDefinitionLocked: false,
      complexity: Complexity.HARD,
      status: TaskStatus.PENDING_REVIEW,
    });

    const viewRes = await getTaskByIdHandler(
      new NextRequest("http://localhost/api/tasks/task-other"),
      makeCtx("task-other")
    );
    expect(viewRes.status).toBe(403);

    const patchRes = await patchTaskByIdHandler(
      new NextRequest("http://localhost/api/tasks/task-other", {
        method: "PATCH",
        body: JSON.stringify({ title: "IDOR edit" }),
      }),
      makeCtx("task-other")
    );
    expect(patchRes.status).toBe(403);

    // Self-approve HARD task by STAFF must be 403
    mockTaskFindUnique.mockResolvedValueOnce({
      id: "task-staff-hard",
      code: "CV-2026-3002",
      assigneeId: staffA.id,
      creatorId: staffA.id,
      approverId: null,
      complexity: Complexity.HARD,
      status: TaskStatus.PENDING_REVIEW,
    });
    const selfApproveRes = await reviewTaskHandler(
      new NextRequest("http://localhost/api/tasks/task-staff-hard/review", {
        method: "POST",
        body: JSON.stringify({ decision: "APPROVE" }),
      }),
      makeCtx("task-staff-hard")
    );
    expect(selfApproveRes.status).toBe(403);
  });

  it("(f) STAFF with canViewAll=true can view whole system without unlocking edits", async () => {
    const staffViewer = {
      ...staffA,
      permissions: {
        scope: "ALL" as const,
        canApprove: false,
        canExportReport: false,
        canAssignAll: false,
        canManageStaffTasks: false,
        canViewAll: true,
      },
    };
    setSessionUser(staffViewer);

    const otherTask = {
      id: "task-other-viewall",
      code: "CV-2026-4001",
      assigneeId: "user-staff-b",
      creatorId: "user-exec",
      approverId: null,
      dueAt: new Date(Date.now() + 86400_000),
      resultLockAt: new Date(Date.now() + 2 * 86400_000),
      isDefinitionLocked: false,
      complexity: Complexity.NORMAL,
      status: TaskStatus.IN_PROGRESS,
    };

    expect(buildTaskWhereScope(staffA)).toEqual({
      OR: [
        { assigneeId: staffA.id },
        { creatorId: staffA.id },
        { approverId: staffA.id },
      ],
    });
    expect(buildTaskWhereScope(staffViewer)).toEqual({});
    expect(canViewTask(staffA, otherTask)).toBe(false);
    expect(canViewTask(staffViewer, otherTask)).toBe(true);

    mockTaskFindUnique.mockResolvedValue(otherTask);
    const viewRes = await getTaskByIdHandler(
      new NextRequest("http://localhost/api/tasks/task-other-viewall"),
      makeCtx("task-other-viewall")
    );
    expect(viewRes.status).toBe(200);

    const patchRes = await patchTaskByIdHandler(
      new NextRequest("http://localhost/api/tasks/task-other-viewall", {
        method: "PATCH",
        body: JSON.stringify({ title: "Unauthorized edit" }),
      }),
      makeCtx("task-other-viewall")
    );
    expect(patchRes.status).toBe(403);
  });
});
