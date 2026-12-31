import { AccountLayer, GrassrootsReportStatus, Prisma } from "@prisma/client";
import {
  endOfMonth,
  endOfQuarter,
  endOfWeek,
  endOfYear,
  startOfMonth,
  startOfQuarter,
  startOfWeek,
  startOfYear,
} from "date-fns";
import { formatInTimeZone, fromZonedTime, toZonedTime } from "date-fns-tz";
import { prisma } from "@/lib/auth";
import {
  EA_SUP_VILLAGES,
  GRASSROOTS_ORGS,
  GrassrootsOrgCode,
  VillageCode,
  getVillageName,
  isValidGrassrootsOrgCode,
  isValidVillageCode,
} from "@/lib/constants/villages";
import { VN_TIMEZONE } from "@/lib/time-guard";

export type PublicDashboardPeriod =
  | "day"
  | "week"
  | "month"
  | "quarter"
  | "year"
  | "custom";

export type PublicOrgCellStatus = "GOOD" | "ACTIVE" | "EMPTY";
export type PublicActivityRating =
  | "TICH_CUC"
  | "DANG_TRIEN_KHAI"
  | "CAN_DON_DOC";

export interface PublicDashboardQuery {
  period?: PublicDashboardPeriod | string;
  from?: string;
  to?: string;
  orgCode?: string;
  villageCode?: string;
}

export interface PublicVillageOrgSummary {
  total: number;
  approved: number;
  status: PublicOrgCellStatus;
}

export interface PublicVillageSummary {
  villageCode: VillageCode;
  villageName: string;
  shortName: string;
  totalTasks: number;
  approvedCount: number;
  receivedCount: number;
  submittedCount: number;
  needsInfoCount: number;
  qualityRate: number;
  activeOrgsCount: number;
  rating: PublicActivityRating;
  orgs: Record<GrassrootsOrgCode, PublicVillageOrgSummary>;
}

export interface PublicOrgSummary {
  orgCode: GrassrootsOrgCode;
  label: string;
  shortLabel: string;
  activeVillagesCount: number;
  totalTasks: number;
  approvedCount: number;
  receivedCount: number;
  submittedCount: number;
  needsInfoCount: number;
  qualityRate: number;
  rating: PublicActivityRating;
  activeVillageCodes: VillageCode[];
  emptyVillageCodes: VillageCode[];
}

export interface PublicDashboardItem {
  id: string;
  title: string;
  villageCode: string | null;
  villageName: string | null;
  orgCode: string | null;
  grassrootsStatus: GrassrootsReportStatus;
  scheduledDate: string;
  createdAt: string;
  heartCount: number;
  commentCount: number;
  reportSummary: string | null;
}

export interface PublicDashboardResponse {
  period: PublicDashboardPeriod;
  range: {
    from: string;
    to: string;
    label: string;
  };
  summary: {
    coveredVillagesCount: number;
    totalVillages: number;
    totalTasks: number;
    byStatus: {
      APPROVED: number;
      RECEIVED: number;
      SUBMITTED: number;
      NEEDS_INFO: number;
    };
    qualityRate: number;
    deltaPercentVsPrevPeriod: number | null;
  };
  byVillage: PublicVillageSummary[];
  byOrg: PublicOrgSummary[];
  items: PublicDashboardItem[];
}

const VALID_PERIODS: readonly PublicDashboardPeriod[] = [
  "day",
  "week",
  "month",
  "quarter",
  "year",
  "custom",
];

function normalizePeriod(raw?: string): PublicDashboardPeriod {
  const lower = raw?.trim().toLowerCase() as PublicDashboardPeriod | undefined;
  return lower && VALID_PERIODS.includes(lower) ? lower : "month";
}

function parseVnDateBoundary(raw: string | undefined): Date | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  const ymd = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymd) {
    const year = Number(ymd[1]);
    const month = Number(ymd[2]) - 1;
    const day = Number(ymd[3]);
    const candidate = new Date(year, month, day, 0, 0, 0, 0);
    if (
      candidate.getFullYear() === year &&
      candidate.getMonth() === month &&
      candidate.getDate() === day
    ) {
      return candidate;
    }
    return null;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  const vn = toZonedTime(parsed, VN_TIMEZONE);
  return new Date(vn.getFullYear(), vn.getMonth(), vn.getDate(), 0, 0, 0, 0);
}

function toVnDayStart(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

function toVnDayEnd(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}

export function computeVnRange(
  period: PublicDashboardPeriod,
  fromRaw?: string,
  toRaw?: string,
  now: Date = new Date()
): {
  rangeStart: Date;
  rangeEnd: Date;
  prevRangeStart: Date;
  prevRangeEnd: Date;
  from: string;
  to: string;
  label: string;
} {
  const vnNow = toZonedTime(now, VN_TIMEZONE);
  let vnStart: Date;
  let vnEnd: Date;
  let label = "";

  switch (period) {
    case "day": {
      vnStart = toVnDayStart(vnNow);
      vnEnd = toVnDayEnd(vnNow);
      break;
    }
    case "week": {
      vnStart = toVnDayStart(startOfWeek(vnNow, { weekStartsOn: 1 }));
      vnEnd = toVnDayEnd(endOfWeek(vnNow, { weekStartsOn: 1 }));
      break;
    }
    case "quarter": {
      vnStart = toVnDayStart(startOfQuarter(vnNow));
      vnEnd = toVnDayEnd(endOfQuarter(vnNow));
      break;
    }
    case "year": {
      vnStart = toVnDayStart(startOfYear(vnNow));
      vnEnd = toVnDayEnd(endOfYear(vnNow));
      break;
    }
    case "custom": {
      const parsedFrom = parseVnDateBoundary(fromRaw);
      const parsedTo = parseVnDateBoundary(toRaw);
      const fallbackStart = toVnDayStart(startOfMonth(vnNow));
      const fallbackEnd = toVnDayEnd(endOfMonth(vnNow));

      let startDay = parsedFrom ?? (parsedTo ? toVnDayStart(parsedTo) : fallbackStart);
      let endDay = parsedTo ?? (parsedFrom ? toVnDayEnd(parsedFrom) : fallbackEnd);

      if (startDay.getTime() > endDay.getTime()) {
        const tmp = startDay;
        startDay = toVnDayStart(endDay);
        endDay = toVnDayEnd(tmp);
      } else {
        startDay = toVnDayStart(startDay);
        endDay = toVnDayEnd(endDay);
      }

      vnStart = startDay;
      vnEnd = endDay;
      break;
    }
    case "month":
    default: {
      vnStart = toVnDayStart(startOfMonth(vnNow));
      vnEnd = toVnDayEnd(endOfMonth(vnNow));
      break;
    }
  }

  const rangeStart = fromZonedTime(vnStart, VN_TIMEZONE);
  const rangeEnd = fromZonedTime(vnEnd, VN_TIMEZONE);

  // Immediately preceding period with identical duration
  const durationMs = rangeEnd.getTime() - rangeStart.getTime();
  const prevRangeEnd = new Date(rangeStart.getTime() - 1);
  const prevRangeStart = new Date(prevRangeEnd.getTime() - durationMs);

  const from = formatInTimeZone(rangeStart, VN_TIMEZONE, "yyyy-MM-dd");
  const to = formatInTimeZone(rangeEnd, VN_TIMEZONE, "yyyy-MM-dd");

  if (period === "day") {
    label = `Hôm nay (${formatInTimeZone(rangeStart, VN_TIMEZONE, "dd/MM/yyyy")})`;
  } else if (period === "week") {
    label = `Tuần này (${formatInTimeZone(rangeStart, VN_TIMEZONE, "dd/MM")} – ${formatInTimeZone(rangeEnd, VN_TIMEZONE, "dd/MM/yyyy")})`;
  } else if (period === "month") {
    label = `Tháng ${formatInTimeZone(rangeStart, VN_TIMEZONE, "MM/yyyy")}`;
  } else if (period === "quarter") {
    const q = Math.floor(vnStart.getMonth() / 3) + 1;
    label = `Quý ${q}/${formatInTimeZone(rangeStart, VN_TIMEZONE, "yyyy")}`;
  } else if (period === "year") {
    label = `Năm ${formatInTimeZone(rangeStart, VN_TIMEZONE, "yyyy")}`;
  } else {
    label = `${formatInTimeZone(rangeStart, VN_TIMEZONE, "dd/MM/yyyy")} – ${formatInTimeZone(rangeEnd, VN_TIMEZONE, "dd/MM/yyyy")}`;
  }

  return {
    rangeStart,
    rangeEnd,
    prevRangeStart,
    prevRangeEnd,
    from,
    to,
    label,
  };
}

function computeRating(
  totalTasks: number,
  qualityRate: number,
  activeUnitsCount: number
): PublicActivityRating {
  if (totalTasks === 0) return "CAN_DON_DOC";
  if (qualityRate >= 70 || activeUnitsCount >= 3) return "TICH_CUC";
  return "DANG_TRIEN_KHAI";
}

function computeOrgCellStatus(
  total: number,
  approved: number
): PublicOrgCellStatus {
  if (total === 0) return "EMPTY";
  if (approved > 0 || approved === total) return "GOOD";
  return "ACTIVE";
}

function truncateSummary(summary: string | null | undefined): string | null {
  if (!summary) return null;
  const trimmed = summary.trim();
  if (!trimmed) return null;
  if (trimmed.length <= 220) return trimmed;
  return `${trimmed.slice(0, 217)}...`;
}

function buildGrassrootsWhere(
  rangeStart: Date,
  rangeEnd: Date,
  orgCode: string | null,
  villageCode: string | null
): Prisma.TaskWhereInput {
  const filters: Prisma.TaskWhereInput[] = [
    { taskLayer: AccountLayer.GRASSROOTS_VILLAGE },
    {
      OR: [
        { scheduledDate: { gte: rangeStart, lte: rangeEnd } },
        { createdAt: { gte: rangeStart, lte: rangeEnd } },
      ],
    },
  ];

  if (villageCode) {
    filters.push({ villageCode });
  }

  if (orgCode) {
    filters.push({
      OR: [
        { grassrootsOrgCode: orgCode },
        { assignee: { orgCode } },
        { creator: { orgCode } },
      ],
    });
  }

  return { AND: filters };
}

export async function getPublicGrassrootsDashboard(
  query: PublicDashboardQuery = {},
  now: Date = new Date()
): Promise<PublicDashboardResponse> {
  const period = normalizePeriod(query.period);
  const rawOrg = query.orgCode?.trim().toUpperCase() || "ALL";
  const rawVillage = query.villageCode?.trim().toUpperCase() || "ALL";

  const orgFilter =
    rawOrg !== "ALL" && isValidGrassrootsOrgCode(rawOrg) ? rawOrg : null;
  const villageFilter =
    rawVillage !== "ALL" && isValidVillageCode(rawVillage) ? rawVillage : null;

  const {
    rangeStart,
    rangeEnd,
    prevRangeStart,
    prevRangeEnd,
    from,
    to,
    label,
  } = computeVnRange(period, query.from, query.to, now);

  const currentWhere = buildGrassrootsWhere(
    rangeStart,
    rangeEnd,
    orgFilter,
    villageFilter
  );
  const prevWhere = buildGrassrootsWhere(
    prevRangeStart,
    prevRangeEnd,
    orgFilter,
    villageFilter
  );

  // Zero-leak select: NEVER select user email, phone, passwordHash, vtvlCode, or name
  const [rawTasks, prevTotalTasks] = await Promise.all([
    prisma.task.findMany({
      where: currentWhere,
      select: {
        id: true,
        title: true,
        villageCode: true,
        villageName: true,
        grassrootsOrgCode: true,
        grassrootsStatus: true,
        scheduledDate: true,
        createdAt: true,
        reportSummary: true,
        assignee: {
          select: {
            orgCode: true,
          },
        },
        creator: {
          select: {
            orgCode: true,
          },
        },
        _count: {
          select: {
            comments: { where: { deletedAt: null } },
            reactions: { where: { emoji: "HEART" } },
          },
        },
      },
      orderBy: [{ scheduledDate: "desc" }, { createdAt: "desc" }],
    }),
    prisma.task.count({ where: prevWhere }),
  ]);

  // Initialize 20-village accumulators
  const villageStats = new Map<
    VillageCode,
    {
      totalTasks: number;
      approvedCount: number;
      receivedCount: number;
      submittedCount: number;
      needsInfoCount: number;
      orgs: Record<GrassrootsOrgCode, { total: number; approved: number }>;
    }
  >();

  for (const v of EA_SUP_VILLAGES) {
    villageStats.set(v.code, {
      totalTasks: 0,
      approvedCount: 0,
      receivedCount: 0,
      submittedCount: 0,
      needsInfoCount: 0,
      orgs: {
        BAN_CTMT: { total: 0, approved: 0 },
        HOI_NONG_DAN: { total: 0, approved: 0 },
        HOI_PHU_NU: { total: 0, approved: 0 },
        DOAN_THANH_NIEN: { total: 0, approved: 0 },
        HOI_CCB: { total: 0, approved: 0 },
      },
    });
  }

  // Initialize 5-org accumulators
  const orgStats = new Map<
    GrassrootsOrgCode,
    {
      totalTasks: number;
      approvedCount: number;
      receivedCount: number;
      submittedCount: number;
      needsInfoCount: number;
      activeVillages: Set<VillageCode>;
    }
  >();

  for (const org of GRASSROOTS_ORGS) {
    orgStats.set(org.code, {
      totalTasks: 0,
      approvedCount: 0,
      receivedCount: 0,
      submittedCount: 0,
      needsInfoCount: 0,
      activeVillages: new Set<VillageCode>(),
    });
  }

  const byStatus = {
    APPROVED: 0,
    RECEIVED: 0,
    SUBMITTED: 0,
    NEEDS_INFO: 0,
  };

  const items: PublicDashboardItem[] = [];

  for (const task of rawTasks) {
    const status: GrassrootsReportStatus =
      task.grassrootsStatus ?? GrassrootsReportStatus.SUBMITTED;
    byStatus[status] += 1;

    const resolvedOrgCode: GrassrootsOrgCode | null = isValidGrassrootsOrgCode(
      task.grassrootsOrgCode
    )
      ? task.grassrootsOrgCode
      : isValidGrassrootsOrgCode(task.assignee?.orgCode)
        ? task.assignee.orgCode
        : isValidGrassrootsOrgCode(task.creator?.orgCode)
          ? task.creator.orgCode
          : null;

    const resolvedVillageCode: VillageCode | null = isValidVillageCode(
      task.villageCode
    )
      ? task.villageCode
      : null;

    if (resolvedVillageCode) {
      const vAcc = villageStats.get(resolvedVillageCode);
      if (vAcc) {
        vAcc.totalTasks += 1;
        if (status === GrassrootsReportStatus.APPROVED) vAcc.approvedCount += 1;
        else if (status === GrassrootsReportStatus.RECEIVED)
          vAcc.receivedCount += 1;
        else if (status === GrassrootsReportStatus.SUBMITTED)
          vAcc.submittedCount += 1;
        else if (status === GrassrootsReportStatus.NEEDS_INFO)
          vAcc.needsInfoCount += 1;

        if (resolvedOrgCode) {
          vAcc.orgs[resolvedOrgCode].total += 1;
          if (status === GrassrootsReportStatus.APPROVED) {
            vAcc.orgs[resolvedOrgCode].approved += 1;
          }
        }
      }
    }

    if (resolvedOrgCode) {
      const oAcc = orgStats.get(resolvedOrgCode);
      if (oAcc) {
        oAcc.totalTasks += 1;
        if (status === GrassrootsReportStatus.APPROVED) oAcc.approvedCount += 1;
        else if (status === GrassrootsReportStatus.RECEIVED)
          oAcc.receivedCount += 1;
        else if (status === GrassrootsReportStatus.SUBMITTED)
          oAcc.submittedCount += 1;
        else if (status === GrassrootsReportStatus.NEEDS_INFO)
          oAcc.needsInfoCount += 1;

        if (resolvedVillageCode) {
          oAcc.activeVillages.add(resolvedVillageCode);
        }
      }
    }

    items.push({
      id: task.id,
      title: task.title,
      villageCode: task.villageCode,
      villageName: task.villageName || getVillageName(task.villageCode),
      orgCode: resolvedOrgCode ?? task.assignee?.orgCode ?? task.creator?.orgCode ?? null,
      grassrootsStatus: status,
      scheduledDate: task.scheduledDate.toISOString(),
      createdAt: task.createdAt.toISOString(),
      heartCount: task._count.reactions,
      commentCount: task._count.comments,
      reportSummary: truncateSummary(task.reportSummary),
    });
  }

  const byVillage: PublicVillageSummary[] = EA_SUP_VILLAGES.map((v) => {
    const acc = villageStats.get(v.code)!;
    const qualityRate =
      acc.totalTasks === 0
        ? 0
        : Math.round((acc.approvedCount / acc.totalTasks) * 100);

    let activeOrgsCount = 0;
    const orgs = {} as Record<GrassrootsOrgCode, PublicVillageOrgSummary>;
    for (const org of GRASSROOTS_ORGS) {
      const cell = acc.orgs[org.code];
      if (cell.total > 0) activeOrgsCount += 1;
      orgs[org.code] = {
        total: cell.total,
        approved: cell.approved,
        status: computeOrgCellStatus(cell.total, cell.approved),
      };
    }

    return {
      villageCode: v.code,
      villageName: v.name,
      shortName: v.shortName,
      totalTasks: acc.totalTasks,
      approvedCount: acc.approvedCount,
      receivedCount: acc.receivedCount,
      submittedCount: acc.submittedCount,
      needsInfoCount: acc.needsInfoCount,
      qualityRate,
      activeOrgsCount,
      rating: computeRating(acc.totalTasks, qualityRate, activeOrgsCount),
      orgs,
    };
  });

  const allVillageCodes = EA_SUP_VILLAGES.map((v) => v.code);

  const byOrg: PublicOrgSummary[] = GRASSROOTS_ORGS.map((org) => {
    const acc = orgStats.get(org.code)!;
    const qualityRate =
      acc.totalTasks === 0
        ? 0
        : Math.round((acc.approvedCount / acc.totalTasks) * 100);
    const activeVillageCodes = allVillageCodes.filter((code) =>
      acc.activeVillages.has(code)
    );
    const emptyVillageCodes = allVillageCodes.filter(
      (code) => !acc.activeVillages.has(code)
    );
    const activeVillagesCount = activeVillageCodes.length;

    return {
      orgCode: org.code,
      label: org.label,
      shortLabel: org.shortLabel,
      activeVillagesCount,
      totalTasks: acc.totalTasks,
      approvedCount: acc.approvedCount,
      receivedCount: acc.receivedCount,
      submittedCount: acc.submittedCount,
      needsInfoCount: acc.needsInfoCount,
      qualityRate,
      rating: computeRating(acc.totalTasks, qualityRate, activeVillagesCount),
      activeVillageCodes,
      emptyVillageCodes,
    };
  });

  const totalTasks = rawTasks.length;
  const coveredVillagesCount = byVillage.filter((v) => v.totalTasks > 0).length;
  const qualityRate =
    totalTasks === 0 ? 0 : Math.round((byStatus.APPROVED / totalTasks) * 100);
  const deltaPercentVsPrevPeriod =
    prevTotalTasks === 0
      ? null
      : Math.round(((totalTasks - prevTotalTasks) / prevTotalTasks) * 100);

  return {
    period,
    range: {
      from,
      to,
      label,
    },
    summary: {
      coveredVillagesCount,
      totalVillages: EA_SUP_VILLAGES.length,
      totalTasks,
      byStatus,
      qualityRate,
      deltaPercentVsPrevPeriod,
    },
    byVillage,
    byOrg,
    items,
  };
}
