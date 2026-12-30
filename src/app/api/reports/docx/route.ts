import { NextRequest, NextResponse } from "next/server";
import { AccountLayer, Role } from "@prisma/client";
import { prisma } from "@/lib/auth";
import { assertCommuneAgencyAccess } from "@/lib/auth/grassroots-guard";
import {
  calculateUserKpiSummary,
  EaSupCutoffCycle,
  ReportPeriod,
  resolveReportPeriodRange,
} from "@/lib/kpi-engine";
import { generateReportDocx } from "@/lib/report-docx";
import { buildTaskWhereScope, requireRole } from "@/lib/rbac";
import { handleApiError } from "@/app/api/_lib/response";

export async function GET(req: NextRequest) {
  try {
    // GUEST is strictly blocked from exporting reports (403 Forbidden)
    const user = await requireRole([
      Role.EXECUTIVE,
      Role.DEPUTY,
      Role.STAFF,
    ]);
    assertCommuneAgencyAccess(user);
    const { searchParams } = new URL(req.url);

    const period = (searchParams.get("period") as ReportPeriod | null) ?? "MONTH";
    const cycle = (searchParams.get("cycle") as EaSupCutoffCycle | null) ?? "NONE";
    const mode = searchParams.get("mode") === "personal" ? "personal" : "agency";
    const assigneeIdsParam = searchParams.get("assigneeIds");
    const requestedIds = assigneeIdsParam
      ? assigneeIdsParam
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    const customFrom = searchParams.get("from") ?? undefined;
    const customTo = searchParams.get("to") ?? undefined;

    const range = resolveReportPeriodRange({
      period,
      cycle,
      customFrom,
      customTo,
    });

    const canExportAll =
      user.role !== Role.STAFF || Boolean(user.permissions?.canExportReport);
    const filterIds =
      !canExportAll || mode === "personal"
        ? [user.id]
        : requestedIds.length > 0
          ? requestedIds
          : null;

    const scope = buildTaskWhereScope(user);
    const tasks = await prisma.task.findMany({
      where: {
        AND: [
          scope,
          { taskLayer: AccountLayer.COMMUNE_AGENCY },
          ...(filterIds ? [{ assigneeId: { in: filterIds } }] : []),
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
      orderBy: [{ scheduledDate: "asc" }, { code: "asc" }],
    });

    const users = await prisma.user.findMany({
      where: filterIds
        ? {
            id: { in: filterIds },
            isActive: true,
            deletedAt: null,
            accountLayer: AccountLayer.COMMUNE_AGENCY,
          }
        : {
            isActive: true,
            deletedAt: null,
            accountLayer: AccountLayer.COMMUNE_AGENCY,
            role: { not: Role.GUEST },
          },
      select: { id: true, name: true, position: true, role: true },
      orderBy: [{ sortOrder: "asc" }, { role: "asc" }, { name: "asc" }],
    });

    const activeExecutive =
      users.find((u) => u.role === Role.EXECUTIVE) ??
      (await prisma.user.findFirst({
        where: { role: Role.EXECUTIVE, isActive: true, deletedAt: null },
        select: { name: true },
      }));

    const userSummaries = users.map((u) => {
      const userTasks = tasks.filter((t) => t.assigneeId === u.id);
      return {
        ...calculateUserKpiSummary(u.id, userTasks),
        name: u.name,
        position: u.position,
      };
    });

    const buffer = await generateReportDocx({
      periodLabel: range.label,
      signerName: activeExecutive?.name ?? "Lê Hồng Hạnh",
      tasks: tasks.map((t) => ({
        id: t.id,
        code: t.code,
        title: t.title,
        assigneeName: t.assignee.name,
        assigneeId: t.assigneeId,
        scheduledDate: t.scheduledDate,
        dueAt: t.dueAt,
        status: t.status,
        complexity: t.complexity,
        hourType: t.hourType,
        estimatedMinutes: t.estimatedMinutes,
        actualMinutes: t.actualMinutes,
        overdueMinutes: t.overdueMinutes,
        kpiPenaltyPercent: t.kpiPenaltyPercent,
        resultSummary: t.resultSummary,
      })),
      userSummaries,
    });

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="bao-cao-mttq-easup.docx"`,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
