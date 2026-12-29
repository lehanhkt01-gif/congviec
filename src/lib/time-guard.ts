import { LockWindowMode, TaskStatus } from "@prisma/client";
import { addDays } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";

export const VN_TIMEZONE = "Asia/Ho_Chi_Minh";

export class TimeGuardError extends Error {
  readonly statusCode: 400 | 403;

  constructor(statusCode: 400 | 403, message: string) {
    super(message);
    this.name = "TimeGuardError";
    this.statusCode = statusCode;
  }
}

/**
 * Returns the start (00:00:00.000) and end (23:59:59.999) of the current day
 * in Asia/Ho_Chi_Minh (UTC+7), represented as UTC Date instances.
 */
export function getVietnamTodayRange(now: Date = new Date()): {
  startOfDay: Date;
  endOfDay: Date;
} {
  const vnNow = toZonedTime(now, VN_TIMEZONE);
  const year = vnNow.getFullYear();
  const month = vnNow.getMonth();
  const day = vnNow.getDate();

  const vnStart = new Date(year, month, day, 0, 0, 0, 0);
  const vnEnd = new Date(year, month, day, 23, 59, 59, 999);

  return {
    startOfDay: fromZonedTime(vnStart, VN_TIMEZONE),
    endOfDay: fromZonedTime(vnEnd, VN_TIMEZONE),
  };
}

/**
 * Converts a Date or ISO string to the start of its calendar day in UTC+7.
 */
export function getVietnamDayStart(date: Date | string): Date {
  const parsed = typeof date === "string" ? new Date(date) : date;
  const vnDate = toZonedTime(parsed, VN_TIMEZONE);
  const vnStart = new Date(
    vnDate.getFullYear(),
    vnDate.getMonth(),
    vnDate.getDate(),
    0,
    0,
    0,
    0
  );
  return fromZonedTime(vnStart, VN_TIMEZONE);
}

/**
 * Enforces that scheduledDate is today or in the future in Asia/Ho_Chi_Minh (UTC+7).
 * Rejects any past-date registration or task assignment.
 */
export function validateScheduledDate(
  scheduledDate: Date | string,
  now: Date = new Date()
): Date {
  const parsed =
    typeof scheduledDate === "string" ? new Date(scheduledDate) : scheduledDate;

  if (Number.isNaN(parsed.getTime())) {
    throw new TimeGuardError(400, "Ngày thực hiện không hợp lệ.");
  }

  const { startOfDay: todayStart } = getVietnamTodayRange(now);
  const scheduledDayStart = getVietnamDayStart(parsed);

  if (scheduledDayStart.getTime() < todayStart.getTime()) {
    throw new TimeGuardError(
      400,
      "Chỉ được phép đăng ký và giao việc cho ngày hôm nay hoặc tương lai (giờ Việt Nam UTC+7)."
    );
  }

  return scheduledDayStart;
}

/**
 * Computes resultLockAt as 23:59:59.999 (UTC+7) on T+1 relative to dueAt.
 * In WORKING_DAY mode, if T+1 falls on Saturday or Sunday, advances to Monday.
 */
export function computeResultLockAt(
  dueAt: Date,
  mode: LockWindowMode | "CALENDAR_DAY" | "WORKING_DAY" = LockWindowMode.CALENDAR_DAY
): Date {
  const vnDue = toZonedTime(dueAt, VN_TIMEZONE);
  let targetDate = addDays(
    new Date(vnDue.getFullYear(), vnDue.getMonth(), vnDue.getDate(), 0, 0, 0, 0),
    1
  );

  if (mode === LockWindowMode.WORKING_DAY) {
    // 0 = Sunday, 6 = Saturday
    while (targetDate.getDay() === 0 || targetDate.getDay() === 6) {
      targetDate = addDays(targetDate, 1);
    }
  }

  const vnLockEnd = new Date(
    targetDate.getFullYear(),
    targetDate.getMonth(),
    targetDate.getDate(),
    23,
    59,
    59,
    999
  );

  return fromZonedTime(vnLockEnd, VN_TIMEZONE);
}

/**
 * Hard server-side lock on original task definition once now > dueAt or isDefinitionLocked.
 */
export function assertDefinitionEditable(
  task: { dueAt: Date; isDefinitionLocked?: boolean },
  now: Date = new Date()
): void {
  if (task.isDefinitionLocked || now.getTime() > task.dueAt.getTime()) {
    throw new TimeGuardError(
      403,
      "Nhiệm vụ đã quá hạn xử lý (dueAt) hoặc đã khóa thông tin gốc. Không thể sửa hoặc xóa."
    );
  }
}

/**
 * Hard server-side lock on task result & evidence once now > resultLockAt or isResultLocked.
 */
export function assertResultEditable(
  task: { resultLockAt: Date; isResultLocked?: boolean },
  now: Date = new Date()
): void {
  if (task.isResultLocked || now.getTime() > task.resultLockAt.getTime()) {
    throw new TimeGuardError(
      403,
      "Đã hết thời hạn cập nhật kết quả và minh chứng (T+1). Không thể chỉnh sửa."
    );
  }
}

/**
 * Calculates overdue minutes between dueAt and effectiveEndAt,
 * explicitly excluding leadership review wait time (reviewWaitMinutes).
 */
export function calculateOverdueMinutes(
  dueAt: Date,
  effectiveEndAt: Date,
  reviewWaitMinutes = 0
): number {
  const rawDiffMs = effectiveEndAt.getTime() - dueAt.getTime();
  if (rawDiffMs <= 0) {
    return 0;
  }

  const rawMinutes = Math.floor(rawDiffMs / 60000);
  const netMinutes = rawMinutes - Math.max(0, Math.floor(reviewWaitMinutes));
  return Math.max(0, netMinutes);
}

/**
 * Formats overdue duration as "Quá hạn XXg YYp" or "Quá hạn N ngày".
 */
export function formatOverdueLabel(overdueMinutes: number): string {
  if (overdueMinutes <= 0) {
    return "";
  }

  if (overdueMinutes >= 1440) {
    const days = Math.floor(overdueMinutes / 1440);
    return `Quá hạn ${days} ngày`;
  }

  const hours = Math.floor(overdueMinutes / 60);
  const mins = overdueMinutes % 60;
  const hh = String(hours).padStart(2, "0");
  const mm = String(mins).padStart(2, "0");
  return `Quá hạn ${hh}g ${mm}p`;
}

/**
 * Formats full Vietnamese task status label, clearly distinguishing
 * "Hoàn thành (Quá hạn +...)" vs "Không hoàn thành (Quá hạn +...)".
 */
export function formatTaskStatusLabel(
  status: TaskStatus,
  overdueMinutes = 0
): string {
  const durationPart = formatOverdueLabel(overdueMinutes).replace(/^Quá hạn\s*/, "");

  switch (status) {
    case TaskStatus.SCHEDULED:
      return "Đã lên lịch";
    case TaskStatus.IN_PROGRESS:
      return "Đang thực hiện";
    case TaskStatus.PENDING_REVIEW:
      return "Chờ lãnh đạo duyệt";
    case TaskStatus.COMPLETED:
      return "Hoàn thành";
    case TaskStatus.COMPLETED_OVERDUE:
      return durationPart
        ? `Hoàn thành (Quá hạn +${durationPart})`
        : "Hoàn thành (Quá hạn)";
    case TaskStatus.INCOMPLETE_OVERDUE:
      return durationPart
        ? `Không hoàn thành (Quá hạn +${durationPart})`
        : "Không hoàn thành (Quá hạn)";
    case TaskStatus.RETURNED:
      return "Trả lại bổ sung";
    default:
      return String(status);
  }
}
