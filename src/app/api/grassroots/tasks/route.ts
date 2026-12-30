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

    const filters: Prisma.TaskWhereInput[] = [
      { taskLayer: AccountLayer.GRASSROOTS_VILLAGE },
    ];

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
                  { assignee: { orgCode: user.orgCode } },
                  { creator: { orgCode: user.orgCode } },
                ],
              }
            : { id: "__none__" }
        );
      }
    } else if (user.role === Role.STAFF) {
      filters.push({
        OR: [
          { assigneeId: user.id },
          { creatorId: user.id },
          { approverId: user.id },
        ],
      });
    }

    if (villageCodeParam && isValidVillageCode(villageCodeParam)) {
      filters.push({ villageCode: villageCodeParam });
    }

    if (orgCodeParam && isValidGrassrootsOrgCode(orgCodeParam)) {
      filters.push({
        OR: [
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
        orgCode: t.creator?.orgCode ?? t.assignee?.orgCode ?? null,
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

    const requestedVillageCode =
      user.role === Role.VILLAGE_REP
        ? user.villageCode ?? ""
        : typeof body.villageCode === "string" && body.villageCode.trim()
        ? body.villageCode.trim().toUpperCase()
        : user.villageCode ?? "";

    let villageCode: string | null = null;
    let villageName: string | null = null;
    if (requestedVillageCode) {
      if (!isValidVillageCode(requestedVillageCode)) {
        return NextResponse.json(
          { error: "Mã thôn/buôn (villageCode) không hợp lệ." },
          { status: 400 }
        );
      }
      villageCode = requestedVillageCode;
      villageName = VILLAGE_MAP[requestedVillageCode].name;
    }

    const rawBodyOrgCode =
      typeof body.orgCode === "string" && body.orgCode.trim()
        ? body.orgCode.trim().toUpperCase()
        : user.orgCode;

    const requestedOrgCode =
      user.role === Role.VILLAGE_REP && user.orgCode !== "BAN_CTMT"
        ? user.orgCode
        : rawBodyOrgCode;

    if (
      requestedOrgCode &&
      isGrassrootsAccount(user) &&
      !isValidGrassrootsOrgCode(requestedOrgCode)
    ) {
      return NextResponse.json(
        { error: "Mã khối cơ sở (orgCode) không hợp lệ." },
        { status: 400 }
      );
    }

    const reportAttachments = Array.isArray(body.reportAttachments)
      ? (body.reportAttachments as Prisma.InputJsonValue)
      : undefined;

    const now = new Date();
    const scheduledDate = parseVnDate(body.scheduledDate, now);
    const startAt = buildVnDateTime(scheduledDate, body.startTime, 8, 0);
    const dueAt = buildVnDateTime(scheduledDate, body.dueTime, 17, 0);
    const safeDueAt =
      dueAt.getTime() > startAt.getTime()
        ? dueAt
        : new Date(startAt.getTime() + 60 * 60 * 1000);
    // Flexible grassroots mode: no T+1 hard lock
    const resultLockAt = addDays(safeDueAt, 30);

    const yearStr = formatInTimeZone(now, VN_TIMEZONE, "yyyy");
    const randomSuffix = String(Math.floor(1000 + Math.random() * 9000));
    const timeTail = Date.now().toString().slice(-3);
    const code = `CS-${yearStr}-${randomSuffix}-${timeTail}`;

    const created = await prisma.$transaction(async (tx) => {
      let targetAssigneeId = user.id;
      if (
        villageCode &&
        requestedOrgCode &&
        requestedOrgCode !== user.orgCode
      ) {
        const matchedRep = await tx.user.findFirst({
          where: {
            role: Role.VILLAGE_REP,
            accountLayer: AccountLayer.GRASSROOTS_VILLAGE,
            villageCode,
            orgCode: requestedOrgCode,
            isActive: true,
            deletedAt: null,
          },
          select: { id: true },
        });
        if (matchedRep) {
          targetAssigneeId = matchedRep.id;
        }
      }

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
          villageCode,
          villageName,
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

      // Notify EXECUTIVE and DEPUTY responsible for this orgCode
      const recipients = await tx.user.findMany({
        where: {
          id: { not: user.id },
          isActive: true,
          deletedAt: null,
          accountLayer: AccountLayer.COMMUNE_AGENCY,
          OR: [
            { role: Role.EXECUTIVE },
            ...(requestedOrgCode
              ? [{ role: Role.DEPUTY, orgCode: requestedOrgCode }]
              : []),
          ],
        },
        select: { id: true },
      });

      if (targetAssigneeId !== user.id) {
        const locationLabel = villageName ? `${villageName} - ` : "";
        await tx.notification.create({
          data: {
            recipientId: targetAssigneeId,
            actorId: user.id,
            type: NotificationType.NEW_TASK,
            taskId: task.id,
            title: "Công việc cơ sở mới được giao",
            body: `${user.name} (${locationLabel}${requestedOrgCode}) đã tạo việc "${task.title}" (${task.code}).`,
            linkUrl: `/grassroots?taskId=${task.id}`,
          },
        });
      }

      if (recipients.length > 0) {
        const locationLabel = villageName ? `${villageName} - ` : "";
        await tx.notification.createMany({
          data: recipients.map((r) => ({
            recipientId: r.id,
            actorId: user.id,
            type: NotificationType.GRASSROOTS_REPORT,
            taskId: task.id,
            title: "Báo cáo cơ sở mới",
            body: `${user.name} (${locationLabel}${requestedOrgCode}) đã gửi "${task.title}" (${task.code}).`,
            linkUrl: `/grassroots?taskId=${task.id}`,
          })),
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "CREATE_GRASSROOTS_TASK",
          entityType: "Task",
          entityId: task.id,
          details: {
            code: task.code,
            villageCode,
            orgCode: requestedOrgCode,
            grassrootsStatus: GrassrootsReportStatus.SUBMITTED,
          },
          ipAddress: getClientIp(req),
        },
      });

      return task;
    });

    return NextResponse.json(
      {
        task: {
          ...created,
          orgCode: created.creator?.orgCode ?? requestedOrgCode ?? null,
          author: created.creator,
          reviewer: null,
          reactionCount: 0,
          likedByMe: false,
          commentCount: 0,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
