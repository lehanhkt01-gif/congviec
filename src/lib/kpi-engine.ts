import { Complexity, HourType, TaskStatus } from "@prisma/client";
import { endOfWeek, startOfWeek } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";
import { VN_TIMEZONE } from "@/lib/time-guard";

export type ReportPeriod =
  | "DAY"
  | "WEEK"
  | "MONTH"
  | "YEAR"
  | "CUSTOM"
  | "day"
  | "week"
  | "month"
  | "year"
  | "custom"
  | "party_15"
  | "mttq_13"
  | "ccb_10";
export type EaSupCutoffCycle = "NONE" | "DANG_UY" | "MTTQ_TINH" | "HOI_CCB";

export interface PeriodRange {
  start: Date;
  end: Date;
  label: string;
}

export interface KpiTaskInput {
  id: string;
  assigneeId: string;
  status: TaskStatus;
  complexity: Complexity;
  hourType: HourType;
  estimatedMinutes: number;
  actualMinutes?: number | null;
  overdueMinutes: number;
  kpiPenaltyPercent: number;
}

export interface TaskKpiResult {
  taskId: string;
  baseWeight: number;
  hourMultiplier: number;
  effectivePenaltyPercent: number;
  maxPoints: number;
  earnedPoints: number;
  isOnTime: boolean;
  isOverdue: boolean;
}

export interface UserKpiSummary {
  userId: string;
  totalTasks: number;
  completedOnTime: number;
  completedOverdue: number;
  incompleteOverdue: number;
  inProgressOrPending: number;
  productMinutes: number;
  meetingMinutes: number;
  totalEstimatedMinutes: number;
  totalActualMinutes: number;
  totalOverdueMinutes: number;
  maxPoints: number;
  earnedPoints: number;
  kpiScore: number; // 0..100 scale
  classification: string;
}

const COMPLEXITY_WEIGHT: Record<Complexity, number> = {
  EASY: 1.0,
  NORMAL: 1.2,
  HARD: 1.5,
};

const HOUR_TYPE_MULTIPLIER: Record<HourType, number> = {
  PRODUCT: 1.0,
  MEETING: 0.6,
};

/**
 * Resolves reporting date range in Asia/Ho_Chi_Minh (UTC+7).
 * Supports 5 standard periods (DAY, WEEK, MONTH, YEAR, CUSTOM)
 * and 3 Ea Sup agency cutoff cycles (DANG_UY, MTTQ_TINH, HOI_CCB).
 */
export function resolveReportPeriodRange(params: {
  period?: ReportPeriod;
  cycle?: EaSupCutoffCycle;
  referenceDate?: Date;
  customFrom?: string | Date;
  customTo?: string | Date;
}): PeriodRange {
  const ref = params.referenceDate ?? new Date();
  const vnRef = toZonedTime(ref, VN_TIMEZONE);
  const year = vnRef.getFullYear();
  const month = vnRef.getMonth();
  const day = vnRef.getDate();

  let cycle: EaSupCutoffCycle = params.cycle ?? "NONE";
  const rawPeriod = (params.period ?? "MONTH").toString();
  const normalizedPeriod = rawPeriod.toUpperCase();

  if (cycle === "NONE") {
    if (normalizedPeriod === "PARTY_15" || normalizedPeriod === "DANG_UY") {
      cycle = "DANG_UY";
    } else if (normalizedPeriod === "MTTQ_13" || normalizedPeriod === "MTTQ_TINH") {
      cycle = "MTTQ_TINH";
    } else if (normalizedPeriod === "CCB_10" || normalizedPeriod === "HOI_CCB") {
      cycle = "HOI_CCB";
    }
  }

  if (cycle !== "NONE") {
    if (cycle === "DANG_UY") {
      // Đảng ủy: ngày 15 tháng trước -> ngày 15 tháng này
      const vnStart = new Date(year, month - 1, 15, 0, 0, 0, 0);
      const vnEnd = new Date(year, month, 15, 23, 59, 59, 999);
      return {
        start: fromZonedTime(vnStart, VN_TIMEZONE),
        end: fromZonedTime(vnEnd, VN_TIMEZONE),
        label: `Kỳ chốt Đảng ủy (15/${vnStart.getMonth() + 1} - 15/${vnEnd.getMonth() + 1}/${year})`,
      };
    }

    if (cycle === "MTTQ_TINH") {
      // MTTQ tỉnh: ngày 13 tháng trước -> ngày 12 tháng này
      const vnStart = new Date(year, month - 1, 13, 0, 0, 0, 0);
      const vnEnd = new Date(year, month, 12, 23, 59, 59, 999);
      return {
        start: fromZonedTime(vnStart, VN_TIMEZONE),
        end: fromZonedTime(vnEnd, VN_TIMEZONE),
        label: `Kỳ chốt MTTQ tỉnh (13/${vnStart.getMonth() + 1} - 12/${vnEnd.getMonth() + 1}/${year})`,
      };
    }

    if (cycle === "HOI_CCB") {
      // Hội CCB: chốt ngày 10 hàng tháng (11 tháng trước -> 10 tháng này)
      const vnStart = new Date(year, month - 1, 11, 0, 0, 0, 0);
      const vnEnd = new Date(year, month, 10, 23, 59, 59, 999);
      return {
        start: fromZonedTime(vnStart, VN_TIMEZONE),
        end: fromZonedTime(vnEnd, VN_TIMEZONE),
        label: `Kỳ chốt Hội CCB (11/${vnStart.getMonth() + 1} - 10/${vnEnd.getMonth() + 1}/${year})`,
      };
    }
  }

  const period = normalizedPeriod;

  if (period === "CUSTOM" && params.customFrom && params.customTo) {
    const rawFrom =
      typeof params.customFrom === "string"
        ? new Date(params.customFrom)
        : params.customFrom;
    const rawTo =
      typeof params.customTo === "string"
        ? new Date(params.customTo)
        : params.customTo;
    const vnFrom = toZonedTime(rawFrom, VN_TIMEZONE);
    const vnTo = toZonedTime(rawTo, VN_TIMEZONE);

    const start = fromZonedTime(
      new Date(vnFrom.getFullYear(), vnFrom.getMonth(), vnFrom.getDate(), 0, 0, 0, 0),
      VN_TIMEZONE
    );
    const end = fromZonedTime(
      new Date(vnTo.getFullYear(), vnTo.getMonth(), vnTo.getDate(), 23, 59, 59, 999),
      VN_TIMEZONE
    );

    return {
      start,
      end,
      label: `Từ ${vnFrom.getDate()}/${vnFrom.getMonth() + 1}/${vnFrom.getFullYear()} đến ${vnTo.getDate()}/${vnTo.getMonth() + 1}/${vnTo.getFullYear()}`,
    };
  }

  if (period === "DAY") {
    const start = fromZonedTime(
      new Date(year, month, day, 0, 0, 0, 0),
      VN_TIMEZONE
    );
    const end = fromZonedTime(
      new Date(year, month, day, 23, 59, 59, 999),
      VN_TIMEZONE
    );
    return {
      start,
      end,
      label: `Ngày ${day}/${month + 1}/${year}`,
    };
  }

  if (period === "WEEK") {
    const wkStart = startOfWeek(vnRef, { weekStartsOn: 1 });
    const wkEnd = endOfWeek(vnRef, { weekStartsOn: 1 });
    return {
      start: fromZonedTime(
        new Date(wkStart.getFullYear(), wkStart.getMonth(), wkStart.getDate(), 0, 0, 0, 0),
        VN_TIMEZONE
      ),
      end: fromZonedTime(
        new Date(wkEnd.getFullYear(), wkEnd.getMonth(), wkEnd.getDate(), 23, 59, 59, 999),
        VN_TIMEZONE
      ),
      label: `Tuần (${wkStart.getDate()}/${wkStart.getMonth() + 1} - ${wkEnd.getDate()}/${wkEnd.getMonth() + 1}/${year})`,
    };
  }

  if (period === "YEAR") {
    return {
      start: fromZonedTime(new Date(year, 0, 1, 0, 0, 0, 0), VN_TIMEZONE),
      end: fromZonedTime(new Date(year, 11, 31, 23, 59, 59, 999), VN_TIMEZONE),
      label: `Năm ${year}`,
    };
  }

  // Default: MONTH
  const monthStart = new Date(year, month, 1, 0, 0, 0, 0);
  const monthEnd = new Date(year, month + 1, 0, 23, 59, 59, 999);
  return {
    start: fromZonedTime(monthStart, VN_TIMEZONE),
    end: fromZonedTime(monthEnd, VN_TIMEZONE),
    label: `Tháng ${month + 1}/${year}`,
  };
}

/**
 * Calculates KPI points for a single task per Nghị định 335/2025/NĐ-CP & 05-HD/TU.
 * - Base score scales by complexity (EASY=1.0, NORMAL=1.2, HARD=1.5) and hourType (PRODUCT=1.0, MEETING=0.6).
 * - Deducts 25% when overdue (COMPLETED_OVERDUE / INCOMPLETE_OVERDUE) or major error.
 */
export function calculateTaskKpi(task: KpiTaskInput): TaskKpiResult {
  const baseWeight = COMPLEXITY_WEIGHT[task.complexity] ?? 1.0;
  const hourMultiplier = HOUR_TYPE_MULTIPLIER[task.hourType] ?? 1.0;
  const durationHours = Math.max(0.5, task.estimatedMinutes / 60);
  const maxPoints = Number((durationHours * baseWeight * hourMultiplier * 10).toFixed(2));

  const isOverdue =
    task.status === TaskStatus.COMPLETED_OVERDUE ||
    task.status === TaskStatus.INCOMPLETE_OVERDUE;
  const isOnTime = task.status === TaskStatus.COMPLETED;

  let effectivePenaltyPercent = Math.min(100, Math.max(0, task.kpiPenaltyPercent ?? 0));
  if (isOverdue && effectivePenaltyPercent < 25) {
    effectivePenaltyPercent = 25;
  }

  let earnedPoints = 0;
  if (task.status === TaskStatus.COMPLETED || task.status === TaskStatus.COMPLETED_OVERDUE) {
    earnedPoints = Number(
      (maxPoints * ((100 - effectivePenaltyPercent) / 100)).toFixed(2)
    );
  } else if (task.status === TaskStatus.INCOMPLETE_OVERDUE) {
    earnedPoints = 0;
  }

  return {
    taskId: task.id,
    baseWeight,
    hourMultiplier,
    effectivePenaltyPercent,
    maxPoints,
    earnedPoints,
    isOnTime,
    isOverdue,
  };
}

export function classifyKpiScore(kpiScore: number): string {
  if (kpiScore >= 90) return "Hoàn thành xuất sắc nhiệm vụ";
  if (kpiScore >= 75) return "Hoàn thành tốt nhiệm vụ";
  if (kpiScore >= 50) return "Hoàn thành nhiệm vụ";
  return "Không hoàn thành nhiệm vụ";
}

/**
 * Aggregates KPI metrics for a single user across their tasks.
 */
export function calculateUserKpiSummary(
  userId: string,
  tasks: KpiTaskInput[]
): UserKpiSummary {
  let completedOnTime = 0;
  let completedOverdue = 0;
  let incompleteOverdue = 0;
  let inProgressOrPending = 0;
  let productMinutes = 0;
  let meetingMinutes = 0;
  let totalEstimatedMinutes = 0;
  let totalActualMinutes = 0;
  let totalOverdueMinutes = 0;
  let maxPoints = 0;
  let earnedPoints = 0;

  for (const task of tasks) {
    const kpi = calculateTaskKpi(task);
    const actualOrEstimated = task.actualMinutes ?? task.estimatedMinutes;

    totalEstimatedMinutes += task.estimatedMinutes;
    totalActualMinutes += actualOrEstimated;
    totalOverdueMinutes += task.overdueMinutes;

    if (task.hourType === HourType.PRODUCT) {
      productMinutes += actualOrEstimated;
    } else {
      meetingMinutes += actualOrEstimated;
    }

    if (task.status === TaskStatus.COMPLETED) {
      completedOnTime++;
      maxPoints += kpi.maxPoints;
      earnedPoints += kpi.earnedPoints;
    } else if (task.status === TaskStatus.COMPLETED_OVERDUE) {
      completedOverdue++;
      maxPoints += kpi.maxPoints;
      earnedPoints += kpi.earnedPoints;
    } else if (task.status === TaskStatus.INCOMPLETE_OVERDUE) {
      incompleteOverdue++;
      maxPoints += kpi.maxPoints;
      earnedPoints += 0;
    } else {
      inProgressOrPending++;
    }
  }

  const kpiScore =
    maxPoints > 0 ? Number(((earnedPoints / maxPoints) * 100).toFixed(2)) : 0;

  return {
    userId,
    totalTasks: tasks.length,
    completedOnTime,
    completedOverdue,
    incompleteOverdue,
    inProgressOrPending,
    productMinutes,
    meetingMinutes,
    totalEstimatedMinutes,
    totalActualMinutes,
    totalOverdueMinutes,
    maxPoints: Number(maxPoints.toFixed(2)),
    earnedPoints: Number(earnedPoints.toFixed(2)),
    kpiScore,
    classification: classifyKpiScore(kpiScore),
  };
}
