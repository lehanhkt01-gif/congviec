import { NextRequest, NextResponse } from "next/server";
import {
  AccountLayer,
  Complexity,
  HourType,
  LockWindowMode,
  NotificationType,
  Prisma,
  Role,
  TaskStatus,
} from "@prisma/client";
import { formatInTimeZone, fromZonedTime, toZonedTime } from "date-fns-tz";
import { prisma } from "@/lib/auth";
import { assertCommuneAgencyAccess } from "@/lib/auth/grassroots-guard";
import {
  buildTaskWhereScope,
  canAssignTaskToUser,
  RbacError,
  requireRole,
  requireSession,
} from "@/lib/rbac";
import {
  computeResultLockAt,
  validateScheduledDate,
  VN_TIMEZONE,
} from "@/lib/time-guard";
import { ReportPeriod, resolveReportPeriodRange } from "@/lib/kpi-engine";
import { dispatchPushInBackground } from "@/lib/push/web-push";
import { handleApiError } from "@/app/api/_lib/response";

export async function GET(req: NextRequest) {
  try {
    const user = await requireSession();
    assertCommuneAgencyAccess(user);
    const { searchParams } = new URL(req.url);

    const mode = searchParams.get("mode");
    const period = searchParams.get("period") as ReportPeriod | null;
    const status = searchParams.get("status") as TaskStatus | null;
    const assigneeId = searchParams.get("assigneeId");
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const search = searchParams.get("search")?.trim();

    const scopeWhere = buildTaskWhereScope(user);
    const filters: Prisma.TaskWhereInput[] = [
      scopeWhere,
      { taskLayer: AccountLayer.COMMUNE_AGENCY },
    ];

    if (mode === "personal") {
      filters.push({ assigneeId: user.id });
    }

    if (period) {
      const range = resolveReportPeriodRange({
        period,
        customFrom: from ?? undefined,
        customTo: to ?? undefined,
      });
      filters.push({
        scheduledDate: { gte: range.start, lte: range.end },
      });
    } else if (from || to) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (from) dateFilter.gte = new Date(from);
      if (to) dateFilter.lte = new Date(to);
      filters.push({ scheduledDate: dateFilter });
    }

    if (status && Object.values(TaskStatus).includes(status)) {
      filters.push({ status });
    }

    if (assigneeId) {
      filters.push({ assigneeId });
    }

    if (search) {
      filters.push({
        OR: [
          { code: { contains: search, mode: "insensitive" } },
          { title: { contains: search, mode: "insensitive" } },
        ],
      });
    }

    const tasks = await prisma.task.findMany({
      where: { AND: filters },
      include: {
        assignee: {
          select: { id: true, name: true, position: true, role: true },
        },
        creator: {
          select: { id: true, name: true, position: true, role: true },
        },
        approver: {
          select: { id: true, name: true, position: true, role: true },
        },
        catalog: {
          select: { id: true, code: true, title: true },
        },
        evidences: true,
      },
      orderBy: [{ scheduledDate: "desc" }, { createdAt: "desc" }],
    });

    const GROUP_CODE_RE = /^(CV-\d{4}-\d{4}-\d+)-\d+$/;
    const basePrefixes = Array.from(
      new Set(
        tasks
          .map((t) => GROUP_CODE_RE.exec(t.code)?.[1])
          .filter((p): p is string => Boolean(p))
      )
    );

    const groupMap = new Map<
      string,
      Array<{
        taskId: string;
        userId: string;
        name: string;
        status: TaskStatus;
      }>
    >();

    if (basePrefixes.length > 0) {
      const siblings = await prisma.task.findMany({
        where: {
          OR: basePrefixes.map((prefix) => ({
            code: { startsWith: `${prefix}-` },
          })),
        },
        select: {
          id: true,
          code: true,
          assigneeId: true,
          status: true,
          assignee: { select: { id: true, name: true } },
        },
        orderBy: { code: "asc" },
      });

      for (const s of siblings) {
        const prefix = GROUP_CODE_RE.exec(s.code)?.[1];
        if (!prefix) continue;
        const list = groupMap.get(prefix) ?? [];
        list.push({
          taskId: s.id,
          userId: s.assigneeId,
          name: s.assignee?.name ?? "Cán bộ",
          status: s.status,
        });
        groupMap.set(prefix, list);
      }
    }

    const enrichedTasks = tasks.map((t) => {
      const prefix = GROUP_CODE_RE.exec(t.code)?.[1];
      const coAssignees = prefix ? groupMap.get(prefix) ?? [] : [];
      return {
        ...t,
        groupKey: prefix && coAssignees.length > 1 ? prefix : t.id,
        coAssignees: coAssignees.length > 1 ? coAssignees : [],
      };
    });

    return NextResponse.json({ tasks: enrichedTasks });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole([
      Role.EXECUTIVE,
      Role.DEPUTY,
      Role.STAFF,
    ]);
    assertCommuneAgencyAccess(user);
    const body = await req.json();

    const title = typeof body.title === "string" ? body.title.trim() : "";
    const description =
      typeof body.description === "string" ? body.description.trim() : "";
    if (!title) {
      return NextResponse.json(
        { error: "Tiêu đề nhiệm vụ là bắt buộc." },
        { status: 400 }
      );
    }

    const requestedAssigneeId =
      typeof body.assigneeId === "string" && body.assigneeId.trim()
        ? body.assigneeId.trim()
        : user.id;

    const rawAssigneeIds: string[] = Array.isArray(body.assigneeIds)
      ? body.assigneeIds
          .filter((id: unknown): id is string => typeof id === "string" && id.trim().length > 0)
          .map((id: string) => id.trim())
      : [];
    const targetAssigneeIds =
      rawAssigneeIds.length > 0
        ? Array.from(new Set(rawAssigneeIds))
        : [requestedAssigneeId];

    for (const targetId of targetAssigneeIds) {
      const assignee = await prisma.user.findUnique({
        where: { id: targetId },
        select: { id: true, isActive: true, orgCode: true },
      });
      if (!assignee || !assignee.isActive) {
        return NextResponse.json(
          { error: "Người thực hiện không tồn tại hoặc đã bị khóa." },
          { status: 400 }
        );
      }

      if (!canAssignTaskToUser(user, assignee)) {
        throw new RbacError(
          403,
          "Bạn chưa được Thủ trưởng phân quyền thêm/giao việc cho cán bộ này."
        );
      }
    }

    const now = new Date();
    const markAsDone = body.markAsDone === true;
    const scheduledInput = body.scheduledDate ?? now.toISOString();

    let scheduledDate: Date;
    if (markAsDone) {
      const parsed = new Date(scheduledInput);
      if (Number.isNaN(parsed.getTime())) {
        return NextResponse.json(
          { error: "Ngày thực hiện không hợp lệ." },
          { status: 400 }
        );
      }
      scheduledDate = parsed;
    } else {
      scheduledDate = validateScheduledDate(scheduledInput, now);
    }

    const vnDay = toZonedTime(scheduledDate, VN_TIMEZONE);
    const defaultStart = fromZonedTime(
      new Date(vnDay.getFullYear(), vnDay.getMonth(), vnDay.getDate(), 8, 0, 0, 0),
      VN_TIMEZONE
    );
    const defaultDue = fromZonedTime(
      new Date(vnDay.getFullYear(), vnDay.getMonth(), vnDay.getDate(), 17, 0, 0, 0),
      VN_TIMEZONE
    );

    const startAt = body.startAt ? new Date(body.startAt) : defaultStart;
    const dueAt = body.dueAt ? new Date(body.dueAt) : defaultDue;

    if (
      Number.isNaN(startAt.getTime()) ||
      Number.isNaN(dueAt.getTime()) ||
      dueAt.getTime() <= startAt.getTime()
    ) {
      return NextResponse.json(
        { error: "Thời hạn hoàn thành (dueAt) phải sau thời điểm bắt đầu." },
        { status: 400 }
      );
    }

    const modeSetting = await prisma.systemSetting.findUnique({
      where: { key: "LOCK_WINDOW_MODE" },
    });
    const lockMode =
      modeSetting?.value === LockWindowMode.WORKING_DAY
        ? LockWindowMode.WORKING_DAY
        : LockWindowMode.CALENDAR_DAY;

    const resultLockAt = computeResultLockAt(dueAt, lockMode);

    const complexity = Object.values(Complexity).includes(body.complexity)
      ? (body.complexity as Complexity)
      : Complexity.NORMAL;
    const hourType = Object.values(HourType).includes(body.hourType)
      ? (body.hourType as HourType)
      : HourType.PRODUCT;
    const estimatedMinutes = Math.max(
      15,
      Number.isFinite(Number(body.estimatedMinutes))
        ? Number(body.estimatedMinutes)
        : 120
    );

    const actualMinutes =
      markAsDone && Number.isFinite(Number(body.actualMinutes))
        ? Math.max(1, Number(body.actualMinutes))
        : markAsDone
          ? estimatedMinutes
          : null;
    const resultSummary =
      markAsDone
        ? typeof body.resultSummary === "string" && body.resultSummary.trim()
          ? body.resultSummary.trim()
          : description || title
        : null;
    const initialStatus = markAsDone ? TaskStatus.COMPLETED : TaskStatus.SCHEDULED;

    const evidencesInput = Array.isArray(body.evidences)
      ? body.evidences.filter(
          (ev: { fileName?: unknown; fileUrl?: unknown }) =>
            typeof ev?.fileName === "string" && typeof ev?.fileUrl === "string"
        )
      : [];

    const yearStr = formatInTimeZone(now, VN_TIMEZONE, "yyyy");
    const randomSuffix = String(Math.floor(1000 + Math.random() * 9000));
    const timeTail = Date.now().toString().slice(-3);

    const createdTasks = await prisma.$transaction(async (tx) => {
      const results = [];
      for (let i = 0; i < targetAssigneeIds.length; i++) {
        const targetId = targetAssigneeIds[i];
        const code =
          targetAssigneeIds.length === 1
            ? `CV-${yearStr}-${randomSuffix}-${timeTail}`
            : `CV-${yearStr}-${randomSuffix}-${timeTail}-${i + 1}`;

        const task = await tx.task.create({
          data: {
            code,
            title,
            description: description || title,
            catalogId: typeof body.catalogId === "string" ? body.catalogId : null,
            assigneeId: targetId,
            creatorId: user.id,
            scheduledDate,
            startAt,
            dueAt,
            resultLockAt,
            complexity,
            hourType,
            estimatedMinutes,
            status: initialStatus,
            ...(markAsDone
              ? {
                  submittedAt: dueAt,
                  completedAt: dueAt,
                  actualMinutes,
                  resultSummary,
                  overdueMinutes: 0,
                  kpiPenaltyPercent: 0,
                  isDefinitionLocked: true,
                  isResultLocked: true,
                  reviewNote: "Đã hoàn thành khi nhập nhiệm vụ.",
                }
              : {}),
          },
          include: {
            assignee: {
              select: { id: true, name: true, position: true, role: true },
            },
            creator: {
              select: { id: true, name: true, position: true, role: true },
            },
          },
        });

        if (markAsDone && evidencesInput.length > 0) {
          await tx.taskEvidence.createMany({
            data: evidencesInput.map(
              (ev: { fileName: string; fileUrl: string; note?: string }) => ({
                taskId: task.id,
                uploaderId: user.id,
                fileName: ev.fileName,
                fileUrl: ev.fileUrl,
                note: typeof ev.note === "string" ? ev.note : null,
              })
            ),
          });
        }

        await tx.auditLog.create({
          data: {
            actorId: user.id,
            action: markAsDone ? "CREATE_COMPLETED_TASK" : "CREATE_TASK",
            entityType: "Task",
            entityId: task.id,
            details: {
              code: task.code,
              assigneeId: task.assigneeId,
              scheduledDate: task.scheduledDate.toISOString(),
              dueAt: task.dueAt.toISOString(),
              resultLockAt: task.resultLockAt.toISOString(),
              markAsDone,
              status: initialStatus,
            },
          },
        });

        if (task.assigneeId !== user.id) {
          await tx.notification.create({
            data: {
              recipientId: task.assigneeId,
              actorId: user.id,
              type: NotificationType.NEW_TASK,
              taskId: task.id,
              title: "Nhiệm vụ mới được giao",
              body: `${user.name} đã giao nhiệm vụ "${task.title}" (${task.code}).`,
              linkUrl: `/tasks?taskId=${task.id}`,
            },
          });
        }

        results.push(task);
      }
      return results;
    });

    for (const task of createdTasks) {
      if (task.assigneeId !== user.id) {
        dispatchPushInBackground([task.assigneeId], {
          title: "Nhiệm vụ mới được giao",
          body: `${user.name} đã giao nhiệm vụ "${task.title}" (${task.code}).`,
          url: `/tasks?taskId=${task.id}`,
          tag: `new-task-${task.id}`,
        });
      }
    }

    return NextResponse.json(
      {
        task: createdTasks[0],
        tasks: createdTasks,
        count: createdTasks.length,
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
