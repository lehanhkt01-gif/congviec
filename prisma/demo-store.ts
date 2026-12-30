import {
  Complexity,
  HourType,
  LockWindowMode,
  Role,
  TaskStatus,
} from "@prisma/client";
import bcrypt from "bcryptjs";

function vnDateAt(dayOffset: number, hour: number, minute: number, second = 0): Date {
  const now = new Date();
  const vnOffsetMs = 7 * 60 * 60 * 1000;
  const vnNow = new Date(now.getTime() + vnOffsetMs);
  const year = vnNow.getUTCFullYear();
  const month = vnNow.getUTCMonth();
  const day = vnNow.getUTCDate() + dayOffset;
  const utcMs = Date.UTC(year, month, day, hour, minute, second, 0) - vnOffsetMs;
  return new Date(utcMs);
}

const DEMO_PASSWORD_HASH = bcrypt.hashSync("EaSup@2026", 6);

type DemoUser = {
  id: string;
  email: string;
  name: string;
  position: string;
  role: Role;
  vtvlCode: string | null;
  orgCode: string;
  weeklyHoursQuota: number;
  keycloakId: string | null;
  passwordHash: string | null;
  isActive: boolean;
  mustChangePassword: boolean;
  permissions: Record<string, unknown> | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

const demoUsers: DemoUser[] = [
  {
    id: "user-exec-1",
    email: "lehanhkt01@gmail.com",
    name: "Lê Hồng Hạnh",
    position: "Ủy viên BTV Đảng ủy, Chủ tịch Ủy ban MTTQ Việt Nam xã",
    role: Role.EXECUTIVE,
    vtvlCode: "A15.131.04.LD.01",
    orgCode: "MTTQ",
    weeklyHoursQuota: 40,
    keycloakId: null,
    passwordHash: DEMO_PASSWORD_HASH,
    isActive: true,
    mustChangePassword: true,
    permissions: null,
    deletedAt: null,
    createdAt: vnDateAt(-30, 8, 0),
    updatedAt: vnDateAt(-1, 8, 0),
  },
  {
    id: "user-dep-1",
    email: "nguyenthimien3@gmail.com",
    name: "Nguyễn Thị Miên",
    position:
      "Đảng ủy viên, Phó Chủ tịch Thường trực UBMTTQ xã, Chủ tịch Hội Nông dân xã",
    role: Role.DEPUTY,
    vtvlCode: "A15.131.04.LD.04",
    orgCode: "HOI_NONG_DAN",
    weeklyHoursQuota: 40,
    keycloakId: null,
    passwordHash: DEMO_PASSWORD_HASH,
    isActive: true,
    mustChangePassword: true,
    permissions: {
      scope: "ALL",
      canApprove: true,
      canExportReport: true,
      canAssignAll: true,
    },
    deletedAt: null,
    createdAt: vnDateAt(-30, 8, 0),
    updatedAt: vnDateAt(-1, 8, 0),
  },
  {
    id: "user-dep-2",
    email: "bunmisiu@gmail.com",
    name: "H' Bun Mi Siu",
    position: "Đảng ủy viên, Phó Chủ tịch UBMTTQ xã, Chủ tịch Hội LHPN xã",
    role: Role.DEPUTY,
    vtvlCode: "A15.131.04.LD.03",
    orgCode: "HOI_PHU_NU",
    weeklyHoursQuota: 40,
    keycloakId: null,
    passwordHash: DEMO_PASSWORD_HASH,
    isActive: true,
    mustChangePassword: true,
    permissions: {
      scope: "ORG",
      canApprove: true,
      canExportReport: true,
      canAssignAll: false,
    },
    deletedAt: null,
    createdAt: vnDateAt(-30, 8, 0),
    updatedAt: vnDateAt(-1, 8, 0),
  },
  {
    id: "user-dep-3",
    email: "dangvantinht@gmail.com",
    name: "Đặng Văn Tình",
    position:
      "Đảng ủy viên, Phó Chủ tịch UBMTTQ xã, Bí thư Đoàn TNCS Hồ Chí Minh xã",
    role: Role.DEPUTY,
    vtvlCode: "A15.131.04.LD.06",
    orgCode: "DOAN_THANH_NIEN",
    weeklyHoursQuota: 40,
    keycloakId: null,
    passwordHash: DEMO_PASSWORD_HASH,
    isActive: true,
    mustChangePassword: true,
    permissions: {
      scope: "ORG",
      canApprove: true,
      canExportReport: true,
      canAssignAll: false,
    },
    deletedAt: null,
    createdAt: vnDateAt(-30, 8, 0),
    updatedAt: vnDateAt(-1, 8, 0),
  },
  {
    id: "user-dep-4",
    email: "trunghieuktkt@gmail.com",
    name: "Đặng Trung Hiếu",
    position:
      "Đảng ủy viên, Phó Chủ tịch UBMTTQ xã, Chủ tịch Hội Cựu chiến binh xã",
    role: Role.DEPUTY,
    vtvlCode: "A15.131.04.LD.05",
    orgCode: "HOI_CCB",
    weeklyHoursQuota: 40,
    keycloakId: null,
    passwordHash: DEMO_PASSWORD_HASH,
    isActive: true,
    mustChangePassword: true,
    permissions: {
      scope: "ORG",
      canApprove: true,
      canExportReport: true,
      canAssignAll: false,
    },
    deletedAt: null,
    createdAt: vnDateAt(-30, 8, 0),
    updatedAt: vnDateAt(-1, 8, 0),
  },
  {
    id: "user-staff-1",
    email: "quachtuandctdv@gmail.com",
    name: "Quách Minh Tuấn",
    position: "Chuyên viên Cơ quan Ủy ban MTTQ Việt Nam xã",
    role: Role.STAFF,
    vtvlCode: "A15.131.04.CM.01",
    orgCode: "MTTQ",
    weeklyHoursQuota: 40,
    keycloakId: null,
    passwordHash: DEMO_PASSWORD_HASH,
    isActive: true,
    mustChangePassword: true,
    permissions: null,
    deletedAt: null,
    createdAt: vnDateAt(-30, 8, 0),
    updatedAt: vnDateAt(-1, 8, 0),
  },
  {
    id: "user-staff-2",
    email: "huuchien22383@gmail.com",
    name: "Hà Văn Chiến",
    position: "Chuyên viên Cơ quan Ủy ban MTTQ Việt Nam xã",
    role: Role.STAFF,
    vtvlCode: "A15.131.04.CM.03",
    orgCode: "MTTQ",
    weeklyHoursQuota: 40,
    keycloakId: null,
    passwordHash: DEMO_PASSWORD_HASH,
    isActive: true,
    mustChangePassword: true,
    permissions: null,
    deletedAt: null,
    createdAt: vnDateAt(-30, 8, 0),
    updatedAt: vnDateAt(-1, 8, 0),
  },
  {
    id: "user-staff-3",
    email: "ngohongxuan81@gmail.com",
    name: "Ngô Thị Hồng Xuân",
    position: "Chuyên viên Cơ quan Ủy ban MTTQ Việt Nam xã",
    role: Role.STAFF,
    vtvlCode: "A15.131.04.CM.04",
    orgCode: "MTTQ",
    weeklyHoursQuota: 40,
    keycloakId: null,
    passwordHash: DEMO_PASSWORD_HASH,
    isActive: true,
    mustChangePassword: true,
    permissions: null,
    deletedAt: null,
    createdAt: vnDateAt(-30, 8, 0),
    updatedAt: vnDateAt(-1, 8, 0),
  },
  {
    id: "user-staff-4",
    email: "cuong0989249086@gmail.com",
    name: "Lê Xuân Cường",
    position:
      "Chuyên viên Cơ quan Ủy ban MTTQ Việt Nam xã, Phó Chủ tịch Hội Nông dân xã",
    role: Role.STAFF,
    vtvlCode: "A15.131.04.CM.02",
    orgCode: "HOI_NONG_DAN",
    weeklyHoursQuota: 40,
    keycloakId: null,
    passwordHash: DEMO_PASSWORD_HASH,
    isActive: true,
    mustChangePassword: true,
    permissions: null,
    deletedAt: null,
    createdAt: vnDateAt(-30, 8, 0),
    updatedAt: vnDateAt(-1, 8, 0),
  },
  {
    id: "user-staff-5",
    email: "violetvatoi@gmail.com",
    name: "Thân Thị Hiền",
    position: "Nhân viên Kế toán Cơ quan Ủy ban MTTQ Việt Nam xã",
    role: Role.STAFF,
    vtvlCode: "A15.131.04.CM.05",
    orgCode: "VAN_PHONG_KE_TOAN",
    weeklyHoursQuota: 40,
    keycloakId: null,
    passwordHash: DEMO_PASSWORD_HASH,
    isActive: true,
    mustChangePassword: true,
    permissions: null,
    deletedAt: null,
    createdAt: vnDateAt(-30, 8, 0),
    updatedAt: vnDateAt(-1, 8, 0),
  },
  {
    id: "user-guest-1",
    email: "khach.danguy@easupso.com",
    name: "Thường trực Đảng ủy / Đoàn kiểm tra",
    position: "Thường trực Đảng ủy / Đoàn kiểm tra (chỉ xem)",
    role: Role.GUEST,
    vtvlCode: null,
    orgCode: "MTTQ",
    weeklyHoursQuota: 40,
    keycloakId: null,
    passwordHash: DEMO_PASSWORD_HASH,
    isActive: true,
    mustChangePassword: false,
    permissions: null,
    deletedAt: null,
    createdAt: vnDateAt(-30, 8, 0),
    updatedAt: vnDateAt(-1, 8, 0),
  },
];

const demoCatalog = [
  {
    id: "cat-cv-01",
    code: "CV-01",
    title: "Xây dựng chương trình phối hợp và thống nhất hành động, kế hoạch công tác năm/quý",
    description: "[Trục 1 | MTTQ | A15.131.04-0001] Minh chứng: Dự thảo/Văn bản chương trình, kế hoạch ký số ban hành",
    axisNumber: 1,
    orgCode: "MTTQ",
    defaultComplexity: Complexity.HARD,
    defaultHourType: HourType.PRODUCT,
    defaultWeight: 2.0,
    standardHours: 6.0,
    estimatedMinutes: 360,
    evidenceRequired: "Dự thảo/Văn bản chương trình, kế hoạch ký số ban hành",
    vtvlRef: "A15.131.04-0001",
    isActive: true,
    createdAt: vnDateAt(-30, 8, 0),
  },
  {
    id: "cat-cv-03",
    code: "CV-03",
    title: "Dự họp giao ban Thường trực Đảng ủy, HĐND, UBND và các cuộc họp cấp trên/liên ngành",
    description: "[Trục 1 | MTTQ | A15.131.04-0074] Minh chứng: Giấy mời, sổ ghi chép/báo cáo nhanh kết quả cuộc họp",
    axisNumber: 1,
    orgCode: "MTTQ",
    defaultComplexity: Complexity.EASY,
    defaultHourType: HourType.MEETING,
    defaultWeight: 1.0,
    standardHours: 2.0,
    estimatedMinutes: 120,
    evidenceRequired: "Giấy mời, sổ ghi chép/báo cáo nhanh kết quả cuộc họp",
    vtvlRef: "A15.131.04-0074",
    isActive: true,
    createdAt: vnDateAt(-30, 8, 0),
  },
  {
    id: "cat-cv-09",
    code: "CV-09",
    title: "Rà soát, thẩm định hồ sơ và trao hỗ trợ an sinh xã hội, Quỹ Vì người nghèo",
    description: "[Trục 2 | MTTQ | A15.131.04-0015] Minh chứng: Danh sách đối tượng thẩm định, biên bản trao quà/hỗ trợ và ảnh",
    axisNumber: 2,
    orgCode: "MTTQ",
    defaultComplexity: Complexity.NORMAL,
    defaultHourType: HourType.PRODUCT,
    defaultWeight: 1.5,
    standardHours: 3.0,
    estimatedMinutes: 180,
    evidenceRequired: "Danh sách đối tượng thẩm định, biên bản trao quà/hỗ trợ và ảnh",
    vtvlRef: "A15.131.04-0015",
    isActive: true,
    createdAt: vnDateAt(-30, 8, 0),
  },
  {
    id: "cat-cv-14",
    code: "CV-14",
    title: "Xây dựng kế hoạch, tổ chức đoàn giám sát chuyên đề theo QĐ 217-QĐ/TW và QĐ 124-QĐ/TW",
    description: "[Trục 3 | MTTQ | A15.131.04-0007; 0085] Minh chứng: Kế hoạch, quyết định thành lập đoàn, biên bản và thông báo kết luận",
    axisNumber: 3,
    orgCode: "MTTQ",
    defaultComplexity: Complexity.HARD,
    defaultHourType: HourType.PRODUCT,
    defaultWeight: 3.0,
    standardHours: 12.0,
    estimatedMinutes: 720,
    evidenceRequired: "Kế hoạch, quyết định thành lập đoàn, biên bản và thông báo kết luận",
    vtvlRef: "A15.131.04-0007; 0085",
    isActive: true,
    createdAt: vnDateAt(-30, 8, 0),
  },
  {
    id: "cat-cv-29",
    code: "CV-29",
    title: "Thiết kế, nâng cấp, quản trị và vận hành các WebApp Hệ sinh thái Ea Súp Số",
    description: "[Trục 5 | MTTQ | A15.131.04-0113] Minh chứng: Đề án/nhật ký triển khai, đường dẫn WebApp hoạt động ổn định (HTTPS)",
    axisNumber: 5,
    orgCode: "MTTQ",
    defaultComplexity: Complexity.HARD,
    defaultHourType: HourType.PRODUCT,
    defaultWeight: 3.0,
    standardHours: 16.0,
    estimatedMinutes: 960,
    evidenceRequired: "Đề án/nhật ký triển khai, đường dẫn WebApp hoạt động ổn định (HTTPS)",
    vtvlRef: "A15.131.04-0113",
    isActive: true,
    createdAt: vnDateAt(-30, 8, 0),
  },
  {
    id: "cat-cv-36",
    code: "CV-36",
    title: "Tổng hợp Báo cáo ngày mới gửi Thường trực Đảng ủy, báo cáo tuần/tháng/quý/chuyên đề",
    description: "[Trục 6 | MTTQ | A15.131.04-0130] Minh chứng: Báo cáo định kỳ/chuyên đề hoàn chỉnh gửi đúng thời hạn quy định",
    axisNumber: 6,
    orgCode: "MTTQ",
    defaultComplexity: Complexity.EASY,
    defaultHourType: HourType.PRODUCT,
    defaultWeight: 1.0,
    standardHours: 2.5,
    estimatedMinutes: 150,
    evidenceRequired: "Báo cáo định kỳ/chuyên đề hoàn chỉnh gửi đúng thời hạn quy định",
    vtvlRef: "A15.131.04-0130",
    isActive: true,
    createdAt: vnDateAt(-30, 8, 0),
  },
];

type DemoTask = {
  id: string;
  code: string;
  title: string;
  description: string;
  catalogId: string | null;
  assigneeId: string;
  creatorId: string;
  approverId: string | null;
  scheduledDate: Date;
  startAt: Date;
  dueAt: Date;
  resultLockAt: Date;
  completedAt: Date | null;
  submittedAt: Date | null;
  overdueMinutes: number;
  isDefinitionLocked: boolean;
  isResultLocked: boolean;
  complexity: Complexity;
  hourType: HourType;
  estimatedMinutes: number;
  actualMinutes: number | null;
  status: TaskStatus;
  resultSummary: string | null;
  kpiPenaltyPercent: number;
  reviewNote: string | null;
  createdAt: Date;
  updatedAt: Date;
};

const demoTasks: DemoTask[] = [
  {
    id: "task-demo-1",
    code: "CV-2026-0001",
    title: "Họp giao ban Thường trực Ủy ban MTTQ xã đầu tuần",
    description: "Chuẩn bị tài liệu và ghi biên bản họp giao ban tuần.",
    catalogId: "cat-cv-03",
    assigneeId: "user-staff-1",
    creatorId: "user-exec-1",
    approverId: "user-exec-1",
    scheduledDate: vnDateAt(1, 0, 0),
    startAt: vnDateAt(1, 8, 0),
    dueAt: vnDateAt(1, 11, 30),
    resultLockAt: vnDateAt(2, 23, 59, 59),
    completedAt: null,
    submittedAt: null,
    overdueMinutes: 0,
    isDefinitionLocked: false,
    isResultLocked: false,
    complexity: Complexity.EASY,
    hourType: HourType.MEETING,
    estimatedMinutes: 120,
    actualMinutes: null,
    status: TaskStatus.SCHEDULED,
    resultSummary: null,
    kpiPenaltyPercent: 0,
    reviewNote: null,
    createdAt: vnDateAt(-1, 9, 0),
    updatedAt: vnDateAt(-1, 9, 0),
  },
  {
    id: "task-demo-2",
    code: "CV-2026-0002",
    title: "Rà soát danh sách hộ nghèo nhận hỗ trợ nhà Đại đoàn kết",
    description: "Tổng hợp hồ sơ xác minh thực tế từ 20 thôn, buôn.",
    catalogId: "cat-cv-09",
    assigneeId: "user-staff-4",
    creatorId: "user-dep-1",
    approverId: "user-dep-1",
    scheduledDate: vnDateAt(0, 0, 0),
    startAt: vnDateAt(0, 7, 30),
    dueAt: vnDateAt(0, 17, 0),
    resultLockAt: vnDateAt(1, 23, 59, 59),
    completedAt: null,
    submittedAt: null,
    overdueMinutes: 0,
    isDefinitionLocked: false,
    isResultLocked: false,
    complexity: Complexity.NORMAL,
    hourType: HourType.PRODUCT,
    estimatedMinutes: 180,
    actualMinutes: null,
    status: TaskStatus.IN_PROGRESS,
    resultSummary: null,
    kpiPenaltyPercent: 0,
    reviewNote: null,
    createdAt: vnDateAt(-1, 14, 0),
    updatedAt: vnDateAt(0, 7, 30),
  },
  {
    id: "task-demo-3",
    code: "CV-2026-0003",
    title: "Xây dựng kế hoạch giám sát chuyên đề theo QĐ 217-QĐ/TW",
    description: "Hoàn thiện dự thảo kế hoạch và gửi Thường trực duyệt.",
    catalogId: "cat-cv-14",
    assigneeId: "user-staff-2",
    creatorId: "user-exec-1",
    approverId: null,
    scheduledDate: vnDateAt(-1, 0, 0),
    startAt: vnDateAt(-1, 8, 0),
    dueAt: vnDateAt(-1, 17, 0),
    resultLockAt: vnDateAt(0, 23, 59, 59),
    completedAt: null,
    submittedAt: vnDateAt(-1, 16, 30),
    overdueMinutes: 0,
    isDefinitionLocked: true,
    isResultLocked: false,
    complexity: Complexity.HARD,
    hourType: HourType.PRODUCT,
    estimatedMinutes: 720,
    actualMinutes: 480,
    status: TaskStatus.PENDING_REVIEW,
    resultSummary: "Đã hoàn thành dự thảo kế hoạch và danh sách 20 thôn/buôn cần giám sát.",
    kpiPenaltyPercent: 0,
    reviewNote: null,
    createdAt: vnDateAt(-3, 8, 0),
    updatedAt: vnDateAt(-1, 16, 30),
  },
  {
    id: "task-demo-4",
    code: "CV-2026-0004",
    title: "Tổng hợp Báo cáo ngày mới gửi Thường trực Đảng ủy",
    description: "Tổng hợp số liệu báo cáo định kỳ đúng hạn.",
    catalogId: "cat-cv-36",
    assigneeId: "user-staff-5",
    creatorId: "user-staff-5",
    approverId: "user-dep-1",
    scheduledDate: vnDateAt(-2, 0, 0),
    startAt: vnDateAt(-2, 8, 0),
    dueAt: vnDateAt(-2, 17, 0),
    resultLockAt: vnDateAt(-1, 23, 59, 59),
    completedAt: vnDateAt(-2, 16, 0),
    submittedAt: vnDateAt(-2, 15, 30),
    overdueMinutes: 0,
    isDefinitionLocked: true,
    isResultLocked: true,
    complexity: Complexity.EASY,
    hourType: HourType.PRODUCT,
    estimatedMinutes: 150,
    actualMinutes: 120,
    status: TaskStatus.COMPLETED,
    resultSummary: "Đã gửi báo cáo đầy đủ lên iOffice.",
    kpiPenaltyPercent: 0,
    reviewNote: "Đạt yêu cầu, đúng thời hạn.",
    createdAt: vnDateAt(-3, 8, 0),
    updatedAt: vnDateAt(-2, 16, 0),
  },
  {
    id: "task-demo-5",
    code: "CV-2026-0005",
    title: "Vận hành, cập nhật dữ liệu WebApp Hệ sinh thái Ea Súp Số",
    description: "Cập nhật dữ liệu và kiểm thử vận hành HTTPS.",
    catalogId: "cat-cv-29",
    assigneeId: "user-staff-3",
    creatorId: "user-dep-1",
    approverId: "user-exec-1",
    scheduledDate: vnDateAt(-4, 0, 0),
    startAt: vnDateAt(-4, 8, 0),
    dueAt: vnDateAt(-4, 17, 0),
    resultLockAt: vnDateAt(-3, 23, 59, 59),
    completedAt: vnDateAt(-3, 9, 0),
    submittedAt: vnDateAt(-4, 19, 15),
    overdueMinutes: 135,
    isDefinitionLocked: true,
    isResultLocked: true,
    complexity: Complexity.HARD,
    hourType: HourType.PRODUCT,
    estimatedMinutes: 960,
    actualMinutes: 980,
    status: TaskStatus.COMPLETED_OVERDUE,
    resultSummary: "Hoàn thành trễ 2 giờ 15 phút do đồng bộ dữ liệu thôn.",
    kpiPenaltyPercent: 25,
    reviewNote: "Đã duyệt (Quá hạn +2g15p, trừ 25% điểm KPI).",
    createdAt: vnDateAt(-5, 8, 0),
    updatedAt: vnDateAt(-3, 9, 0),
  },
  {
    id: "task-demo-6",
    code: "CV-2026-0006",
    title: "Kiểm tra sổ sách Ban Giám sát đầu tư cộng đồng",
    description: "Kiểm tra định kỳ công trình nông thôn mới.",
    catalogId: "cat-cv-14",
    assigneeId: "user-staff-1",
    creatorId: "user-exec-1",
    approverId: "user-exec-1",
    scheduledDate: vnDateAt(-5, 0, 0),
    startAt: vnDateAt(-5, 8, 0),
    dueAt: vnDateAt(-5, 17, 0),
    resultLockAt: vnDateAt(-4, 23, 59, 59),
    completedAt: null,
    submittedAt: null,
    overdueMinutes: 1440,
    isDefinitionLocked: true,
    isResultLocked: true,
    complexity: Complexity.NORMAL,
    hourType: HourType.PRODUCT,
    estimatedMinutes: 180,
    actualMinutes: null,
    status: TaskStatus.INCOMPLETE_OVERDUE,
    resultSummary: null,
    kpiPenaltyPercent: 25,
    reviewNote: "Hệ thống tự động chốt quá hạn lúc 00:01 UTC+7.",
    createdAt: vnDateAt(-6, 8, 0),
    updatedAt: vnDateAt(-4, 0, 1),
  },
];

const demoEvidences: Array<{
  id: string;
  taskId: string;
  uploaderId: string;
  fileName: string;
  fileUrl: string;
  note: string | null;
  createdAt: Date;
}> = [];

const demoAuditLogs: Array<{
  id: string;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  details: Record<string, unknown>;
  ipAddress: string | null;
  createdAt: Date;
}> = [];

type DemoAiChatLog = {
  id: string;
  userId: string;
  role: string;
  content: string;
  toolCalls: unknown | null;
  status: string;
  createdAt: Date;
};

const demoAiChatLogs: DemoAiChatLog[] = [];

const demoSettings = [
  {
    key: "LOCK_WINDOW_MODE",
    value: LockWindowMode.CALENDAR_DAY,
    description: "Cơ chế tính cửa sổ cập nhật kết quả T+1",
    updatedAt: vnDateAt(-30, 8, 0),
  },
  {
    key: "AUTO_APPROVE_SELF_REGISTERED",
    value: "false",
    description: "Tự động phê duyệt công việc do cán bộ tự đăng ký",
    updatedAt: vnDateAt(-30, 8, 0),
  },
];

function matchWhere(item: Record<string, unknown>, where?: Record<string, unknown>): boolean {
  if (!where) return true;
  for (const [key, cond] of Object.entries(where)) {
    if (cond === undefined) continue;
    if (key === "AND" && Array.isArray(cond)) {
      if (!cond.every((c) => matchWhere(item, c as Record<string, unknown>))) return false;
      continue;
    }
    if (key === "OR" && Array.isArray(cond)) {
      if (!cond.some((c) => matchWhere(item, c as Record<string, unknown>))) return false;
      continue;
    }
    const val = item[key];
    if (cond !== null && typeof cond === "object" && !(cond instanceof Date)) {
      const c = cond as Record<string, unknown>;
      if ("equals" in c && val !== c.equals) return false;
      if ("not" in c && val === c.not) return false;
      if ("contains" in c && typeof c.contains === "string") {
        if (typeof val !== "string") return false;
        const needle = c.mode === "insensitive" ? c.contains.toLowerCase() : c.contains;
        const hay = c.mode === "insensitive" ? val.toLowerCase() : val;
        if (!hay.includes(needle)) return false;
      }
      if ("in" in c && Array.isArray(c.in) && !c.in.includes(val)) return false;
      if ("notIn" in c && Array.isArray(c.notIn) && c.notIn.includes(val)) return false;
      if ("gte" in c && c.gte instanceof Date && (!(val instanceof Date) || val.getTime() < c.gte.getTime())) return false;
      if ("lte" in c && c.lte instanceof Date && (!(val instanceof Date) || val.getTime() > c.lte.getTime())) return false;
      if ("lt" in c && c.lt instanceof Date && (!(val instanceof Date) || val.getTime() >= c.lt.getTime())) return false;
      if ("gt" in c && c.gt instanceof Date && (!(val instanceof Date) || val.getTime() <= c.gt.getTime())) return false;
    } else if (val !== cond) {
      return false;
    }
  }
  return true;
}

function hydrateTask(task: DemoTask, include?: Record<string, unknown>) {
  if (!include) return { ...task };
  const res: Record<string, unknown> = { ...task };
  if (include.assignee) {
    const u = demoUsers.find((x) => x.id === task.assigneeId) ?? null;
    res.assignee = u ? { id: u.id, name: u.name, email: u.email, position: u.position, role: u.role } : null;
  }
  if (include.creator) {
    const u = demoUsers.find((x) => x.id === task.creatorId) ?? null;
    res.creator = u ? { id: u.id, name: u.name, email: u.email, position: u.position, role: u.role } : null;
  }
  if (include.approver) {
    const u = task.approverId ? demoUsers.find((x) => x.id === task.approverId) ?? null : null;
    res.approver = u ? { id: u.id, name: u.name, email: u.email, position: u.position, role: u.role } : null;
  }
  if (include.catalog) {
    res.catalog = task.catalogId ? demoCatalog.find((x) => x.id === task.catalogId) ?? null : null;
  }
  if (include.evidences) {
    res.evidences = demoEvidences.filter((e) => e.taskId === task.id);
  }
  return res;
}

function pickSelect<T extends Record<string, unknown>>(obj: T, select?: Record<string, boolean>) {
  if (!select) return obj;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(select)) {
    if (v) out[k] = obj[k];
  }
  return out;
}

export function createDemoPrismaClient() {
  const client = {
    $queryRaw: async () => [{ "?column?": 1 }],
    $transaction: async <T>(fn: (tx: never) => Promise<T>) => fn(client as never),
    user: {
      findUnique: async ({ where, select }: { where: Record<string, unknown>; select?: Record<string, boolean> }) => {
        const found = demoUsers.find((u) => matchWhere(u as unknown as Record<string, unknown>, where)) ?? null;
        return found ? pickSelect({ ...found }, select) : null;
      },
      findFirst: async ({ where, select }: { where: Record<string, unknown>; select?: Record<string, boolean> }) => {
        const found = demoUsers.find((u) => matchWhere(u as unknown as Record<string, unknown>, where)) ?? null;
        return found ? pickSelect({ ...found }, select) : null;
      },
      findMany: async ({ where, select }: { where?: Record<string, unknown>; select?: Record<string, boolean> } = {}) => {
        return demoUsers
          .filter((u) => matchWhere(u as unknown as Record<string, unknown>, where))
          .map((u) => pickSelect({ ...u }, select));
      },
      create: async ({ data, select }: { data: Partial<DemoUser>; select?: Record<string, boolean> }) => {
        const now = new Date();
        const created: DemoUser = {
          id: `user-demo-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          email: (data.email ?? "").toLowerCase(),
          name: data.name ?? "Cán bộ mới",
          position: data.position ?? "Chuyên viên",
          role: data.role ?? Role.STAFF,
          vtvlCode: data.vtvlCode ?? null,
          orgCode: data.orgCode ?? "MTTQ",
          weeklyHoursQuota: data.weeklyHoursQuota ?? 40,
          keycloakId: data.keycloakId ?? null,
          passwordHash: data.passwordHash ?? DEMO_PASSWORD_HASH,
          isActive: data.isActive ?? true,
          mustChangePassword: data.mustChangePassword ?? true,
          permissions: (data.permissions as Record<string, unknown> | null) ?? null,
          deletedAt: data.deletedAt ?? null,
          createdAt: now,
          updatedAt: now,
        };
        demoUsers.push(created);
        return pickSelect({ ...created }, select);
      },
      update: async ({
        where,
        data,
        select,
      }: {
        where: { id?: string; email?: string };
        data: Partial<DemoUser>;
        select?: Record<string, boolean>;
      }) => {
        const idx = demoUsers.findIndex((u) =>
          where.id ? u.id === where.id : u.email === where.email
        );
        if (idx === -1) throw new Error("User not found");
        demoUsers[idx] = { ...demoUsers[idx], ...data, updatedAt: new Date() };
        return pickSelect({ ...demoUsers[idx] }, select);
      },
      delete: async ({ where }: { where: { id?: string; email?: string } }) => {
        const idx = demoUsers.findIndex((u) =>
          where.id ? u.id === where.id : u.email === where.email
        );
        if (idx === -1) throw new Error("User not found");
        const [removed] = demoUsers.splice(idx, 1);
        return removed;
      },
      count: async ({ where }: { where?: Record<string, unknown> } = {}) => {
        return demoUsers.filter((u) => matchWhere(u as unknown as Record<string, unknown>, where)).length;
      },
    },
    taskCatalog: {
      findMany: async ({ where }: { where?: Record<string, unknown> } = {}) => {
        return demoCatalog.filter((c) => matchWhere(c as unknown as Record<string, unknown>, where));
      },
    },
    systemSetting: {
      findUnique: async ({ where }: { where: { key: string } }) => {
        return demoSettings.find((s) => s.key === where.key) ?? null;
      },
      upsert: async ({
        where,
        update,
        create,
      }: {
        where: { key: string };
        update: { value: string; description?: string };
        create: { key: string; value: string; description?: string };
      }) => {
        const idx = demoSettings.findIndex((s) => s.key === where.key);
        if (idx !== -1) {
          demoSettings[idx] = {
            ...demoSettings[idx],
            value: update.value,
            description: update.description ?? demoSettings[idx].description,
            updatedAt: new Date(),
          };
          return demoSettings[idx];
        }
        const created = {
          key: create.key,
          value: create.value,
          description: create.description ?? "",
          updatedAt: new Date(),
        };
        demoSettings.push(created);
        return created;
      },
    },
    task: {
      findMany: async ({
        where,
        include,
        take,
      }: {
        where?: Record<string, unknown>;
        include?: Record<string, unknown>;
        take?: number;
      } = {}) => {
        let rows = demoTasks.filter((t) => matchWhere(t as unknown as Record<string, unknown>, where));
        rows = rows.sort((a, b) => b.scheduledDate.getTime() - a.scheduledDate.getTime());
        if (typeof take === "number") rows = rows.slice(0, take);
        return rows.map((t) => hydrateTask(t, include));
      },
      findUnique: async ({
        where,
        include,
      }: {
        where: { id?: string; code?: string };
        include?: Record<string, unknown>;
      }) => {
        const found = demoTasks.find((t) => (where.id ? t.id === where.id : t.code === where.code)) ?? null;
        return found ? hydrateTask(found, include) : null;
      },
      create: async ({ data, include }: { data: Partial<DemoTask>; include?: Record<string, unknown> }) => {
        const now = new Date();
        const created: DemoTask = {
          id: `task-demo-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          code: data.code ?? `CV-2026-${demoTasks.length + 1}`,
          title: data.title ?? "Công việc mới",
          description: data.description ?? "",
          catalogId: data.catalogId ?? null,
          assigneeId: data.assigneeId!,
          creatorId: data.creatorId!,
          approverId: data.approverId ?? null,
          scheduledDate: data.scheduledDate ?? now,
          startAt: data.startAt ?? now,
          dueAt: data.dueAt ?? now,
          resultLockAt: data.resultLockAt ?? now,
          completedAt: data.completedAt ?? null,
          submittedAt: data.submittedAt ?? null,
          overdueMinutes: data.overdueMinutes ?? 0,
          isDefinitionLocked: data.isDefinitionLocked ?? false,
          isResultLocked: data.isResultLocked ?? false,
          complexity: data.complexity ?? Complexity.NORMAL,
          hourType: data.hourType ?? HourType.PRODUCT,
          estimatedMinutes: data.estimatedMinutes ?? 60,
          actualMinutes: data.actualMinutes ?? null,
          status: data.status ?? TaskStatus.SCHEDULED,
          resultSummary: data.resultSummary ?? null,
          kpiPenaltyPercent: data.kpiPenaltyPercent ?? 0,
          reviewNote: data.reviewNote ?? null,
          createdAt: now,
          updatedAt: now,
        };
        demoTasks.unshift(created);
        return hydrateTask(created, include);
      },
      update: async ({
        where,
        data,
        include,
      }: {
        where: { id: string };
        data: Partial<DemoTask>;
        include?: Record<string, unknown>;
      }) => {
        const idx = demoTasks.findIndex((t) => t.id === where.id);
        if (idx === -1) throw new Error("Task not found");
        demoTasks[idx] = { ...demoTasks[idx], ...data, updatedAt: new Date() };
        return hydrateTask(demoTasks[idx], include);
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const idx = demoTasks.findIndex((t) => t.id === where.id);
        if (idx === -1) throw new Error("Task not found");
        const [removed] = demoTasks.splice(idx, 1);
        return removed;
      },
      count: async ({ where }: { where?: Record<string, unknown> } = {}) => {
        return demoTasks.filter((t) => matchWhere(t as unknown as Record<string, unknown>, where)).length;
      },
    },
    taskEvidence: {
      create: async ({ data }: { data: { taskId: string; uploaderId: string; fileName: string; fileUrl: string; note?: string | null } }) => {
        const item = {
          id: `ev-${Date.now()}`,
          taskId: data.taskId,
          uploaderId: data.uploaderId,
          fileName: data.fileName,
          fileUrl: data.fileUrl,
          note: data.note ?? null,
          createdAt: new Date(),
        };
        demoEvidences.push(item);
        return item;
      },
      createMany: async ({ data }: { data: Array<{ taskId: string; uploaderId: string; fileName: string; fileUrl: string; note?: string | null }> }) => {
        for (const d of data) {
          demoEvidences.push({
            id: `ev-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            taskId: d.taskId,
            uploaderId: d.uploaderId,
            fileName: d.fileName,
            fileUrl: d.fileUrl,
            note: d.note ?? null,
            createdAt: new Date(),
          });
        }
        return { count: data.length };
      },
    },
    auditLog: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const item = {
          id: `audit-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          actorId: (data.actorId as string | null) ?? null,
          action: String(data.action ?? ""),
          entityType: String(data.entityType ?? ""),
          entityId: String(data.entityId ?? ""),
          details: (data.details as Record<string, unknown>) ?? {},
          ipAddress: (data.ipAddress as string | null) ?? null,
          createdAt: new Date(),
        };
        demoAuditLogs.push(item);
        return item;
      },
      count: async ({ where }: { where?: Record<string, unknown> } = {}) => {
        return demoAuditLogs.filter((a) => matchWhere(a as unknown as Record<string, unknown>, where)).length;
      },
    },
    aiChatLog: {
      create: async ({
        data,
      }: {
        data: {
          userId: string;
          role: string;
          content: string;
          toolCalls?: unknown;
          status?: string;
        };
      }) => {
        const item: DemoAiChatLog = {
          id: `aichat-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          userId: data.userId,
          role: data.role,
          content: data.content,
          toolCalls: data.toolCalls ?? null,
          status: data.status ?? "OK",
          createdAt: new Date(),
        };
        demoAiChatLogs.push(item);
        return item;
      },
      findMany: async ({
        where,
        orderBy,
        take,
      }: {
        where?: Record<string, unknown>;
        orderBy?: { createdAt?: "asc" | "desc" };
        take?: number;
      } = {}) => {
        let rows = demoAiChatLogs.filter((row) =>
          matchWhere(row as unknown as Record<string, unknown>, where)
        );
        if (orderBy?.createdAt) {
          rows = [...rows].sort((a, b) =>
            orderBy.createdAt === "desc"
              ? b.createdAt.getTime() - a.createdAt.getTime()
              : a.createdAt.getTime() - b.createdAt.getTime()
          );
        }
        if (typeof take === "number") {
          rows = rows.slice(0, take);
        }
        return rows;
      },
    },
  };

  return client;
}
