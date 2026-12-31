import { NextRequest, NextResponse } from "next/server";
import {
  AccountLayer,
  Complexity,
  GrassrootsReportStatus,
  HourType,
  NotificationType,
  Prisma,
  Role,
  TaskStatus,
} from "@prisma/client";
import { addDays } from "date-fns";
import { formatInTimeZone, fromZonedTime, toZonedTime } from "date-fns-tz";
import { prisma } from "@/lib/auth";
import { isGrassrootsAccount } from "@/lib/auth/grassroots-guard";
import {
  isValidGrassrootsOrgCode,
  isValidVillageCode,
  VILLAGE_MAP,
} from "@/lib/constants/villages";
import { RbacError } from "@/lib/rbac";
import { VN_TIMEZONE } from "@/lib/time-guard";
import {
  computeVnRange,
  type PublicDashboardPeriod,
} from "@/lib/grassroots/public-dashboard";
import { dispatchPushInBackground } from "@/lib/push/web-push";
import { handleApiError } from "@/app/api/_lib/response";
import {
  buildGrassrootsTwoAxisWhere,
  getClientIp,
  requireGuardUser,
} from "@/app/api/grassroots/_lib";

function parseVnDate(raw: unknown, now: Date): Date {
  if (typeof raw === "string" && raw.trim()) {
    const trimmed = raw.trim();
    const ymd = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (ymd) {
      return fromZonedTime(
        new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]), 0, 0, 0, 0),
        VN_TIMEZONE
      );
    }
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      const vn = toZonedTime(parsed, VN_TIMEZONE);
      return fromZonedTime(
        new Date(vn.getFullYear(), vn.getMonth(), vn.getDate(), 0, 0, 0, 0),
        VN_TIMEZONE
      );
    }
  }
  const vnNow = toZonedTime(now, VN_TIMEZONE);
  return fromZonedTime(
    new Date(vnNow.getFullYear(), vnNow.getMonth(), vnNow.getDate(), 0, 0, 0, 0),
    VN_TIMEZONE
  );
}

function buildVnDateTime(
  dateUtc: Date,
  timeStr: unknown,
  defaultHour: number,
  defaultMinute: number
): Date {
  const vn = toZonedTime(dateUtc, VN_TIMEZONE);
  let hour = defaultHour;
  let minute = defaultMinute;
  if (typeof timeStr === "string") {
    const match = timeStr.trim().match(/^(\d{1,2})[:h](\d{2})?$/i);
    if (match) {
      const h = Number(match[1]);
      const m = match[2] ? Number(match[2]) : 0;
      if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
        hour = h;
        minute = m;
      }
    }
  }
  return fromZonedTime(
    new Date(vn.getFullYear(), vn.getMonth(), vn.getDate(), hour, minute, 0, 0),
    VN_TIMEZONE
  );
}

export async function GET(req: NextRequest) {
  try {
    const user = await requireGuardUser();
    const { searchParams } = new URL(req.url);

    const scope = searchParams.get("scope")?.trim() || "all";
    const villageCodeParam = searchParams.get("villageCode")?.trim().toUpperCase() || "";
    const orgCodeParam = searchParams.get("orgCode")?.trim().toUpperCase() || "";
    const statusParam = searchParams.get("status")?.trim().toUpperCase() || "";
    const search = searchParams.get("search")?.trim() || "";
    const periodParam = searchParams.get("period")?.trim().toLowerCase() || "all";
    const fromParam = searchParams.get("from")?.trim() || undefined;
    const toParam = searchParams.get("to")?.trim() || undefined;

    const filters: Prisma.TaskWhereInput[] = [
      { taskLayer: AccountLayer.GRASSROOTS_VILLAGE },
    ];

    const VALID_PERIODS: PublicDashboardPeriod[] = [
      "day",
      "week",
      "month",
      "quarter",
      "year",
      "custom",
    ];
    if (
      periodParam !== "all" &&
      VALID_PERIODS.includes(periodParam as PublicDashboardPeriod)
    ) {
      const { rangeStart, rangeEnd } = computeVnRange(
        periodParam as PublicDashboardPeriod,
        fromParam,
        toParam,
        new Date()
      );
      filters.push({
        OR: [
          { scheduledDate: { gte: rangeStart, lte: rangeEnd } },
          { createdAt: { gte: rangeStart, lte: rangeEnd } },
        ],
      });
    }

    if (isGrassrootsAccount(user)) {
      filters.push(buildGrassrootsTwoAxisWhere(user));
      if (scope === "village") {
        filters.push(
          user.villageCode
            ? { villageCode: user.villageCode }
            : { id: "__none__" }
        );
      } else if (scope === "org") {
        filters.push(
          user.orgCode
            ? {
                OR: [
                  { grassrootsOrgCode: user.orgCode },
                  { assignee: { orgCode: user.orgCode } },
                  { creator: { orgCode: user.orgCode } },
                ],
              }
            : { id: "__none__" }
        );
      }
    }

    if (villageCodeParam && isValidVillageCode(villageCodeParam)) {
      filters.push({ villageCode: villageCodeParam });
    }

    if (orgCodeParam && isValidGrassrootsOrgCode(orgCodeParam)) {
      filters.push({
        OR: [
          { grassrootsOrgCode: orgCodeParam },
          { assignee: { orgCode: orgCodeParam } },
          { creator: { orgCode: orgCodeParam } },
        ],
      });
    }

    if (
      statusParam &&
      Object.values(GrassrootsReportStatus).includes(
        statusParam as GrassrootsReportStatus
      )
    ) {
      filters.push({ grassrootsStatus: statusParam as GrassrootsReportStatus });
    }

    if (search) {
      filters.push({
        OR: [
          { code: { contains: search, mode: "insensitive" } },
          { title: { contains: search, mode: "insensitive" } },
          { reportSummary: { contains: search, mode: "insensitive" } },
        ],
      });
    }

    const rawTasks = await prisma.task.findMany({
      where: { AND: filters },
      include: {
        creator: {
          select: {
            id: true,
            name: true,
            position: true,
            role: true,
            orgCode: true,
            villageCode: true,
            villageName: true,
          },
        },
        assignee: {
          select: {
            id: true,
            name: true,
            position: true,
            role: true,
            orgCode: true,
            villageCode: true,
            villageName: true,
          },
        },
        reviewer: {
          select: {
            id: true,
            name: true,
            position: true,
            role: true,
          },
        },
        reactions: {
          where: { emoji: "HEART" },
          select: { userId: true },
        },
        _count: {
          select: {
            comments: { where: { deletedAt: null } },
          },
        },
      },
      orderBy: [{ scheduledDate: "desc" }, { createdAt: "desc" }],
    });

    const tasks = rawTasks.map((t) => {
      const reactionCount = t.reactions.length;
      const likedByMe = t.reactions.some((r) => r.userId === user.id);
      const commentCount = t._count.comments;
      return {
        id: t.id,
        code: t.code,
        title: t.title,
        description: t.description,
        scheduledDate: t.scheduledDate,
        startAt: t.startAt,
        dueAt: t.dueAt,
        status: t.status,
        taskLayer: t.taskLayer,
        villageCode: t.villageCode,
        villageName: t.villageName,
        hasDeadline: t.hasDeadline,
        orgCode:
          t.grassrootsOrgCode ??
          (isValidGrassrootsOrgCode(t.assignee?.orgCode)
            ? t.assignee?.orgCode
            : null) ??
          (isValidGrassrootsOrgCode(t.creator?.orgCode)
            ? t.creator?.orgCode
            : null),
        grassrootsStatus: t.grassrootsStatus,
        reportSummary: t.reportSummary,
        reportAttachments: t.reportAttachments,
        reviewNote: t.reviewNote,
        reviewedById: t.reviewedById,
        reviewedAt: t.reviewedAt,
        createdAt: t.createdAt,
        updatedAt: t.updatedAt,
        author: t.creator,
        assignee: t.assignee,
        reviewer: t.reviewer,
        reactionCount,
        likedByMe,
        commentCount,
      };
    });

    return NextResponse.json({ tasks });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireGuardUser();

    if (user.role === Role.GUEST) {
      throw new RbacError(
        403,
        "Tài khoản Khách (GUEST) chỉ có quyền xem, không thể gửi báo cáo cơ sở."
      );
    }

    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "Dữ liệu JSON không hợp lệ." },
        { status: 400 }
      );
    }

    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title) {
      return NextResponse.json(
        { error: "Tiêu đề báo cáo / công việc cơ sở là bắt buộc." },
        { status: 400 }
      );
    }

    const description =
      typeof body.description === "string" && body.description.trim()
        ? body.description.trim()
        : title;
    const reportSummary =
      typeof body.reportSummary === "string" && body.reportSummary.trim()
        ? body.reportSummary.trim()
        : null;

    const isRep = isGrassrootsAccount(user);

    // Resolve target villageCodes (1..20)
    const rawVillageArray: string[] = Array.isArray(body.villageCodes)
      ? body.villageCodes
          .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
          .map((v) => v.trim().toUpperCase())
      : typeof body.villageCode === "string" && body.villageCode.trim()
        ? [body.villageCode.trim().toUpperCase()]
        : user.villageCode
          ? [user.villageCode.trim().toUpperCase()]
          : [];

    const targetVillages = isRep
      ? user.villageCode
        ? [user.villageCode.trim().toUpperCase()]
        : []
      : Array.from(new Set(rawVillageArray));

    if (targetVillages.length === 0) {
      return NextResponse.json(
        { error: "Vui lòng chọn ít nhất 01 thôn/buôn." },
        { status: 400 }
      );
    }

    for (const vCode of targetVillages) {
      if (!isValidVillageCode(vCode)) {
        return NextResponse.json(
          { error: `Mã thôn/buôn (${vCode}) không hợp lệ.` },
          { status: 400 }
        );
      }
    }

    // Resolve target orgCodes (1..5)
    const rawOrgArray: string[] = Array.isArray(body.orgCodes)
      ? body.orgCodes
          .filter((o): o is string => typeof o === "string" && o.trim().length > 0)
          .map((o) => o.trim().toUpperCase())
      : typeof body.orgCode === "string" && body.orgCode.trim()
        ? [body.orgCode.trim().toUpperCase()]
        : user.orgCode
          ? [user.orgCode.trim().toUpperCase()]
          : [];

    const targetOrgs =
      isRep && user.orgCode !== "BAN_CTMT"
        ? user.orgCode
          ? [user.orgCode.trim().toUpperCase()]
          : []
        : Array.from(new Set(rawOrgArray));

    if (targetOrgs.length === 0) {
      return NextResponse.json(
        { error: "Vui lòng chọn ít nhất 01 khối đoàn thể cơ sở." },
        { status: 400 }
      );
    }

    for (const oCode of targetOrgs) {
      if (!isValidGrassrootsOrgCode(oCode)) {
        return NextResponse.json(
          { error: `Mã khối cơ sở (${oCode}) không hợp lệ.` },
          { status: 400 }
        );
      }
    }

    const reportAttachments = Array.isArray(body.reportAttachments)
      ? (body.reportAttachments as Prisma.InputJsonValue)
      : undefined;

    const hasDeadline = body.hasDeadline !== false;

    const now = new Date();
    const dateInput = body.dueDate ?? body.scheduledDate;
    const scheduledDate = hasDeadline ? parseVnDate(dateInput, now) : parseVnDate(undefined, now);
    const startAt = buildVnDateTime(scheduledDate, body.startTime, 8, 0);
    const dueAt = hasDeadline
      ? buildVnDateTime(scheduledDate, body.dueTime, 17, 0)
      : addDays(startAt, 3650);
    const safeDueAt =
      dueAt.getTime() > startAt.getTime()
        ? dueAt
        : new Date(startAt.getTime() + 60 * 60 * 1000);
    // Flexible grassroots mode: no T+1 hard lock
    const resultLockAt = addDays(safeDueAt, 30);

    const yearStr = formatInTimeZone(now, VN_TIMEZONE, "yyyy");
    const randomSuffix = String(Math.floor(1000 + Math.random() * 9000));
    const timeTail = Date.now().toString().slice(-3);
    const totalTargets = targetVillages.length * targetOrgs.length;

    const { tasksCreated: createdList, grassrootsPushNotifications } =
      await prisma.$transaction(async (tx) => {
      const activeReps = await tx.user.findMany({
        where: {
          role: Role.VILLAGE_REP,
          accountLayer: AccountLayer.GRASSROOTS_VILLAGE,
          villageCode: { in: targetVillages },
          orgCode: { in: targetOrgs },
          isActive: true,
          deletedAt: null,
        },
        select: { id: true, villageCode: true, orgCode: true },
      });

      const repByPair = new Map<string, string>();
      for (const rep of activeReps) {
        const key = `${rep.villageCode ?? ""}::${rep.orgCode}`;
        if (!repByPair.has(key)) {
          repByPair.set(key, rep.id);
        }
      }

      const communeRecipients = await tx.user.findMany({
        where: {
          id: { not: user.id },
          isActive: true,
          deletedAt: null,
          accountLayer: AccountLayer.COMMUNE_AGENCY,
          OR: [
            { role: Role.EXECUTIVE },
            { role: Role.DEPUTY, orgCode: { in: targetOrgs } },
          ],
        },
        select: { id: true, role: true, orgCode: true },
      });

      const tasksCreated = [];
      const notificationsToCreate: Prisma.NotificationCreateManyInput[] = [];
      let seq = 0;

      for (const vCode of targetVillages) {
        const vName = isValidVillageCode(vCode) ? VILLAGE_MAP[vCode].name : vCode;
        for (const oCode of targetOrgs) {
          seq += 1;
          const code =
            totalTargets === 1
              ? `CS-${yearStr}-${randomSuffix}-${timeTail}`
              : `CS-${yearStr}-${randomSuffix}-${timeTail}-${seq}`;
          const targetAssigneeId = repByPair.get(`${vCode}::${oCode}`) ?? user.id;

          const task = await tx.task.create({
            data: {
              code,
              title,
              description,
              assigneeId: targetAssigneeId,
              creatorId: user.id,
              scheduledDate,
              startAt,
              dueAt: safeDueAt,
              resultLockAt,
              complexity: Complexity.NORMAL,
              hourType: HourType.PRODUCT,
              estimatedMinutes: 60,
              status: TaskStatus.PENDING_REVIEW,
              taskLayer: AccountLayer.GRASSROOTS_VILLAGE,
              villageCode: vCode,
              villageName: vName,
              grassrootsOrgCode: oCode,
              hasDeadline,
              grassrootsStatus: GrassrootsReportStatus.SUBMITTED,
              reportSummary,
              ...(reportAttachments !== undefined ? { reportAttachments } : {}),
            },
            include: {
              creator: {
                select: {
                  id: true,
                  name: true,
                  position: true,
                  role: true,
                  orgCode: true,
                  villageCode: true,
                  villageName: true,
                },
              },
              assignee: {
                select: {
                  id: true,
                  name: true,
                  position: true,
                  role: true,
                  orgCode: true,
                  villageCode: true,
                  villageName: true,
                },
              },
            },
          });

          tasksCreated.push(task);

          if (targetAssigneeId !== user.id) {
            notificationsToCreate.push({
              recipientId: targetAssigneeId,
              actorId: user.id,
              type: NotificationType.NEW_TASK,
              taskId: task.id,
              title: isRep
                ? "Công việc cơ sở mới tại thôn/buôn"
                : "Nhiệm vụ mới từ Ủy ban MTTQ xã",
              body: `${user.name} đã giao việc "${task.title}" cho ${vName} (${oCode}).`,
              linkUrl: `/grassroots?taskId=${task.id}`,
            });
          }

          if (isRep) {
            for (const r of communeRecipients) {
              if (r.role === Role.EXECUTIVE || r.orgCode === oCode) {
                notificationsToCreate.push({
                  recipientId: r.id,
                  actorId: user.id,
                  type: NotificationType.GRASSROOTS_REPORT,
                  taskId: task.id,
                  title: "Báo cáo cơ sở mới",
                  body: `${user.name} (${vName} - ${oCode}) đã gửi "${task.title}" (${task.code}).`,
                  linkUrl: `/grassroots?taskId=${task.id}`,
                });
              }
            }
          }
        }
      }

      if (notificationsToCreate.length > 0) {
        await tx.notification.createMany({
          data: notificationsToCreate,
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: isRep ? "CREATE_GRASSROOTS_TASK" : "ASSIGN_GRASSROOTS_TASKS",
          entityType: "Task",
          entityId: tasksCreated[0].id,
          details: {
            count: tasksCreated.length,
            villageCodes: targetVillages,
            orgCodes: targetOrgs,
            hasDeadline,
            grassrootsStatus: GrassrootsReportStatus.SUBMITTED,
          },
          ipAddress: getClientIp(req),
        },
      });

      return {
        tasksCreated,
        grassrootsPushNotifications: notificationsToCreate.filter(
          (n) => n.type === NotificationType.GRASSROOTS_REPORT
        ),
      };
    });

    for (const notif of grassrootsPushNotifications) {
      dispatchPushInBackground([notif.recipientId], {
        title: notif.title,
        body: notif.body,
        url: notif.linkUrl,
        tag: notif.taskId
          ? `grassroots-report-${notif.taskId}`
          : "grassroots-report",
      });
    }

    const formattedTasks = createdList.map((t) => ({
      ...t,
      orgCode: t.grassrootsOrgCode ?? t.creator?.orgCode ?? null,
      author: t.creator,
      reviewer: null,
      reactionCount: 0,
      likedByMe: false,
      commentCount: 0,
    }));

    return NextResponse.json(
      {
        task: formattedTasks[0],
        tasks: formattedTasks,
        createdCount: formattedTasks.length,
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
