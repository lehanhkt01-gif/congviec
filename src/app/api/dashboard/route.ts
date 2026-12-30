import { NextRequest, NextResponse } from "next/server";
import {
  AccountLayer,
  Complexity,
  HourType,
  Prisma,
  Role,
  TaskStatus,
} from "@prisma/client";
import { prisma } from "@/lib/auth";
import { assertCommuneAgencyAccess } from "@/lib/auth/grassroots-guard";
import {
  calculateUserKpiSummary,
  classifyKpiScore,
  EaSupCutoffCycle,
  ReportPeriod,
  resolveReportPeriodRange,
} from "@/lib/kpi-engine";
import { buildTaskWhereScope, requireSession } from "@/lib/rbac";
import { getVietnamTodayRange } from "@/lib/time-guard";
import { handleApiError } from "@/app/api/_lib/response";

export async function GET(req: NextRequest) {
  try {
    const user = await requireSession();
    assertCommuneAgencyAccess(user);
    const { searchParams } = new URL(req.url);

    const requestedMode =
      searchParams.get("mode") === "personal" ? "personal" : "agency";
    const effectiveMode =
      user.role === Role.STAFF && requestedMode === "personal"
        ? "personal"
        : requestedMode;

    const period = (searchParams.get("period") as ReportPeriod | null) ?? "MONTH";
    const cycle = (searchParams.get("cycle") as EaSupCutoffCycle | null) ?? "NONE";
    const customFrom = searchParams.get("from") ?? undefined;
    const customTo = searchParams.get("to") ?? undefined;
    const assigneeIdsParam = searchParams.get("assigneeIds");
    const requestedAssigneeIds =
      effectiveMode === "agency" && assigneeIdsParam !== null
        ? assigneeIdsParam === "none"
          ? []
          : assigneeIdsParam
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
        : null;

    const range = resolveReportPeriodRange({
      period,
      cycle,
      customFrom,
      customTo,
    });

    const baseScope = buildTaskWhereScope(user);
    const modeScope: Prisma.TaskWhereInput =
      effectiveMode === "personal"
        ? { assigneeId: user.id }
        : requestedAssigneeIds !== null
          ? { AND: [baseScope, { assigneeId: { in: requestedAssigneeIds } }] }
          : baseScope;

    const tasks = await prisma.task.findMany({
      where: {
        AND: [
          modeScope,
          { taskLayer: AccountLayer.COMMUNE_AGENCY },
          {
            scheduledDate: {
              gte: range.start,
              lte: range.end,
            },
          },
        ],
      },
      include: {
        assignee: {
          select: { id: true, name: true, position: true, role: true },
        },
      },
      orderBy: { dueAt: "asc" },
    });

    const users = await prisma.user.findMany({
      where:
        effectiveMode === "personal"
          ? {
              id: user.id,
              isActive: true,
              deletedAt: null,
              accountLayer: AccountLayer.COMMUNE_AGENCY,
              role: { not: Role.GUEST },
            }
          : {
              isActive: true,
              deletedAt: null,
              accountLayer: AccountLayer.COMMUNE_AGENCY,
              role: { not: Role.GUEST },
            },
      select: {
        id: true,
        name: true,
        position: true,
        role: true,
        weeklyHoursQuota: true,
      },
      orderBy: [{ sortOrder: "asc" }, { role: "asc" }, { name: "asc" }],
    });

    const overallKpi = calculateUserKpiSummary(user.id, tasks);
    const now = new Date();
    const { endOfDay: todayEnd } = getVietnamTodayRange(now);

    // 1. kpiSummary
    const overdueTasksCount =
      overallKpi.completedOverdue + overallKpi.incompleteOverdue;
    const onTimeRate =
      tasks.length > 0
        ? Math.round((overallKpi.completedOnTime / tasks.length) * 1000) / 10
        : 0;

    const kpiSummary = {
      totalTasks: tasks.length,
      completedOnTime: overallKpi.completedOnTime,
      completedOverdue: overallKpi.completedOverdue,
      incompleteOverdue: overallKpi.incompleteOverdue,
      overdueTasks: overdueTasksCount,
      onTimeRate,
      pendingReview: tasks.filter((t) => t.status === TaskStatus.PENDING_REVIEW)
        .length,
      inProgress: tasks.filter(
        (t) =>
          t.status === TaskStatus.IN_PROGRESS ||
          t.status === TaskStatus.SCHEDULED ||
          t.status === TaskStatus.RETURNED
      ).length,
      kpiScore: overallKpi.kpiScore,
      classification: classifyKpiScore(overallKpi.kpiScore),
    };

    // 2. staffProgress (with drill-down metrics)
    const filteredUsers =
      requestedAssigneeIds !== null
        ? users.filter((u) => requestedAssigneeIds.includes(u.id))
        : users;

    const staffProgress = filteredUsers.map((u) => {
      const userTasks = tasks.filter((t) => t.assigneeId === u.id);
      const userKpi = calculateUserKpiSummary(u.id, userTasks);
      const completedTasks =
        userKpi.completedOnTime + userKpi.completedOverdue;
      const overdueTasks =
        userKpi.completedOverdue + userKpi.incompleteOverdue;
      const completionRate =
        userTasks.length > 0
          ? Math.round((completedTasks / userTasks.length) * 1000) / 10
          : 0;
      return {
        ...userKpi,
        name: u.name,
        position: u.position,
        role: u.role,
        weeklyHoursQuota: u.weeklyHoursQuota ?? 40,
        completedTasks,
        onTimeTasks: userKpi.completedOnTime,
        overdueTasks,
        completionRate,
      };
    });

    // 3. workloadHeatmap (per-staff weeklyHoursQuota * 60 minutes baseline)
    const workloadHeatmap = staffProgress.map((s) => {
      const totalMinutes = s.totalActualMinutes;
      const totalHours = Math.round((totalMinutes / 60) * 10) / 10;
      const weeklyCapacityHours = s.weeklyHoursQuota ?? 40;
      const baselineMinutes = weeklyCapacityHours * 60;
      const capacityPercent =
        baselineMinutes > 0
          ? Math.round((totalMinutes / baselineMinutes) * 100)
          : 0;
      return {
        userId: s.userId,
        name: s.name,
        position: s.position,
        totalMinutes,
        totalHours,
        weeklyCapacityHours,
        utilizationPercent: capacityPercent,
        productMinutes: s.productMinutes,
        meetingMinutes: s.meetingMinutes,
        capacityPercent,
        status:
          capacityPercent > 100
            ? "OVERLOAD"
            : capacityPercent >= 75
              ? "OPTIMAL"
              : "UNDERLOAD",
      };
    });

    // 4. hourBreakdown (PRODUCT vs MEETING + complexity distribution)
    const productHours =
      Math.round((overallKpi.productMinutes / 60) * 10) / 10;
    const meetingHours =
      Math.round((overallKpi.meetingMinutes / 60) * 10) / 10;
    const totalHoursAll = Math.round((productHours + meetingHours) * 10) / 10;
    const productPercent =
      totalHoursAll > 0
        ? Math.round((productHours / totalHoursAll) * 1000) / 10
        : 0;
    const meetingPercent =
      totalHoursAll > 0
        ? Math.round((meetingHours / totalHoursAll) * 1000) / 10
        : 0;

    const hourBreakdown = {
      productHours,
      meetingHours,
      totalHours: totalHoursAll,
      productPercent,
      meetingPercent,
      productMinutes: overallKpi.productMinutes,
      meetingMinutes: overallKpi.meetingMinutes,
      totalEstimatedMinutes: overallKpi.totalEstimatedMinutes,
      totalActualMinutes: overallKpi.totalActualMinutes,
      totalOverdueMinutes: overallKpi.totalOverdueMinutes,
      byComplexity: {
        EASY: tasks.filter((t) => t.complexity === Complexity.EASY).length,
        NORMAL: tasks.filter((t) => t.complexity === Complexity.NORMAL).length,
        HARD: tasks.filter((t) => t.complexity === Complexity.HARD).length,
      },
      byHourType: {
        PRODUCT: tasks.filter((t) => t.hourType === HourType.PRODUCT).length,
        MEETING: tasks.filter((t) => t.hourType === HourType.MEETING).length,
      },
    };

    // 5. overdueRadar (already overdue or approaching T+1 resultLockAt)
    const overdueRadar = tasks
      .filter(
        (t) =>
          t.status === TaskStatus.INCOMPLETE_OVERDUE ||
          t.status === TaskStatus.COMPLETED_OVERDUE ||
          t.status === TaskStatus.PENDING_REVIEW ||
          t.status === TaskStatus.RETURNED ||
          (t.dueAt.getTime() < now.getTime() &&
            t.status !== TaskStatus.COMPLETED)
      )
      .slice(0, 20)
      .map((t) => {
        const isOverdue =
          t.status === TaskStatus.INCOMPLETE_OVERDUE ||
          t.status === TaskStatus.COMPLETED_OVERDUE ||
          t.dueAt.getTime() < now.getTime();
        const minutesToLock = Math.max(
          0,
          Math.floor((t.resultLockAt.getTime() - now.getTime()) / 60000)
        );
        return {
          id: t.id,
          code: t.code,
          title: t.title,
          assigneeName: t.assignee?.name ?? "Cán bộ",
          assigneeId: t.assigneeId,
          status: t.status,
          dueAt: t.dueAt.toISOString(),
          resultLockAt: t.resultLockAt.toISOString(),
          overdueMinutes:
            t.overdueMinutes > 0
              ? t.overdueMinutes
              : isOverdue
                ? Math.max(
                    1,
                    Math.floor((now.getTime() - t.dueAt.getTime()) / 60000)
                  )
                : 0,
          urgency: isOverdue ? ("OVERDUE" as const) : ("LOCKING_SOON" as const),
          minutesToLock,
        };
      });

    // 6. futureTasks (scheduledDate > todayEnd)
    const futureTasks = await prisma.task.findMany({
      where: {
        AND: [
          modeScope,
          { taskLayer: AccountLayer.COMMUNE_AGENCY },
          {
            scheduledDate: {
              gt: todayEnd,
            },
          },
        ],
      },
      include: {
        assignee: {
          select: { id: true, name: true, position: true, role: true },
        },
      },
      orderBy: { scheduledDate: "asc" },
      take: 20,
    });

    const pendingReviewTasks = tasks.filter(
      (t) => t.status === TaskStatus.PENDING_REVIEW
    );

    const periodInfo = {
      mode: effectiveMode,
      period,
      cycle,
      label: range.label,
      start: range.start.toISOString(),
      end: range.end.toISOString(),
    };

    return NextResponse.json({
      mode: effectiveMode,
      period,
      range: {
        from: range.start.toISOString(),
        to: range.end.toISOString(),
        label: range.label,
      },
      kpiSummary,
      staffProgress,
      workloadHeatmap,
      hourBreakdown,
      overdueRadar,
      futureTasks,
      pendingReviewTasks,
      staffOptions: users.map((u) => ({ id: u.id, name: u.name })),
      periodInfo,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
