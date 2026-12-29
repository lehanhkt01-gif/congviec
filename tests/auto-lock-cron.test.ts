import { beforeEach, describe, expect, it, vi } from "vitest";
import { TaskStatus } from "@prisma/client";

const mockFindMany = vi.fn();
const mockTaskUpdate = vi.fn();
const mockAuditCreate = vi.fn();
const mockTransaction = vi.fn();

vi.mock("@/lib/auth", () => ({
  prisma: {
    task: {
      findMany: (...args: unknown[]) => mockFindMany(...args),
    },
    $transaction: (cb: (tx: unknown) => Promise<unknown>) => mockTransaction(cb),
  },
}));

import { runAutoLockSweep } from "@/jobs/auto-lock-cron";

describe("(d) runAutoLockSweep — Auto-lock past T+1 tasks as INCOMPLETE_OVERDUE", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockTransaction.mockImplementation(async (cb) => {
      return cb({
        task: { update: mockTaskUpdate },
        auditLog: { create: mockAuditCreate },
      });
    });
  });

  it("locks overdue tasks past resultLockAt as INCOMPLETE_OVERDUE and writes AuditLog", async () => {
    const dueAt = new Date("2026-12-27T10:00:00.000Z"); // 17:00+07
    const resultLockAt = new Date("2026-12-28T16:59:59.999Z"); // T+1 23:59:59.999+07
    const sweepNow = new Date("2026-12-28T17:01:00.000Z"); // 00:01+07 next day

    mockFindMany.mockResolvedValue([
      {
        id: "task-overdue-1",
        code: "CV-2026-0001",
        dueAt,
        resultLockAt,
        status: TaskStatus.IN_PROGRESS,
      },
    ]);

    const result = await runAutoLockSweep(sweepNow);

    expect(result.processedCount).toBe(1);
    expect(result.lockedTaskIds).toEqual(["task-overdue-1"]);

    expect(mockTaskUpdate).toHaveBeenCalledWith({
      where: { id: "task-overdue-1" },
      data: expect.objectContaining({
        status: TaskStatus.INCOMPLETE_OVERDUE,
        isDefinitionLocked: true,
        isResultLocked: true,
        kpiPenaltyPercent: 25,
        overdueMinutes: 1861,
      }),
    });

    expect(mockAuditCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        actorId: null,
        action: "AUTO_LOCK_OVERDUE",
        entityType: "Task",
        entityId: "task-overdue-1",
        details: expect.objectContaining({
          code: "CV-2026-0001",
          previousStatus: TaskStatus.IN_PROGRESS,
          newStatus: TaskStatus.INCOMPLETE_OVERDUE,
        }),
      }),
    });
  });
});
