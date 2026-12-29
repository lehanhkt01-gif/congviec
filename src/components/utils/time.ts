import { formatInTimeZone, toZonedTime } from "date-fns-tz";
import type { Complexity, HourType, Role, TaskStatus } from "@/components/types";

export const VIETNAM_TZ = "Asia/Ho_Chi_Minh";

/**
 * Returns today's date string (YYYY-MM-DD) in Asia/Ho_Chi_Minh (UTC+7).
 */
export function getTodayVietnamISO(now: Date = new Date()): string {
  return formatInTimeZone(now, VIETNAM_TZ, "yyyy-MM-dd");
}

/**
 * Returns current time string (HH:mm) in Asia/Ho_Chi_Minh (UTC+7).
 */
export function getNowTimeVietnam(now: Date = new Date()): string {
  return formatInTimeZone(now, VIETNAM_TZ, "HH:mm");
}

/**
 * Formats an ISO timestamp into dd/MM/yyyy HH:mm in Asia/Ho_Chi_Minh (UTC+7).
 */
export function formatVietnamDateTime(iso: string | Date | null | undefined): string {
  if (!iso) return "—";
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return "—";
  return formatInTimeZone(d, VIETNAM_TZ, "dd/MM/yyyy HH:mm");
}

/**
 * Formats an ISO timestamp into dd/MM/yyyy in Asia/Ho_Chi_Minh (UTC+7).
 */
export function formatVietnamDate(iso: string | Date | null | undefined): string {
  if (!iso) return "—";
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return "—";
  return formatInTimeZone(d, VIETNAM_TZ, "dd/MM/yyyy");
}

/**
 * Formats an ISO timestamp into HH:mm in Asia/Ho_Chi_Minh (UTC+7).
 */
export function formatVietnamTime(iso: string | Date | null | undefined): string {
  if (!iso) return "—";
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return "—";
  return formatInTimeZone(d, VIETNAM_TZ, "HH:mm");
}

/**
 * Builds a UTC+7 ISO-8601 string with +07:00 offset from YYYY-MM-DD and HH:mm.
 */
export function buildVietnamIsoString(dateStr: string, timeStr: string): string {
  return `${dateStr}T${timeStr}:00+07:00`;
}

/**
 * Checks whether a YYYY-MM-DD date string is >= today in Asia/Ho_Chi_Minh.
 */
export function isTodayOrFutureVietnam(dateStr: string, now: Date = new Date()): boolean {
  const todayStr = getTodayVietnamISO(now);
  return dateStr >= todayStr;
}

/**
 * Formats overdue minutes into "Quá hạn XXg YYp" or "Quá hạn N ngày".
 */
export function formatOverdueLabel(overdueMinutes: number): string {
  const mins = Math.max(0, Math.round(overdueMinutes));
  if (mins === 0) return "Đúng hạn";
  if (mins >= 1440) {
    const days = Math.floor(mins / 1440);
    return `Quá hạn ${days} ngày`;
  }
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  const hh = String(hours).padStart(2, "0");
  const mm = String(remMins).padStart(2, "0");
  return `Quá hạn ${hh}g ${mm}p`;
}

/**
 * Short overdue duration string without prefix, e.g. "02g 15p" or "2 ngày".
 */
export function formatOverdueShort(overdueMinutes: number): string {
  const mins = Math.max(1, Math.round(overdueMinutes));
  if (mins >= 1440) {
    const days = Math.floor(mins / 1440);
    return `${days} ngày`;
  }
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  const hh = String(hours).padStart(2, "0");
  const mm = String(remMins).padStart(2, "0");
  return `${hh}g ${mm}p`;
}

/**
 * Computes live overdue minutes if task is not yet completed and now > dueAt.
 */
export function getEffectiveOverdueMinutes(
  dueAt: string | Date,
  status: TaskStatus,
  storedOverdueMinutes: number,
  now: Date = new Date()
): number {
  if (storedOverdueMinutes > 0) return storedOverdueMinutes;
  if (
    status === "COMPLETED" ||
    status === "COMPLETED_OVERDUE" ||
    status === "INCOMPLETE_OVERDUE"
  ) {
    return storedOverdueMinutes;
  }
  const dueMs = (typeof dueAt === "string" ? new Date(dueAt) : dueAt).getTime();
  const diffMs = now.getTime() - dueMs;
  if (diffMs <= 0) return 0;
  return Math.ceil(diffMs / 60000);
}

/**
 * Checks if original task definition is locked (now > dueAt or server flag).
 */
export function isDefinitionLockedClient(
  dueAt: string | Date,
  isDefinitionLockedFlag?: boolean,
  now: Date = new Date()
): boolean {
  if (isDefinitionLockedFlag) return true;
  const dueMs = (typeof dueAt === "string" ? new Date(dueAt) : dueAt).getTime();
  return now.getTime() > dueMs;
}

/**
 * Checks if result/evidence submission is locked (now > resultLockAt or server flag).
 */
export function isResultLockedClient(
  resultLockAt: string | Date,
  isResultLockedFlag?: boolean,
  status?: TaskStatus,
  now: Date = new Date()
): boolean {
  if (isResultLockedFlag) return true;
  if (status === "INCOMPLETE_OVERDUE") return true;
  const lockMs = (
    typeof resultLockAt === "string" ? new Date(resultLockAt) : resultLockAt
  ).getTime();
  return now.getTime() > lockMs;
}

/**
 * Returns remaining minutes until T+1 resultLockAt, or 0 if already locked.
 */
export function getMinutesUntilResultLock(
  resultLockAt: string | Date,
  now: Date = new Date()
): number {
  const lockMs = (
    typeof resultLockAt === "string" ? new Date(resultLockAt) : resultLockAt
  ).getTime();
  const diffMs = lockMs - now.getTime();
  if (diffMs <= 0) return 0;
  return Math.floor(diffMs / 60000);
}

export function getStatusLabel(
  status: TaskStatus,
  overdueMinutes = 0
): { label: string; isOverdue: boolean; isComplete: boolean } {
  switch (status) {
    case "COMPLETED":
      return { label: "Hoàn thành", isOverdue: false, isComplete: true };
    case "COMPLETED_OVERDUE":
      return {
        label: `Hoàn thành (Quá hạn +${formatOverdueShort(overdueMinutes)})`,
        isOverdue: true,
        isComplete: true,
      };
    case "INCOMPLETE_OVERDUE":
      return {
        label: `Không hoàn thành (Quá hạn +${formatOverdueShort(overdueMinutes)})`,
        isOverdue: true,
        isComplete: false,
      };
    case "PENDING_REVIEW":
      return { label: "Chờ duyệt", isOverdue: false, isComplete: false };
    case "IN_PROGRESS":
      return { label: "Đang thực hiện", isOverdue: false, isComplete: false };
    case "RETURNED":
      return { label: "Trả lại", isOverdue: false, isComplete: false };
    case "SCHEDULED":
    default:
      return { label: "Đã lên lịch", isOverdue: false, isComplete: false };
  }
}

export function getRoleLabel(role: Role): string {
  switch (role) {
    case "EXECUTIVE":
      return "Thủ trưởng";
    case "DEPUTY":
      return "Phó Thủ trưởng";
    case "STAFF":
      return "Cán bộ";
    case "GUEST":
      return "Khách (Chỉ xem)";
  }
}

export function getComplexityLabel(c: Complexity): string {
  switch (c) {
    case "EASY":
      return "Đơn giản";
    case "NORMAL":
      return "Trung bình";
    case "HARD":
      return "Phức tạp";
  }
}

export function getHourTypeLabel(h: HourType): string {
  return h === "PRODUCT" ? "Giờ sản phẩm" : "Giờ họp";
}

export function getVietnamDateObject(now: Date = new Date()): Date {
  return toZonedTime(now, VIETNAM_TZ);
}
