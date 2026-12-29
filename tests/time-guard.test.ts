import { describe, expect, it } from "vitest";
import { LockWindowMode, TaskStatus } from "@prisma/client";
import {
  TimeGuardError,
  assertDefinitionEditable,
  assertResultEditable,
  calculateOverdueMinutes,
  computeResultLockAt,
  formatOverdueLabel,
  formatTaskStatusLabel,
  getVietnamTodayRange,
  validateScheduledDate,
} from "@/lib/time-guard";

describe("Time Guard — Asia/Ho_Chi_Minh (UTC+7)", () => {
  describe("(a) validateScheduledDate: today & future allowed, past rejected", () => {
    it("allows today and future dates in UTC+7", () => {
      // 2026-12-29 10:00:00+07:00 = 2026-12-29T03:00:00Z
      const now = new Date("2026-12-29T03:00:00.000Z");
      const todayEarly = new Date("2026-12-28T17:00:00.000Z"); // 2026-12-29 00:00:00+07:00
      const todayLate = new Date("2026-12-29T16:59:59.000Z"); // 2026-12-29 23:59:59+07:00
      const future = new Date("2026-12-31T02:00:00.000Z");

      const { startOfDay } = getVietnamTodayRange(now);
      expect(validateScheduledDate(todayEarly, now).getTime()).toBe(
        startOfDay.getTime()
      );
      expect(validateScheduledDate(todayLate, now).getTime()).toBe(
        startOfDay.getTime()
      );
      expect(validateScheduledDate(future, now).getTime()).toBeGreaterThan(
        startOfDay.getTime()
      );
    });

    it("rejects past dates in UTC+7 (even 1 second before midnight UTC+7)", () => {
      // 2026-12-29 00:30:00+07:00 = 2026-12-28T17:30:00Z
      const now = new Date("2026-12-28T17:30:00.000Z");
      // 2026-12-28 23:59:59+07:00 = 2026-12-28T16:59:59Z
      const yesterday = new Date("2026-12-28T16:59:59.000Z");

      expect(() => validateScheduledDate(yesterday, now)).toThrowError(
        TimeGuardError
      );
      try {
        validateScheduledDate(yesterday, now);
      } catch (err) {
        expect(err).toBeInstanceOf(TimeGuardError);
        expect((err as TimeGuardError).statusCode).toBe(400);
      }
    });
  });

  describe("(b) assertDefinitionEditable: hard 403 Forbidden after dueAt", () => {
    const dueAt = new Date("2026-12-29T10:00:00.000Z"); // 17:00+07:00

    it("allows editing before or exactly at dueAt", () => {
      expect(() =>
        assertDefinitionEditable(
          { dueAt, isDefinitionLocked: false },
          new Date("2026-12-29T09:59:59.000Z")
        )
      ).not.toThrow();

      expect(() =>
        assertDefinitionEditable({ dueAt, isDefinitionLocked: false }, dueAt)
      ).not.toThrow();
    });

    it("throws 403 Forbidden when now > dueAt or isDefinitionLocked is true", () => {
      const afterDue = new Date(dueAt.getTime() + 1);
      expect(() =>
        assertDefinitionEditable({ dueAt, isDefinitionLocked: false }, afterDue)
      ).toThrowError(TimeGuardError);

      try {
        assertDefinitionEditable({ dueAt, isDefinitionLocked: false }, afterDue);
      } catch (err) {
        expect((err as TimeGuardError).statusCode).toBe(403);
      }

      try {
        assertDefinitionEditable(
          { dueAt, isDefinitionLocked: true },
          new Date("2026-12-29T08:00:00.000Z")
        );
      } catch (err) {
        expect((err as TimeGuardError).statusCode).toBe(403);
      }
    });
  });

  describe("(c) computeResultLockAt & assertResultEditable (T and T+1 window)", () => {
    it("computes 23:59:59.999 UTC+7 on T+1 for CALENDAR_DAY", () => {
      // Friday 2026-12-25 17:00+07:00
      const fridayDue = new Date("2026-12-25T10:00:00.000Z");
      const lockAt = computeResultLockAt(fridayDue, LockWindowMode.CALENDAR_DAY);
      // Saturday 2026-12-26 23:59:59.999+07:00 = 2026-12-26T16:59:59.999Z
      expect(lockAt.toISOString()).toBe("2026-12-26T16:59:59.999Z");
    });

    it("skips weekend (Sat/Sun) to Monday 23:59:59.999 UTC+7 for WORKING_DAY", () => {
      // Friday 2026-12-25 17:00+07:00 -> T+1 is Saturday -> pushed to Monday 2026-12-28
      const fridayDue = new Date("2026-12-25T10:00:00.000Z");
      const lockAt = computeResultLockAt(fridayDue, LockWindowMode.WORKING_DAY);
      // Monday 2026-12-28 23:59:59.999+07:00 = 2026-12-28T16:59:59.999Z
      expect(lockAt.toISOString()).toBe("2026-12-28T16:59:59.999Z");
    });

    it("allows updates during T and T+1, and throws 403 Forbidden after resultLockAt", () => {
      const dueAt = new Date("2026-12-29T10:00:00.000Z"); // Tue 17:00+07:00
      const resultLockAt = computeResultLockAt(dueAt, LockWindowMode.CALENDAR_DAY);
      // Wed 2026-12-30 23:59:59.999+07:00 = 2026-12-30T16:59:59.999Z

      // Within T
      expect(() =>
        assertResultEditable(
          { resultLockAt, isResultLocked: false },
          new Date("2026-12-29T12:00:00.000Z")
        )
      ).not.toThrow();

      // Within T+1 (at 23:59:59.999+07:00)
      expect(() =>
        assertResultEditable(
          { resultLockAt, isResultLocked: false },
          resultLockAt
        )
      ).not.toThrow();

      // After T+1 (00:00:00.000+07:00 of T+2)
      const afterLock = new Date(resultLockAt.getTime() + 1);
      try {
        assertResultEditable({ resultLockAt, isResultLocked: false }, afterLock);
        expect.fail("Should have thrown TimeGuardError(403)");
      } catch (err) {
        expect(err).toBeInstanceOf(TimeGuardError);
        expect((err as TimeGuardError).statusCode).toBe(403);
      }
    });
  });

  describe("(d) Overdue calculation (excluding review wait) & Vietnamese status labels", () => {
    it("calculates overdueMinutes excluding leadership reviewWaitMinutes", () => {
      const dueAt = new Date("2026-12-29T10:00:00.000Z");
      const effectiveEndAt = new Date("2026-12-29T12:30:00.000Z"); // +150 minutes raw
      expect(calculateOverdueMinutes(dueAt, effectiveEndAt, 0)).toBe(150);
      expect(calculateOverdueMinutes(dueAt, effectiveEndAt, 45)).toBe(105);
      expect(calculateOverdueMinutes(dueAt, effectiveEndAt, 200)).toBe(0);
    });

    it("formats 'Quá hạn XXg YYp' and 'Quá hạn N ngày' accurately", () => {
      expect(formatOverdueLabel(0)).toBe("");
      expect(formatOverdueLabel(95)).toBe("Quá hạn 01g 35p");
      expect(formatOverdueLabel(1440)).toBe("Quá hạn 1 ngày");
      expect(formatOverdueLabel(2900)).toBe("Quá hạn 2 ngày");
    });

    it("clearly distinguishes 'Hoàn thành (Quá hạn +...)' vs 'Không hoàn thành (Quá hạn +...)'", () => {
      expect(formatTaskStatusLabel(TaskStatus.COMPLETED_OVERDUE, 95)).toBe(
        "Hoàn thành (Quá hạn +01g 35p)"
      );
      expect(formatTaskStatusLabel(TaskStatus.INCOMPLETE_OVERDUE, 95)).toBe(
        "Không hoàn thành (Quá hạn +01g 35p)"
      );
      expect(formatTaskStatusLabel(TaskStatus.INCOMPLETE_OVERDUE, 2880)).toBe(
        "Không hoàn thành (Quá hạn +2 ngày)"
      );
    });
  });
});
