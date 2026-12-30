import {
  AccountLayer,
  Complexity,
  HourType,
  Prisma,
  Role,
  TaskStatus,
} from "@prisma/client";
import { addDays } from "date-fns";
import { formatInTimeZone, fromZonedTime, toZonedTime } from "date-fns-tz";
import { prisma } from "@/lib/auth";
import { GuardUser, isGrassrootsAccount } from "@/lib/auth/grassroots-guard";
import {
  buildTaskWhereScope,
  canAssignTaskToUser,
  canEditTaskDefinition,
  canSubmitResult,
  isGuest,
  RbacError,
  SessionUser,
} from "@/lib/rbac";
import {
  assertDefinitionEditable,
  assertResultEditable,
  calculateOverdueMinutes,
  formatOverdueLabel,
  formatTaskStatusLabel,
  getVietnamTodayRange,
  TimeGuardError,
  validateScheduledDate,
  VN_TIMEZONE,
} from "@/lib/time-guard";
import {
  calculateUserKpiSummary,
  ReportPeriod,
  resolveReportPeriodRange,
} from "@/lib/kpi-engine";
import { AiToolDeclaration } from "@/lib/ai/client";

export interface PendingAiAction {
  type: "create_task" | "update_task" | "submit_task_result";
  summary: string;
  details: Array<{ label: string; value: string }>;
  payload: Record<string, unknown>;
}

export interface AiToolExecutionResult {
  reply: string;
  pendingAction: PendingAiAction | null;
}

export const WRITE_AI_TOOLS = new Set([
  "create_task",
  "update_task",
  "submit_task_result",
]);

export const AI_TOOL_DECLARATIONS: AiToolDeclaration[] = [
  {
    name: "query_tasks",
    description:
      "Tra cứu công việc hôm nay, công việc quá hạn, công việc tương lai, tiến độ theo cán bộ, tổng hợp điểm KPI theo kỳ, hoặc tra cứu danh mục 38 đầu việc chuẩn (CV-01..CV-38).",
    parameters: {
      type: "object",
      properties: {
        queryType: {
          type: "string",
          description:
            "Loại tra cứu: today (hôm nay), overdue (quá hạn), future (tương lai), progress (tiến độ), kpi (tổng hợp điểm KPI), catalog (38 đầu việc chuẩn), summary (tổng quan).",
          enum: [
            "today",
            "overdue",
            "future",
            "progress",
            "kpi",
            "catalog",
            "summary",
          ],
        },
        period: {
          type: "string",
          description:
            "Kỳ báo cáo cho KPI hoặc tiến độ: DAY, WEEK, MONTH, YEAR, PARTY_15, MTTQ_13, CCB_10.",
          enum: [
            "DAY",
            "WEEK",
            "MONTH",
            "YEAR",
            "PARTY_15",
            "MTTQ_13",
            "CCB_10",
          ],
        },
        assigneeName: {
          type: "string",
          description: "Tên cán bộ cần lọc (nếu có quyền xem toàn cơ quan).",
        },
        catalogCode: {
          type: "string",
          description: "Mã đầu việc chuẩn trong danh mục (ví dụ CV-01..CV-38).",
        },
        search: {
          type: "string",
          description: "Từ khóa tìm kiếm tên nhiệm vụ hoặc đầu việc.",
        },
      },
      required: ["queryType"],
    },
  },
  {
    name: "create_task",
    description:
      "Chuẩn bị tạo hoặc giao nhiệm vụ mới (trả về thẻ xác nhận pendingAction, chưa ghi DB). Chỉ cho phép ngày thực hiện >= hôm nay (UTC+7).",
    parameters: {
      type: "object",
      properties: {
        title: {
          type: "string",
          description: "Tiêu đề ngắn gọn của nhiệm vụ.",
        },
        description: {
          type: "string",
          description: "Mô tả chi tiết nội dung nhiệm vụ.",
        },
        catalogCode: {
          type: "string",
          description: "Mã đầu việc chuẩn (CV-01..CV-38) nếu khớp.",
        },
        assigneeName: {
          type: "string",
          description: "Tên cán bộ thực hiện (mặc định là người đang chat).",
        },
        scheduledDate: {
          type: "string",
          description:
            "Ngày thực hiện: today, tomorrow, day_after_tomorrow, hoặc YYYY-MM-DD (giờ Việt Nam UTC+7).",
        },
        startTime: {
          type: "string",
          description: "Giờ bắt đầu dạng HH:mm (mặc định 08:00).",
        },
        dueTime: {
          type: "string",
          description: "Giờ hạn hoàn thành dạng HH:mm (mặc định 17:00).",
        },
        complexity: {
          type: "string",
          description: "Độ phức tạp: EASY, NORMAL, HARD.",
          enum: ["EASY", "NORMAL", "HARD"],
        },
        hourType: {
          type: "string",
          description: "Loại giờ: PRODUCT (sản phẩm) hoặc MEETING (hội họp).",
          enum: ["PRODUCT", "MEETING"],
        },
        estimatedMinutes: {
          type: "number",
          description: "Thời gian dự kiến (phút), tối thiểu 15.",
        },
      },
      required: ["title"],
    },
  },
  {
    name: "update_task",
    description:
      "Chuẩn bị sửa thông tin gốc của nhiệm vụ theo mã hoặc tên (trả về pendingAction, chưa ghi DB). Sẽ bị chặn 403 nếu đã quá hạn dueAt.",
    parameters: {
      type: "object",
      properties: {
        taskCode: {
          type: "string",
          description: "Mã nhiệm vụ (ví dụ CV-2026-1234-567).",
        },
        taskQuery: {
          type: "string",
          description: "Tên hoặc từ khóa tìm nhiệm vụ nếu không có mã.",
        },
        title: {
          type: "string",
          description: "Tiêu đề mới (nếu thay đổi).",
        },
        description: {
          type: "string",
          description: "Mô tả mới (nếu thay đổi).",
        },
        scheduledDate: {
          type: "string",
          description: "Ngày thực hiện mới (today, tomorrow, YYYY-MM-DD).",
        },
        dueTime: {
          type: "string",
          description: "Giờ hạn hoàn thành mới dạng HH:mm.",
        },
        complexity: {
          type: "string",
          description: "Độ phức tạp mới: EASY, NORMAL, HARD.",
          enum: ["EASY", "NORMAL", "HARD"],
        },
        hourType: {
          type: "string",
          description: "Loại giờ mới: PRODUCT hoặc MEETING.",
          enum: ["PRODUCT", "MEETING"],
        },
        estimatedMinutes: {
          type: "number",
          description: "Số phút dự kiến mới.",
        },
      },
    },
  },
  {
    name: "submit_task_result",
    description:
      "Chuẩn bị nộp kết quả thực hiện nhiệm vụ theo mã hoặc tên (trả về pendingAction, chưa ghi DB). Bị chặn 403 nếu đã quá hạn chốt kết quả T+1 (resultLockAt).",
    parameters: {
      type: "object",
      properties: {
        taskCode: {
          type: "string",
          description: "Mã nhiệm vụ cần nộp kết quả.",
        },
        taskQuery: {
          type: "string",
          description: "Tên hoặc từ khóa nhiệm vụ nếu không có mã.",
        },
        resultSummary: {
          type: "string",
          description: "Tóm tắt kết quả đã thực hiện.",
        },
        actualMinutes: {
          type: "number",
          description: "Số phút thực tế đã thực hiện.",
        },
      },
      required: ["resultSummary"],
    },
  },
];

export function getAiToolDeclarations(role: Role): AiToolDeclaration[] {
  if (role === Role.GUEST) {
    return AI_TOOL_DECLARATIONS.filter((t) => !WRITE_AI_TOOLS.has(t.name));
  }
  return AI_TOOL_DECLARATIONS;
}

function parseVnDateInput(raw: unknown, now: Date): Date {
  const vnNow = toZonedTime(now, VN_TIMEZONE);
  const baseToday = new Date(
    vnNow.getFullYear(),
    vnNow.getMonth(),
    vnNow.getDate(),
    0,
    0,
    0,
    0
  );

  if (typeof raw !== "string" || !raw.trim() || raw.trim().toLowerCase() === "today") {
    return fromZonedTime(baseToday, VN_TIMEZONE);
  }

  const trimmed = raw.trim().toLowerCase();
  if (trimmed === "tomorrow") {
    return fromZonedTime(addDays(baseToday, 1), VN_TIMEZONE);
  }
  if (trimmed === "day_after_tomorrow") {
    return fromZonedTime(addDays(baseToday, 2), VN_TIMEZONE);
  }

  const dmy = trimmed.match(/^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}))?$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]) - 1;
    const year = dmy[3] ? Number(dmy[3]) : vnNow.getFullYear();
    return fromZonedTime(new Date(year, month, day, 0, 0, 0, 0), VN_TIMEZONE);
  }

  const ymd = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymd) {
    const year = Number(ymd[1]);
    const month = Number(ymd[2]) - 1;
    const day = Number(ymd[3]);
    return fromZonedTime(new Date(year, month, day, 0, 0, 0, 0), VN_TIMEZONE);
  }

  return new Date(raw.trim());
}

function buildVnTimeOnDate(
  dateUtc: Date,
  timeStr: unknown,
  defaultHour: number,
  defaultMinute: number
): Date {
  const vnDate = toZonedTime(dateUtc, VN_TIMEZONE);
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
    new Date(
      vnDate.getFullYear(),
      vnDate.getMonth(),
      vnDate.getDate(),
      hour,
      minute,
      0,
      0
    ),
    VN_TIMEZONE
  );
}

function formatVnDate(date: Date): string {
  return formatInTimeZone(date, VN_TIMEZONE, "dd/MM/yyyy");
}

function formatVnDateTime(date: Date): string {
  return formatInTimeZone(date, VN_TIMEZONE, "dd/MM/yyyy HH:mm");
}

function complexityLabel(c: Complexity): string {
  if (c === Complexity.HARD) return "Khó (1.5x)";
  if (c === Complexity.EASY) return "Dễ (1.0x)";
  return "Trung bình (1.2x)";
}

function hourTypeLabel(h: HourType): string {
  return h === HourType.MEETING ? "Giờ họp (0.6x)" : "Giờ sản phẩm (1.0x)";
}

async function resolveAiGuardUser(user: SessionUser): Promise<GuardUser> {
  if (!isGrassrootsAccount(user)) {
    return {
      id: user.id,
      role: user.role,
      accountLayer: AccountLayer.COMMUNE_AGENCY,
      orgCode: user.orgCode ?? "MTTQ",
      villageCode: null,
    };
  }
  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { accountLayer: true, orgCode: true, villageCode: true },
  });
  return {
    id: user.id,
    role: user.role,
    accountLayer: dbUser?.accountLayer ?? AccountLayer.GRASSROOTS_VILLAGE,
    orgCode: dbUser?.orgCode ?? user.orgCode ?? null,
    villageCode: dbUser?.villageCode ?? null,
  };
}

function buildAiTaskScope(user: SessionUser, guardUser: GuardUser): Prisma.TaskWhereInput {
  if (isGrassrootsAccount(guardUser)) {
    const branches: Prisma.TaskWhereInput[] = [];
    if (guardUser.villageCode) {
      branches.push({ villageCode: guardUser.villageCode });
    }
    if (guardUser.orgCode) {
      branches.push({
        OR: [
          { assignee: { orgCode: guardUser.orgCode } },
          { creator: { orgCode: guardUser.orgCode } },
        ],
      });
    }
    return {
      AND: [
        { taskLayer: AccountLayer.GRASSROOTS_VILLAGE },
        branches.length > 0 ? { OR: branches } : { id: "__none__" },
      ],
    };
  }

  return {
    AND: [buildTaskWhereScope(user), { taskLayer: AccountLayer.COMMUNE_AGENCY }],
  };
}

async function handleQueryTasks(
  user: SessionUser,
  args: Record<string, unknown>
): Promise<AiToolExecutionResult> {
  const guardUser = await resolveAiGuardUser(user);
  const isGrassroots = isGrassrootsAccount(guardUser);
  const queryType =
    typeof args.queryType === "string" ? args.queryType.toLowerCase() : "summary";
  const search = typeof args.search === "string" ? args.search.trim() : "";
  const catalogCode =
    typeof args.catalogCode === "string"
      ? args.catalogCode.trim().toUpperCase()
      : "";
  const assigneeName =
    typeof args.assigneeName === "string" ? args.assigneeName.trim() : "";
  const now = new Date();

  if (isGrassroots && (queryType === "catalog" || catalogCode)) {
    return {
      reply:
        "Danh mục đầu việc chuẩn CV-01..CV-38 chỉ áp dụng cho khối cơ quan xã, không áp dụng cho tầng cơ sở thôn/buôn.",
      pendingAction: null,
    };
  }

  if (isGrassroots && queryType === "kpi") {
    return {
      reply:
        "Tài khoản cơ sở thôn/buôn hoạt động theo chế độ báo cáo linh hoạt 2 trục (thôn/buôn & khối), không áp dụng chấm điểm KPI 100 điểm.",
      pendingAction: null,
    };
  }

  // 1. Catalog lookup (CV-01..CV-38)
  if (queryType === "catalog" || catalogCode) {
    const where: Prisma.TaskCatalogWhereInput = { isActive: true };
    if (catalogCode) {
      where.code = { equals: catalogCode, mode: "insensitive" };
    } else if (search) {
      where.OR = [
        { code: { contains: search, mode: "insensitive" } },
        { title: { contains: search, mode: "insensitive" } },
      ];
    }

    const items = await prisma.taskCatalog.findMany({
      where,
      select: {
        code: true,
        title: true,
        defaultComplexity: true,
        defaultHourType: true,
        estimatedMinutes: true,
        standardHours: true,
      },
      orderBy: { code: "asc" },
      take: 10,
    });

    if (items.length === 0) {
      return {
        reply: "Không tìm thấy đầu việc chuẩn nào phù hợp trong danh mục CV-01..CV-38.",
        pendingAction: null,
      };
    }

    const lines = items.map(
      (c) =>
        `- ${c.code}: ${c.title} (${complexityLabel(c.defaultComplexity)}, ${c.estimatedMinutes} phút)`
    );
    return {
      reply: `Danh mục đầu việc chuẩn (${items.length} kết quả):\n${lines.join("\n")}`,
      pendingAction: null,
    };
  }

  const scopeWhere = buildAiTaskScope(user, guardUser);
  const filters: Prisma.TaskWhereInput[] = [scopeWhere];

  if (
    !isGrassroots &&
    assigneeName &&
    (user.role === Role.EXECUTIVE ||
      user.role === Role.DEPUTY ||
      user.role === Role.GUEST)
  ) {
    filters.push({
      assignee: { name: { contains: assigneeName, mode: "insensitive" } },
    });
  }

  if (search) {
    filters.push({
      OR: [
        { code: { contains: search, mode: "insensitive" } },
        { title: { contains: search, mode: "insensitive" } },
      ],
    });
  }

  // 2. KPI summary
  if (queryType === "kpi") {
    const period = (
      typeof args.period === "string" ? args.period : "MONTH"
    ) as ReportPeriod;
    const range = resolveReportPeriodRange({ period, referenceDate: now });

    const kpiFilters: Prisma.TaskWhereInput[] = [
      ...filters,
      { scheduledDate: { gte: range.start, lte: range.end } },
    ];

    if (user.role === Role.STAFF && !assigneeName) {
      kpiFilters.push({ assigneeId: user.id });
    }

    const tasks = await prisma.task.findMany({
      where: { AND: kpiFilters },
      select: {
        id: true,
        assigneeId: true,
        status: true,
        complexity: true,
        hourType: true,
        estimatedMinutes: true,
        actualMinutes: true,
        overdueMinutes: true,
        kpiPenaltyPercent: true,
      },
    });

    const summary = calculateUserKpiSummary(user.id, tasks);
    const totalHours = (summary.totalActualMinutes / 60).toFixed(1);

    return {
      reply: [
        `Tổng hợp KPI (${range.label}):`,
        `- Tổng số việc: ${summary.totalTasks} (Đúng hạn: ${summary.completedOnTime}, Hoàn thành quá hạn: ${summary.completedOverdue}, Không hoàn thành: ${summary.incompleteOverdue}, Đang xử lý: ${summary.inProgressOrPending})`,
        `- Điểm KPI: ${summary.kpiScore}/100 (${summary.earnedPoints}/${summary.maxPoints} điểm)`,
        `- Xếp loại: ${summary.classification}`,
        `- Tổng thời lượng: ${totalHours} giờ`,
      ].join("\n"),
      pendingAction: null,
    };
  }

  // 3. Overdue tasks
  if (queryType === "overdue") {
    const tasks = await prisma.task.findMany({
      where: {
        AND: [
          ...filters,
          {
            OR: [
              { status: TaskStatus.INCOMPLETE_OVERDUE },
              { status: TaskStatus.COMPLETED_OVERDUE },
              {
                dueAt: { lt: now },
                status: {
                  in: [
                    TaskStatus.SCHEDULED,
                    TaskStatus.IN_PROGRESS,
                    TaskStatus.RETURNED,
                  ],
                },
              },
            ],
          },
        ],
      },
      select: {
        code: true,
        title: true,
        status: true,
        dueAt: true,
        overdueMinutes: true,
        assignee: { select: { name: true } },
      },
      orderBy: { dueAt: "asc" },
      take: 10,
    });

    if (tasks.length === 0) {
      return {
        reply: "Hiện tại không có nhiệm vụ nào quá hạn trong phạm vi của bạn.",
        pendingAction: null,
      };
    }

    const lines = tasks.map((t) => {
      const mins =
        t.overdueMinutes > 0
          ? t.overdueMinutes
          : calculateOverdueMinutes(t.dueAt, now, 0);
      const label =
        t.status === TaskStatus.COMPLETED_OVERDUE ||
        t.status === TaskStatus.INCOMPLETE_OVERDUE
          ? formatTaskStatusLabel(t.status, mins)
          : formatOverdueLabel(mins);
      return `- [${t.code}] ${t.title} (${t.assignee.name}) — ${label}`;
    });

    return {
      reply: `Có ${tasks.length} nhiệm vụ quá hạn:\n${lines.join("\n")}`,
      pendingAction: null,
    };
  }

  // 4. Today / Future / Progress / Summary
  const { startOfDay, endOfDay } = getVietnamTodayRange(now);
  if (queryType === "today") {
    filters.push({ scheduledDate: { gte: startOfDay, lte: endOfDay } });
  } else if (queryType === "future") {
    filters.push({ scheduledDate: { gt: endOfDay } });
  }

  const tasks = await prisma.task.findMany({
    where: { AND: filters },
    select: {
      code: true,
      title: true,
      status: true,
      scheduledDate: true,
      dueAt: true,
      overdueMinutes: true,
      assignee: { select: { name: true } },
    },
    orderBy: [{ scheduledDate: "asc" }, { dueAt: "asc" }],
    take: 12,
  });

  if (tasks.length === 0) {
    const emptyMsg =
      queryType === "today"
        ? `Hôm nay (${formatVnDate(now)}) chưa có nhiệm vụ nào được lên lịch.`
        : queryType === "future"
          ? "Chưa có nhiệm vụ nào được lên lịch cho các ngày tới."
          : "Không tìm thấy nhiệm vụ nào phù hợp.";
    return { reply: emptyMsg, pendingAction: null };
  }

  const lines = tasks.map(
    (t) =>
      `- [${t.code}] ${t.title} (${t.assignee.name}, ${formatVnDate(t.scheduledDate)}) — ${formatTaskStatusLabel(t.status, t.overdueMinutes)}`
  );

  const header =
    queryType === "today"
      ? `Công việc hôm nay (${formatVnDate(now)}):`
      : queryType === "future"
        ? "Công việc sắp tới:"
        : `Danh sách công việc (${tasks.length} mục gần nhất):`;

  return {
    reply: `${header}\n${lines.join("\n")}`,
    pendingAction: null,
  };
}

async function handleCreateTaskTool(
  user: SessionUser,
  args: Record<string, unknown>
): Promise<AiToolExecutionResult> {
  if (isGuest(user)) {
    throw new RbacError(
      403,
      "Tài khoản Khách (GUEST) chỉ có quyền xem, không thể tạo nhiệm vụ."
    );
  }

  const guardUser = await resolveAiGuardUser(user);
  const isGrassroots = isGrassrootsAccount(guardUser);
  const now = new Date();
  let title = typeof args.title === "string" ? args.title.trim() : "";
  const description =
    typeof args.description === "string" ? args.description.trim() : "";
  const catalogCode =
    typeof args.catalogCode === "string"
      ? args.catalogCode.trim().toUpperCase()
      : "";

  // Match TaskCatalog if catalogCode or title matches
  const matchedCatalog = catalogCode
    ? await prisma.taskCatalog.findFirst({
        where: { code: { equals: catalogCode, mode: "insensitive" }, isActive: true },
        select: {
          id: true,
          code: true,
          title: true,
          defaultComplexity: true,
          defaultHourType: true,
          estimatedMinutes: true,
        },
      })
    : title
      ? await prisma.taskCatalog.findFirst({
          where: {
            isActive: true,
            title: { contains: title.slice(0, 40), mode: "insensitive" },
          },
          select: {
            id: true,
            code: true,
            title: true,
            defaultComplexity: true,
            defaultHourType: true,
            estimatedMinutes: true,
          },
        })
      : null;

  if (!title && matchedCatalog) {
    title = matchedCatalog.title;
  }
  if (!title) {
    return {
      reply: "Vui lòng cho biết tên hoặc nội dung nhiệm vụ cần tạo.",
      pendingAction: null,
    };
  }

  // Resolve assignee
  let targetUser: { id: string; name: string; orgCode: string } = {
    id: user.id,
    name: user.name,
    orgCode: user.orgCode ?? "MTTQ",
  };

  if (!isGrassroots && typeof args.assigneeName === "string" && args.assigneeName.trim()) {
    const found = await prisma.user.findFirst({
      where: {
        isActive: true,
        deletedAt: null,
        accountLayer: AccountLayer.COMMUNE_AGENCY,
        name: { contains: args.assigneeName.trim(), mode: "insensitive" },
      },
      select: { id: true, name: true, orgCode: true },
    });
    if (!found) {
      return {
        reply: `Không tìm thấy cán bộ "${args.assigneeName.trim()}" đang hoạt động trong hệ thống.`,
        pendingAction: null,
      };
    }
    targetUser = found;
  }

  if (!canAssignTaskToUser(user, targetUser)) {
    throw new RbacError(
      403,
      "Bạn không có quyền tạo hoặc giao nhiệm vụ cho cán bộ này."
    );
  }

  const parsedDate = parseVnDateInput(args.scheduledDate ?? "today", now);
  const scheduledDate = validateScheduledDate(parsedDate, now);
  const startAt = buildVnTimeOnDate(scheduledDate, args.startTime, 8, 0);
  const dueAt = buildVnTimeOnDate(scheduledDate, args.dueTime, 17, 0);

  if (dueAt.getTime() <= startAt.getTime()) {
    throw new TimeGuardError(
      400,
      "Thời hạn hoàn thành (dueAt) phải sau thời điểm bắt đầu."
    );
  }

  const complexity = Object.values(Complexity).includes(args.complexity as Complexity)
    ? (args.complexity as Complexity)
    : matchedCatalog?.defaultComplexity ?? Complexity.NORMAL;

  const hourType = Object.values(HourType).includes(args.hourType as HourType)
    ? (args.hourType as HourType)
    : matchedCatalog?.defaultHourType ?? HourType.PRODUCT;

  const rawMinutes = Number(args.estimatedMinutes);
  const estimatedMinutes =
    Number.isFinite(rawMinutes) && rawMinutes >= 15
      ? Math.round(rawMinutes)
      : matchedCatalog?.estimatedMinutes ?? 120;

  const pendingAction: PendingAiAction = {
    type: "create_task",
    summary: `Tạo nhiệm vụ "${title}" cho ${targetUser.name}`,
    details: [
      { label: "Tiêu đề", value: title },
      ...(matchedCatalog
        ? [{ label: "Đầu việc chuẩn", value: `${matchedCatalog.code} - ${matchedCatalog.title}` }]
        : []),
      { label: "Người thực hiện", value: targetUser.name },
      { label: "Ngày thực hiện", value: formatVnDate(scheduledDate) },
      {
        label: "Thời gian",
        value: `${formatInTimeZone(startAt, VN_TIMEZONE, "HH:mm")} - ${formatInTimeZone(dueAt, VN_TIMEZONE, "HH:mm")} (UTC+7)`,
      },
      { label: "Độ phức tạp", value: complexityLabel(complexity) },
      { label: "Loại giờ", value: hourTypeLabel(hourType) },
      { label: "Dự kiến", value: `${estimatedMinutes} phút` },
    ],
    payload: {
      title,
      description: description || title,
      catalogId: matchedCatalog?.id ?? null,
      assigneeId: targetUser.id,
      scheduledDate: scheduledDate.toISOString(),
      startAt: startAt.toISOString(),
      dueAt: dueAt.toISOString(),
      complexity,
      hourType,
      estimatedMinutes,
      ...(isGrassroots
        ? {
            taskLayer: AccountLayer.GRASSROOTS_VILLAGE,
            villageCode: guardUser.villageCode,
          }
        : {}),
    },
  };

  return {
    reply: "Đã chuẩn bị thông tin nhiệm vụ mới. Vui lòng kiểm tra và bấm Xác nhận để lưu.",
    pendingAction,
  };
}

async function findScopedTask(
  user: SessionUser,
  taskCode?: string,
  taskQuery?: string
) {
  const guardUser = await resolveAiGuardUser(user);
  const scopeWhere = buildAiTaskScope(user, guardUser);
  const filters: Prisma.TaskWhereInput[] = [scopeWhere];

  if (taskCode) {
    filters.push({ code: { equals: taskCode.trim(), mode: "insensitive" } });
  } else if (taskQuery) {
    filters.push({
      OR: [
        { code: { contains: taskQuery.trim(), mode: "insensitive" } },
        { title: { contains: taskQuery.trim(), mode: "insensitive" } },
      ],
    });
  } else {
    // Default to user's most recent active task
    filters.push({
      assigneeId: user.id,
      status: {
        in: [TaskStatus.SCHEDULED, TaskStatus.IN_PROGRESS, TaskStatus.RETURNED],
      },
    });
  }

  return prisma.task.findFirst({
    where: { AND: filters },
    include: {
      assignee: { select: { id: true, name: true, orgCode: true } },
    },
    orderBy: [{ scheduledDate: "desc" }, { createdAt: "desc" }],
  });
}

async function handleUpdateTaskTool(
  user: SessionUser,
  args: Record<string, unknown>
): Promise<AiToolExecutionResult> {
  if (isGuest(user)) {
    throw new RbacError(
      403,
      "Tài khoản Khách (GUEST) chỉ có quyền xem, không thể sửa nhiệm vụ."
    );
  }

  const taskCode = typeof args.taskCode === "string" ? args.taskCode : undefined;
  const taskQuery = typeof args.taskQuery === "string" ? args.taskQuery : undefined;
  const existing = await findScopedTask(user, taskCode, taskQuery);

  if (!existing) {
    return {
      reply: "Không tìm thấy nhiệm vụ phù hợp trong phạm vi quyền của bạn.",
      pendingAction: null,
    };
  }

  const now = new Date();
  const within24h =
    existing.createdAt instanceof Date &&
    now.getTime() - existing.createdAt.getTime() <= 24 * 60 * 60 * 1000;

  if (
    !canEditTaskDefinition(user, {
      ...existing,
      within24h,
      assigneeOrgCode: existing.assignee?.orgCode ?? null,
    })
  ) {
    throw new RbacError(
      403,
      "Bạn không có quyền sửa thông tin gốc của nhiệm vụ này."
    );
  }

  // Hard time-guard: 403 immediately if now() > dueAt
  assertDefinitionEditable(existing, now);

  const nextScheduledDate = args.scheduledDate
    ? validateScheduledDate(parseVnDateInput(args.scheduledDate, now), now)
    : existing.scheduledDate;

  const nextStartAt = args.scheduledDate
    ? buildVnTimeOnDate(nextScheduledDate, undefined, 8, 0)
    : existing.startAt;

  const nextDueAt =
    args.dueTime || args.scheduledDate
      ? buildVnTimeOnDate(
          nextScheduledDate,
          args.dueTime,
          toZonedTime(existing.dueAt, VN_TIMEZONE).getHours(),
          toZonedTime(existing.dueAt, VN_TIMEZONE).getMinutes()
        )
      : existing.dueAt;

  if (nextDueAt.getTime() <= nextStartAt.getTime()) {
    throw new TimeGuardError(
      400,
      "Thời hạn hoàn thành phải sau thời điểm bắt đầu."
    );
  }

  const nextTitle =
    typeof args.title === "string" && args.title.trim()
      ? args.title.trim()
      : existing.title;
  const nextDescription =
    typeof args.description === "string" && args.description.trim()
      ? args.description.trim()
      : existing.description;
  const nextComplexity = Object.values(Complexity).includes(
    args.complexity as Complexity
  )
    ? (args.complexity as Complexity)
    : existing.complexity;
  const nextHourType = Object.values(HourType).includes(args.hourType as HourType)
    ? (args.hourType as HourType)
    : existing.hourType;
  const rawMinutes = Number(args.estimatedMinutes);
  const nextEstimatedMinutes =
    Number.isFinite(rawMinutes) && rawMinutes >= 15
      ? Math.round(rawMinutes)
      : existing.estimatedMinutes;

  const pendingAction: PendingAiAction = {
    type: "update_task",
    summary: `Cập nhật nhiệm vụ [${existing.code}] ${nextTitle}`,
    details: [
      { label: "Mã nhiệm vụ", value: existing.code },
      { label: "Tiêu đề", value: nextTitle },
      { label: "Ngày thực hiện", value: formatVnDate(nextScheduledDate) },
      { label: "Hạn hoàn thành", value: formatVnDateTime(nextDueAt) },
      { label: "Độ phức tạp", value: complexityLabel(nextComplexity) },
      { label: "Loại giờ", value: hourTypeLabel(nextHourType) },
      { label: "Dự kiến", value: `${nextEstimatedMinutes} phút` },
    ],
    payload: {
      taskId: existing.id,
      code: existing.code,
      title: nextTitle,
      description: nextDescription,
      scheduledDate: nextScheduledDate.toISOString(),
      startAt: nextStartAt.toISOString(),
      dueAt: nextDueAt.toISOString(),
      complexity: nextComplexity,
      hourType: nextHourType,
      estimatedMinutes: nextEstimatedMinutes,
    },
  };

  return {
    reply: `Đã chuẩn bị cập nhật cho nhiệm vụ [${existing.code}]. Bấm Xác nhận để áp dụng.`,
    pendingAction,
  };
}

async function handleSubmitTaskResultTool(
  user: SessionUser,
  args: Record<string, unknown>
): Promise<AiToolExecutionResult> {
  if (isGuest(user)) {
    throw new RbacError(
      403,
      "Tài khoản Khách (GUEST) chỉ có quyền xem, không thể nộp kết quả."
    );
  }

  const taskCode = typeof args.taskCode === "string" ? args.taskCode : undefined;
  const taskQuery = typeof args.taskQuery === "string" ? args.taskQuery : undefined;
  const task = await findScopedTask(user, taskCode, taskQuery);

  if (!task) {
    return {
      reply: "Không tìm thấy nhiệm vụ đang thực hiện nào phù hợp để nộp kết quả.",
      pendingAction: null,
    };
  }

  if (!canSubmitResult(user, task)) {
    throw new RbacError(
      403,
      "Bạn không có quyền nộp kết quả cho nhiệm vụ này."
    );
  }

  const now = new Date();
  // Hard time-guard: 403 immediately if now() > resultLockAt
  assertResultEditable(task, now);

  const resultSummary =
    typeof args.resultSummary === "string" && args.resultSummary.trim()
      ? args.resultSummary.trim()
      : "Đã hoàn thành nhiệm vụ theo đúng kế hoạch.";

  const rawActual = Number(args.actualMinutes);
  const actualMinutes =
    Number.isFinite(rawActual) && rawActual >= 1
      ? Math.round(rawActual)
      : task.estimatedMinutes;

  const pendingAction: PendingAiAction = {
    type: "submit_task_result",
    summary: `Nộp kết quả nhiệm vụ [${task.code}] ${task.title}`,
    details: [
      { label: "Mã nhiệm vụ", value: task.code },
      { label: "Nhiệm vụ", value: task.title },
      { label: "Kết quả thực hiện", value: resultSummary },
      { label: "Thời gian thực tế", value: `${actualMinutes} phút` },
      { label: "Hạn chốt T+1", value: formatVnDateTime(task.resultLockAt) },
    ],
    payload: {
      taskId: task.id,
      code: task.code,
      resultSummary,
      actualMinutes,
    },
  };

  return {
    reply: `Đã chuẩn bị hồ sơ nộp kết quả cho [${task.code}]. Vui lòng bấm Xác nhận để gửi.`,
    pendingAction,
  };
}

export async function executeAiToolCall(
  user: SessionUser,
  toolName: string,
  args: Record<string, unknown>
): Promise<AiToolExecutionResult> {
  switch (toolName) {
    case "query_tasks":
      return handleQueryTasks(user, args);
    case "create_task":
      return handleCreateTaskTool(user, args);
    case "update_task":
      return handleUpdateTaskTool(user, args);
    case "submit_task_result":
      return handleSubmitTaskResultTool(user, args);
    default:
      return {
        reply: "Yêu cầu không khớp với công cụ nghiệp vụ nào được hỗ trợ.",
        pendingAction: null,
      };
  }
}
