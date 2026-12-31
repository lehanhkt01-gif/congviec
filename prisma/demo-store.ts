import {
  AccountLayer,
  ChatRoomCode,
  Complexity,
  GrassrootsReportStatus,
  HourType,
  LockWindowMode,
  NotificationType,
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
  accountLayer: AccountLayer;
  villageCode: string | null;
  villageName: string | null;
  phone: string | null;
  avatarUrl: string | null;
  sortOrder: number;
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

const rawDemoUsers: Array<
  Omit<
    DemoUser,
    "accountLayer" | "villageCode" | "villageName" | "phone" | "avatarUrl" | "sortOrder"
  > &
    Partial<
      Pick<
        DemoUser,
        "accountLayer" | "villageCode" | "villageName" | "phone" | "avatarUrl" | "sortOrder"
      >
    >
> = [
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
  // 10 tài khoản cơ sở mẫu (05 khối tại Thôn 1, Thôn Đoàn Kết, Buôn A)
  {
    id: "user-vrep-1",
    email: "ctmt.thon1@easupso.com",
    name: "Nguyễn Văn An",
    position: "Trưởng Ban Công tác Mặt trận Thôn 1",
    role: Role.VILLAGE_REP,
    vtvlCode: null,
    orgCode: "BAN_CTMT",
    accountLayer: AccountLayer.GRASSROOTS_VILLAGE,
    villageCode: "THON_1",
    villageName: "Thôn 1",
    phone: "0914000101",
    sortOrder: 201,
    weeklyHoursQuota: 0,
    keycloakId: null,
    passwordHash: DEMO_PASSWORD_HASH,
    isActive: true,
    mustChangePassword: false,
    permissions: null,
    deletedAt: null,
    createdAt: vnDateAt(-15, 8, 0),
    updatedAt: vnDateAt(-1, 8, 0),
  },
  {
    id: "user-vrep-2",
    email: "nongdan.thon1@easupso.com",
    name: "Trần Văn Bình",
    position: "Chi hội trưởng Nông dân Thôn 1",
    role: Role.VILLAGE_REP,
    vtvlCode: null,
    orgCode: "HOI_NONG_DAN",
    accountLayer: AccountLayer.GRASSROOTS_VILLAGE,
    villageCode: "THON_1",
    villageName: "Thôn 1",
    phone: "0914000102",
    sortOrder: 202,
    weeklyHoursQuota: 0,
    keycloakId: null,
    passwordHash: DEMO_PASSWORD_HASH,
    isActive: true,
    mustChangePassword: false,
    permissions: null,
    deletedAt: null,
    createdAt: vnDateAt(-15, 8, 0),
    updatedAt: vnDateAt(-1, 8, 0),
  },
  {
    id: "user-vrep-3",
    email: "phunu.thon1@easupso.com",
    name: "Lê Thị Cúc",
    position: "Chi hội trưởng Phụ nữ Thôn 1",
    role: Role.VILLAGE_REP,
    vtvlCode: null,
    orgCode: "HOI_PHU_NU",
    accountLayer: AccountLayer.GRASSROOTS_VILLAGE,
    villageCode: "THON_1",
    villageName: "Thôn 1",
    phone: "0914000103",
    sortOrder: 203,
    weeklyHoursQuota: 0,
    keycloakId: null,
    passwordHash: DEMO_PASSWORD_HASH,
    isActive: true,
    mustChangePassword: false,
    permissions: null,
    deletedAt: null,
    createdAt: vnDateAt(-15, 8, 0),
    updatedAt: vnDateAt(-1, 8, 0),
  },
  {
    id: "user-vrep-4",
    email: "doantn.thon1@easupso.com",
    name: "Phạm Minh Đức",
    position: "Bí thư Chi đoàn Thôn 1",
    role: Role.VILLAGE_REP,
    vtvlCode: null,
    orgCode: "DOAN_THANH_NIEN",
    accountLayer: AccountLayer.GRASSROOTS_VILLAGE,
    villageCode: "THON_1",
    villageName: "Thôn 1",
    phone: "0914000104",
    sortOrder: 204,
    weeklyHoursQuota: 0,
    keycloakId: null,
    passwordHash: DEMO_PASSWORD_HASH,
    isActive: true,
    mustChangePassword: false,
    permissions: null,
    deletedAt: null,
    createdAt: vnDateAt(-15, 8, 0),
    updatedAt: vnDateAt(-1, 8, 0),
  },
  {
    id: "user-vrep-5",
    email: "ccb.doanket@easupso.com",
    name: "Hoàng Văn Dũng",
    position: "Chi hội trưởng Cựu chiến binh Thôn Đoàn Kết",
    role: Role.VILLAGE_REP,
    vtvlCode: null,
    orgCode: "HOI_CCB",
    accountLayer: AccountLayer.GRASSROOTS_VILLAGE,
    villageCode: "THON_DOAN_KET",
    villageName: "Thôn Đoàn Kết",
    phone: "0914000201",
    sortOrder: 205,
    weeklyHoursQuota: 0,
    keycloakId: null,
    passwordHash: DEMO_PASSWORD_HASH,
    isActive: true,
    mustChangePassword: false,
    permissions: null,
    deletedAt: null,
    createdAt: vnDateAt(-15, 8, 0),
    updatedAt: vnDateAt(-1, 8, 0),
  },
  {
    id: "user-vrep-6",
    email: "ctmt.doanket@easupso.com",
    name: "Vũ Thị Em",
    position: "Trưởng Ban Công tác Mặt trận Thôn Đoàn Kết",
    role: Role.VILLAGE_REP,
    vtvlCode: null,
    orgCode: "BAN_CTMT",
    accountLayer: AccountLayer.GRASSROOTS_VILLAGE,
    villageCode: "THON_DOAN_KET",
    villageName: "Thôn Đoàn Kết",
    phone: "0914000202",
    sortOrder: 206,
    weeklyHoursQuota: 0,
    keycloakId: null,
    passwordHash: DEMO_PASSWORD_HASH,
    isActive: true,
    mustChangePassword: false,
    permissions: null,
    deletedAt: null,
    createdAt: vnDateAt(-15, 8, 0),
    updatedAt: vnDateAt(-1, 8, 0),
  },
  {
    id: "user-vrep-7",
    email: "phunu.doanket@easupso.com",
    name: "Đỗ Thị Giang",
    position: "Chi hội trưởng Phụ nữ Thôn Đoàn Kết",
    role: Role.VILLAGE_REP,
    vtvlCode: null,
    orgCode: "HOI_PHU_NU",
    accountLayer: AccountLayer.GRASSROOTS_VILLAGE,
    villageCode: "THON_DOAN_KET",
    villageName: "Thôn Đoàn Kết",
    phone: "0914000203",
    sortOrder: 207,
    weeklyHoursQuota: 0,
    keycloakId: null,
    passwordHash: DEMO_PASSWORD_HASH,
    isActive: true,
    mustChangePassword: false,
    permissions: null,
    deletedAt: null,
    createdAt: vnDateAt(-15, 8, 0),
    updatedAt: vnDateAt(-1, 8, 0),
  },
  {
    id: "user-vrep-8",
    email: "ctmt.buona@easupso.com",
    name: "Y Blứ Niê",
    position: "Trưởng Ban Công tác Mặt trận Buôn A",
    role: Role.VILLAGE_REP,
    vtvlCode: null,
    orgCode: "BAN_CTMT",
    accountLayer: AccountLayer.GRASSROOTS_VILLAGE,
    villageCode: "BUON_A",
    villageName: "Buôn A",
    phone: "0914000301",
    sortOrder: 208,
    weeklyHoursQuota: 0,
    keycloakId: null,
    passwordHash: DEMO_PASSWORD_HASH,
    isActive: true,
    mustChangePassword: false,
    permissions: null,
    deletedAt: null,
    createdAt: vnDateAt(-15, 8, 0),
    updatedAt: vnDateAt(-1, 8, 0),
  },
  {
    id: "user-vrep-9",
    email: "nongdan.buona@easupso.com",
    name: "H' Mơ Êban",
    position: "Chi hội trưởng Nông dân Buôn A",
    role: Role.VILLAGE_REP,
    vtvlCode: null,
    orgCode: "HOI_NONG_DAN",
    accountLayer: AccountLayer.GRASSROOTS_VILLAGE,
    villageCode: "BUON_A",
    villageName: "Buôn A",
    phone: "0914000302",
    sortOrder: 209,
    weeklyHoursQuota: 0,
    keycloakId: null,
    passwordHash: DEMO_PASSWORD_HASH,
    isActive: true,
    mustChangePassword: false,
    permissions: null,
    deletedAt: null,
    createdAt: vnDateAt(-15, 8, 0),
    updatedAt: vnDateAt(-1, 8, 0),
  },
  {
    id: "user-vrep-10",
    email: "doantn.buona@easupso.com",
    name: "Y Khăm Mlô",
    position: "Bí thư Chi đoàn Buôn A",
    role: Role.VILLAGE_REP,
    vtvlCode: null,
    orgCode: "DOAN_THANH_NIEN",
    accountLayer: AccountLayer.GRASSROOTS_VILLAGE,
    villageCode: "BUON_A",
    villageName: "Buôn A",
    phone: "0914000303",
    sortOrder: 210,
    weeklyHoursQuota: 0,
    keycloakId: null,
    passwordHash: DEMO_PASSWORD_HASH,
    isActive: true,
    mustChangePassword: false,
    permissions: null,
    deletedAt: null,
    createdAt: vnDateAt(-15, 8, 0),
    updatedAt: vnDateAt(-1, 8, 0),
  },
];

const demoUsers: DemoUser[] = rawDemoUsers.map((u, idx) => ({
  ...u,
  accountLayer: u.accountLayer ?? AccountLayer.COMMUNE_AGENCY,
  villageCode: u.villageCode ?? null,
  villageName: u.villageName ?? null,
  phone: u.phone ?? null,
  avatarUrl: u.avatarUrl ?? null,
  sortOrder: u.sortOrder ?? 100 + idx,
}));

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
  taskLayer: AccountLayer;
  villageCode: string | null;
  villageName: string | null;
  grassrootsStatus: GrassrootsReportStatus | null;
  reportSummary: string | null;
  reportAttachments: unknown | null;
  reviewedById: string | null;
  reviewedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

type RawDemoTask = Omit<
  DemoTask,
  | "taskLayer"
  | "villageCode"
  | "villageName"
  | "grassrootsStatus"
  | "reportSummary"
  | "reportAttachments"
  | "reviewedById"
  | "reviewedAt"
> &
  Partial<
    Pick<
      DemoTask,
      | "taskLayer"
      | "villageCode"
      | "villageName"
      | "grassrootsStatus"
      | "reportSummary"
      | "reportAttachments"
      | "reviewedById"
      | "reviewedAt"
    >
  >;

const rawDemoTasks: RawDemoTask[] = [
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
  // 05 công việc / báo cáo cơ sở mẫu (GRASSROOTS_VILLAGE)
  {
    id: "task-cs-1",
    code: "CS-2026-0001",
    title: "Tổng vệ sinh đường làng, ngõ xóm và thu gom rác thải khu vực Thôn 1",
    description:
      "Ban Công tác Mặt trận Thôn 1 phối hợp các chi hội ra quân vệ sinh môi trường định kỳ.",
    catalogId: null,
    assigneeId: "user-vrep-1",
    creatorId: "user-vrep-1",
    approverId: "user-exec-1",
    scheduledDate: vnDateAt(-1, 0, 0),
    startAt: vnDateAt(-1, 7, 30),
    dueAt: vnDateAt(-1, 17, 0),
    resultLockAt: vnDateAt(0, 23, 59, 59),
    completedAt: vnDateAt(-1, 16, 45),
    submittedAt: vnDateAt(-1, 16, 15),
    overdueMinutes: 0,
    isDefinitionLocked: false,
    isResultLocked: false,
    complexity: Complexity.NORMAL,
    hourType: HourType.PRODUCT,
    estimatedMinutes: 180,
    actualMinutes: 160,
    status: TaskStatus.COMPLETED,
    resultSummary:
      "Đã huy động 45 hộ dân Thôn 1 phát quang 1,8 km đường nội thôn và phân loại 120 kg rác tái chế.",
    kpiPenaltyPercent: 0,
    reviewNote: "Hoàn thành tốt, hình ảnh minh chứng rõ ràng.",
    taskLayer: AccountLayer.GRASSROOTS_VILLAGE,
    villageCode: "THON_1",
    villageName: "Thôn 1",
    grassrootsStatus: GrassrootsReportStatus.APPROVED,
    reportSummary:
      "Đã huy động 45 hộ dân Thôn 1 phát quang 1,8 km đường nội thôn và phân loại 120 kg rác tái chế.",
    reportAttachments: [
      { fileName: "anh-ra-quan-thon1.jpg", fileUrl: "/uploads/demo/thon1-vsmt.jpg" },
    ],
    reviewedById: "user-exec-1",
    reviewedAt: vnDateAt(-1, 17, 30),
    createdAt: vnDateAt(-2, 8, 0),
    updatedAt: vnDateAt(-1, 17, 30),
  },
  {
    id: "task-cs-2",
    code: "CS-2026-0002",
    title: "Rà soát hộ hội viên Nông dân Thôn 1 đăng ký vay vốn phát triển kinh tế",
    description:
      "Tổng hợp danh sách hộ hội viên có nhu cầu vay vốn Quỹ Hỗ trợ nông dân quý hiện tại.",
    catalogId: null,
    assigneeId: "user-vrep-2",
    creatorId: "user-dep-1",
    approverId: "user-dep-1",
    scheduledDate: vnDateAt(0, 0, 0),
    startAt: vnDateAt(0, 8, 0),
    dueAt: vnDateAt(0, 17, 0),
    resultLockAt: vnDateAt(1, 23, 59, 59),
    completedAt: null,
    submittedAt: vnDateAt(0, 10, 30),
    overdueMinutes: 0,
    isDefinitionLocked: false,
    isResultLocked: false,
    complexity: Complexity.NORMAL,
    hourType: HourType.PRODUCT,
    estimatedMinutes: 180,
    actualMinutes: null,
    status: TaskStatus.PENDING_REVIEW,
    resultSummary:
      "Đã rà soát 14 hộ hội viên đủ điều kiện, đang hoàn thiện biên bản bình xét tại chi hội.",
    kpiPenaltyPercent: 0,
    reviewNote: null,
    taskLayer: AccountLayer.GRASSROOTS_VILLAGE,
    villageCode: "THON_1",
    villageName: "Thôn 1",
    grassrootsStatus: GrassrootsReportStatus.RECEIVED,
    reportSummary:
      "Đã rà soát 14 hộ hội viên đủ điều kiện, đang hoàn thiện biên bản bình xét tại chi hội.",
    reportAttachments: [
      { fileName: "danh-sach-vay-von-thon1.pdf", fileUrl: "/uploads/demo/thon1-vayvon.pdf" },
    ],
    reviewedById: "user-dep-1",
    reviewedAt: vnDateAt(0, 11, 0),
    createdAt: vnDateAt(-1, 9, 0),
    updatedAt: vnDateAt(0, 11, 0),
  },
  {
    id: "task-cs-3",
    code: "CS-2026-0003",
    title: "Sinh hoạt mô hình '5 không, 3 sạch' tại Chi hội Phụ nữ Thôn Đoàn Kết",
    description:
      "Tuyên truyền phân loại rác tại nguồn và kiểm tra tuyến đường hoa phụ nữ tự quản.",
    catalogId: null,
    assigneeId: "user-vrep-7",
    creatorId: "user-vrep-7",
    approverId: "user-dep-2",
    scheduledDate: vnDateAt(0, 0, 0),
    startAt: vnDateAt(0, 8, 0),
    dueAt: vnDateAt(0, 17, 0),
    resultLockAt: vnDateAt(1, 23, 59, 59),
    completedAt: null,
    submittedAt: vnDateAt(0, 14, 0),
    overdueMinutes: 0,
    isDefinitionLocked: false,
    isResultLocked: false,
    complexity: Complexity.NORMAL,
    hourType: HourType.PRODUCT,
    estimatedMinutes: 180,
    actualMinutes: null,
    status: TaskStatus.PENDING_REVIEW,
    resultSummary:
      "Có 38 hội viên tham dự sinh hoạt chuyên đề, bổ sung trồng mới 60m đường hoa trước nhà văn hóa.",
    kpiPenaltyPercent: 0,
    reviewNote: null,
    taskLayer: AccountLayer.GRASSROOTS_VILLAGE,
    villageCode: "THON_DOAN_KET",
    villageName: "Thôn Đoàn Kết",
    grassrootsStatus: GrassrootsReportStatus.SUBMITTED,
    reportSummary:
      "Có 38 hội viên tham dự sinh hoạt chuyên đề, bổ sung trồng mới 60m đường hoa trước nhà văn hóa.",
    reportAttachments: [],
    reviewedById: null,
    reviewedAt: null,
    createdAt: vnDateAt(-1, 10, 0),
    updatedAt: vnDateAt(0, 14, 0),
  },
  {
    id: "task-cs-4",
    code: "CS-2026-0004",
    title: "Họp Ban Công tác Mặt trận Buôn A bình xét hộ nghèo, cận nghèo bổ sung",
    description:
      "Tổng hợp ý kiến cử tri và biên bản bình xét công khai tại nhà sinh hoạt cộng đồng Buôn A.",
    catalogId: null,
    assigneeId: "user-vrep-8",
    creatorId: "user-vrep-8",
    approverId: "user-exec-1",
    scheduledDate: vnDateAt(-1, 0, 0),
    startAt: vnDateAt(-1, 8, 0),
    dueAt: vnDateAt(-1, 17, 0),
    resultLockAt: vnDateAt(0, 23, 59, 59),
    completedAt: null,
    submittedAt: vnDateAt(-1, 15, 20),
    overdueMinutes: 0,
    isDefinitionLocked: false,
    isResultLocked: false,
    complexity: Complexity.NORMAL,
    hourType: HourType.PRODUCT,
    estimatedMinutes: 180,
    actualMinutes: null,
    status: TaskStatus.RETURNED,
    resultSummary:
      "Đã họp 28 hộ đại diện tại Buôn A và lập danh sách đề nghị xem xét 03 hộ khó khăn đột xuất.",
    kpiPenaltyPercent: 0,
    reviewNote: "Cần chụp bổ sung biên bản họp dân có chữ ký chủ tọa.",
    taskLayer: AccountLayer.GRASSROOTS_VILLAGE,
    villageCode: "BUON_A",
    villageName: "Buôn A",
    grassrootsStatus: GrassrootsReportStatus.NEEDS_INFO,
    reportSummary:
      "Đã họp 28 hộ đại diện tại Buôn A và lập danh sách đề nghị xem xét 03 hộ khó khăn đột xuất.",
    reportAttachments: [],
    reviewedById: "user-exec-1",
    reviewedAt: vnDateAt(-1, 16, 40),
    createdAt: vnDateAt(-2, 8, 0),
    updatedAt: vnDateAt(-1, 16, 40),
  },
  {
    id: "task-cs-5",
    code: "CS-2026-0005",
    title: "Chi đoàn Buôn A tổ chức ngày thứ Bảy tình nguyện hỗ trợ cài đặt VNeID",
    description:
      "Hướng dẫn đoàn viên, thanh niên và bà con Buôn A kích hoạt định danh điện tử mức 2.",
    catalogId: null,
    assigneeId: "user-vrep-10",
    creatorId: "user-vrep-10",
    approverId: "user-exec-1",
    scheduledDate: vnDateAt(1, 0, 0),
    startAt: vnDateAt(1, 7, 30),
    dueAt: vnDateAt(1, 17, 0),
    resultLockAt: vnDateAt(2, 23, 59, 59),
    completedAt: null,
    submittedAt: null,
    overdueMinutes: 0,
    isDefinitionLocked: false,
    isResultLocked: false,
    complexity: Complexity.NORMAL,
    hourType: HourType.PRODUCT,
    estimatedMinutes: 180,
    actualMinutes: null,
    status: TaskStatus.SCHEDULED,
    resultSummary: null,
    kpiPenaltyPercent: 0,
    reviewNote: null,
    taskLayer: AccountLayer.GRASSROOTS_VILLAGE,
    villageCode: "BUON_A",
    villageName: "Buôn A",
    grassrootsStatus: null,
    reportSummary: null,
    reportAttachments: [],
    reviewedById: null,
    reviewedAt: null,
    createdAt: vnDateAt(0, 8, 0),
    updatedAt: vnDateAt(0, 8, 0),
  },
];

const demoTasks: DemoTask[] = rawDemoTasks.map((t) => ({
  ...t,
  taskLayer: t.taskLayer ?? AccountLayer.COMMUNE_AGENCY,
  villageCode: t.villageCode ?? null,
  villageName: t.villageName ?? null,
  grassrootsStatus: t.grassrootsStatus ?? null,
  reportSummary: t.reportSummary ?? null,
  reportAttachments: t.reportAttachments ?? null,
  reviewedById: t.reviewedById ?? null,
  reviewedAt: t.reviewedAt ?? null,
}));

type DemoTaskComment = {
  id: string;
  taskId: string;
  authorId: string;
  content: string;
  mentionedUserIds: string[];
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
};

const demoComments: DemoTaskComment[] = [
  {
    id: "comment-demo-1",
    taskId: "task-cs-1",
    authorId: "user-vrep-1",
    content:
      "Nhờ @Trần Văn Bình phối hợp nhắc bà con xóm trên tập kết rác đúng điểm trước 16h00.",
    mentionedUserIds: ["user-vrep-2"],
    createdAt: vnDateAt(-1, 14, 0),
    updatedAt: vnDateAt(-1, 14, 0),
    deletedAt: null,
  },
  {
    id: "comment-demo-2",
    taskId: "task-cs-2",
    authorId: "user-dep-1",
    content:
      "Đã tiếp nhận báo cáo Thôn 1, @Trần Văn Bình bổ sung thêm chữ ký xác nhận của Ban tự quản thôn nhé.",
    mentionedUserIds: ["user-vrep-2"],
    createdAt: vnDateAt(0, 11, 5),
    updatedAt: vnDateAt(0, 11, 5),
    deletedAt: null,
  },
  {
    id: "comment-demo-3",
    taskId: "task-cs-4",
    authorId: "user-exec-1",
    content:
      "Đề nghị @Y Blứ Niê chụp bổ sung biên bản họp dân Buôn A có chữ ký chủ tọa để xã tổng hợp.",
    mentionedUserIds: ["user-vrep-8"],
    createdAt: vnDateAt(-1, 16, 45),
    updatedAt: vnDateAt(-1, 16, 45),
    deletedAt: null,
  },
];

type DemoTaskReaction = {
  id: string;
  taskId: string;
  userId: string;
  emoji: string;
  createdAt: Date;
};

const demoReactions: DemoTaskReaction[] = [
  {
    id: "react-demo-1",
    taskId: "task-cs-1",
    userId: "user-exec-1",
    emoji: "HEART",
    createdAt: vnDateAt(-1, 17, 35),
  },
  {
    id: "react-demo-2",
    taskId: "task-cs-1",
    userId: "user-vrep-2",
    emoji: "HEART",
    createdAt: vnDateAt(-1, 18, 0),
  },
  {
    id: "react-demo-3",
    taskId: "task-cs-2",
    userId: "user-dep-1",
    emoji: "HEART",
    createdAt: vnDateAt(0, 11, 10),
  },
];

type DemoNotification = {
  id: string;
  recipientId: string;
  actorId: string | null;
  type: NotificationType;
  taskId: string | null;
  commentId: string | null;
  title: string;
  body: string;
  linkUrl: string;
  isRead: boolean;
  readAt: Date | null;
  createdAt: Date;
};

const demoNotifications: DemoNotification[] = [
  {
    id: "notif-demo-1",
    recipientId: "user-vrep-2",
    actorId: "user-vrep-1",
    type: NotificationType.MENTION,
    taskId: "task-cs-1",
    commentId: "comment-demo-1",
    title: "Bạn được nhắc tên trong báo cáo Thôn 1",
    body: "Nguyễn Văn An đã nhắc @Trần Văn Bình trong trao đổi về tổng vệ sinh Thôn 1.",
    linkUrl: "/grassroots?taskId=task-cs-1",
    isRead: false,
    readAt: null,
    createdAt: vnDateAt(-1, 14, 0),
  },
  {
    id: "notif-demo-2",
    recipientId: "user-vrep-8",
    actorId: "user-exec-1",
    type: NotificationType.REPORT_STATUS,
    taskId: "task-cs-4",
    commentId: null,
    title: "Báo cáo Buôn A cần bổ sung thông tin",
    body: "Thủ trưởng cơ quan đề nghị bổ sung biên bản họp dân Buôn A.",
    linkUrl: "/grassroots?taskId=task-cs-4",
    isRead: false,
    readAt: null,
    createdAt: vnDateAt(-1, 16, 40),
  },
  {
    id: "notif-demo-3",
    recipientId: "user-exec-1",
    actorId: "user-vrep-7",
    type: NotificationType.GRASSROOTS_REPORT,
    taskId: "task-cs-3",
    commentId: null,
    title: "Báo cáo cơ sở mới từ Thôn Đoàn Kết",
    body: "Đỗ Thị Giang vừa gửi báo cáo sinh hoạt mô hình '5 không, 3 sạch'.",
    linkUrl: "/grassroots?taskId=task-cs-3",
    isRead: false,
    readAt: null,
    createdAt: vnDateAt(0, 14, 0),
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

type DemoGroupChatMessage = {
  id: string;
  roomCode: ChatRoomCode;
  senderId: string;
  content: string;
  mentionedUserIds: string[];
  replyToId: string | null;
  createdAt: Date;
  deletedAt: Date | null;
};

const demoGroupChatMessages: DemoGroupChatMessage[] = [
  {
    id: "gchat-agency-1",
    roomCode: ChatRoomCode.COMMUNE_AGENCY_GROUP,
    senderId: "user-exec-1",
    content:
      "Đề nghị các đồng chí trong Ban Thường trực và chuyên viên cơ quan rà soát tiến độ nhiệm vụ tuần, chuẩn bị tài liệu họp giao ban đầu tuần đúng 08h00.",
    mentionedUserIds: [],
    replyToId: null,
    createdAt: vnDateAt(-1, 8, 30),
    deletedAt: null,
  },
  {
    id: "gchat-agency-2",
    roomCode: ChatRoomCode.COMMUNE_AGENCY_GROUP,
    senderId: "user-dep-1",
    content:
      "Khối Hội Nông dân đã tổng hợp xong danh sách rà soát 20 thôn, buôn. Nhờ @Lê Xuân Cường đối chiếu lại biểu mẫu trước 15h00 chiều nay.",
    mentionedUserIds: ["user-staff-4"],
    replyToId: "gchat-agency-1",
    createdAt: vnDateAt(-1, 9, 10),
    deletedAt: null,
  },
  {
    id: "gchat-agency-3",
    roomCode: ChatRoomCode.COMMUNE_AGENCY_GROUP,
    senderId: "user-staff-1",
    content:
      "Dạ em đã chuẩn bị xong dự thảo báo cáo tuần và tài liệu họp giao ban cơ quan ạ.",
    mentionedUserIds: [],
    replyToId: "gchat-agency-1",
    createdAt: vnDateAt(0, 8, 15),
    deletedAt: null,
  },
  {
    id: "gchat-grassroots-1",
    roomCode: ChatRoomCode.GRASSROOTS_ALL_GROUP,
    senderId: "user-exec-1",
    content:
      "Thông báo tới Ban Công tác Mặt trận và các chi hội đoàn thể 20 thôn, buôn: Đề nghị các thôn, buôn cập nhật kết quả ra quân vệ sinh môi trường và nắm tình hình Nhân dân định kỳ lên hệ thống.",
    mentionedUserIds: [],
    replyToId: null,
    createdAt: vnDateAt(-1, 8, 45),
    deletedAt: null,
  },
  {
    id: "gchat-grassroots-2",
    roomCode: ChatRoomCode.GRASSROOTS_ALL_GROUP,
    senderId: "user-vrep-1",
    content:
      "Báo cáo Thường trực Mặt trận xã, Thôn 1 đã huy động 45 hộ dân ra quân phát quang đường nội thôn. Nhờ @Trần Văn Bình gửi bổ sung danh sách hộ hội viên Nông dân đăng ký mô hình sản xuất.",
    mentionedUserIds: ["user-vrep-2"],
    replyToId: "gchat-grassroots-1",
    createdAt: vnDateAt(-1, 14, 20),
    deletedAt: null,
  },
  {
    id: "gchat-grassroots-3",
    roomCode: ChatRoomCode.GRASSROOTS_ALL_GROUP,
    senderId: "user-vrep-8",
    content:
      "Ban Công tác Mặt trận Buôn A đã tổ chức họp dân bình xét và đang hoàn thiện biên bản gửi Mặt trận xã.",
    mentionedUserIds: [],
    replyToId: "gchat-grassroots-1",
    createdAt: vnDateAt(0, 9, 5),
    deletedAt: null,
  },
];

type DemoGroupChatReadState = {
  id: string;
  roomCode: ChatRoomCode;
  userId: string;
  lastReadAt: Date;
  lastReadMessageId: string | null;
  updatedAt: Date;
};

const demoGroupChatReadStates: DemoGroupChatReadState[] = [
  {
    id: "gchat-read-exec-agency",
    roomCode: ChatRoomCode.COMMUNE_AGENCY_GROUP,
    userId: "user-exec-1",
    lastReadAt: vnDateAt(0, 8, 20),
    lastReadMessageId: "gchat-agency-3",
    updatedAt: vnDateAt(0, 8, 20),
  },
  {
    id: "gchat-read-exec-grassroots",
    roomCode: ChatRoomCode.GRASSROOTS_ALL_GROUP,
    userId: "user-exec-1",
    lastReadAt: vnDateAt(-1, 15, 0),
    lastReadMessageId: "gchat-grassroots-2",
    updatedAt: vnDateAt(-1, 15, 0),
  },
];

export type DemoPushSubscription = {
  id: string;
  userId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

const demoPushSubscriptions: DemoPushSubscription[] = [];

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
    res.assignee = u
      ? {
          id: u.id,
          name: u.name,
          email: u.email,
          position: u.position,
          role: u.role,
          orgCode: u.orgCode,
          accountLayer: u.accountLayer,
          villageCode: u.villageCode,
          villageName: u.villageName,
        }
      : null;
  }
  if (include.creator) {
    const u = demoUsers.find((x) => x.id === task.creatorId) ?? null;
    res.creator = u
      ? {
          id: u.id,
          name: u.name,
          email: u.email,
          position: u.position,
          role: u.role,
          orgCode: u.orgCode,
          accountLayer: u.accountLayer,
          villageCode: u.villageCode,
          villageName: u.villageName,
        }
      : null;
  }
  if (include.approver) {
    const u = task.approverId ? demoUsers.find((x) => x.id === task.approverId) ?? null : null;
    res.approver = u ? { id: u.id, name: u.name, email: u.email, position: u.position, role: u.role } : null;
  }
  if (include.reviewer) {
    const u = task.reviewedById ? demoUsers.find((x) => x.id === task.reviewedById) ?? null : null;
    res.reviewer = u ? { id: u.id, name: u.name, email: u.email, position: u.position, role: u.role } : null;
  }
  if (include.catalog) {
    res.catalog = task.catalogId ? demoCatalog.find((x) => x.id === task.catalogId) ?? null : null;
  }
  if (include.evidences) {
    res.evidences = demoEvidences.filter((e) => e.taskId === task.id);
  }
  if (include.comments) {
    res.comments = demoComments
      .filter((c) => c.taskId === task.id && !c.deletedAt)
      .map((c) => {
        const author = demoUsers.find((x) => x.id === c.authorId) ?? null;
        return {
          ...c,
          author: author
            ? {
                id: author.id,
                name: author.name,
                email: author.email,
                position: author.position,
                role: author.role,
                orgCode: author.orgCode,
                villageCode: author.villageCode,
                villageName: author.villageName,
              }
            : null,
        };
      });
  }
  if (include.reactions) {
    res.reactions = demoReactions.filter((r) => r.taskId === task.id);
  }
  if (include._count) {
    res._count = {
      comments: demoComments.filter((c) => c.taskId === task.id && !c.deletedAt).length,
      reactions: demoReactions.filter((r) => r.taskId === task.id).length,
      evidences: demoEvidences.filter((e) => e.taskId === task.id).length,
    };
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

function hydrateChatUser(userId: string, relationOpt?: unknown) {
  const u = demoUsers.find((x) => x.id === userId) ?? null;
  if (!u) return null;
  if (
    relationOpt &&
    typeof relationOpt === "object" &&
    "select" in (relationOpt as Record<string, unknown>)
  ) {
    return pickSelect(
      { ...u } as unknown as Record<string, unknown>,
      (relationOpt as { select?: Record<string, boolean> }).select
    );
  }
  return {
    id: u.id,
    name: u.name,
    position: u.position,
    role: u.role,
    orgCode: u.orgCode,
    accountLayer: u.accountLayer,
    villageCode: u.villageCode,
    villageName: u.villageName,
    avatarUrl: u.avatarUrl,
  };
}

function hydrateGroupChatMessage(
  msg: DemoGroupChatMessage,
  options?: {
    include?: Record<string, unknown>;
    select?: Record<string, unknown>;
  }
): Record<string, unknown> {
  const include = options?.include;
  const select = options?.select;

  const base: Record<string, unknown> = {
    ...msg,
    mentionedUserIds: Array.isArray(msg.mentionedUserIds)
      ? [...msg.mentionedUserIds]
      : [],
  };

  const senderOpt = include?.sender ?? select?.sender;
  if (senderOpt) {
    base.sender = hydrateChatUser(msg.senderId, senderOpt);
  }

  const replyToOpt = include?.replyTo ?? select?.replyTo;
  if (replyToOpt) {
    const parent = msg.replyToId
      ? demoGroupChatMessages.find((m) => m.id === msg.replyToId) ?? null
      : null;
    if (!parent) {
      base.replyTo = null;
    } else if (typeof replyToOpt === "object" && replyToOpt !== null) {
      const optObj = replyToOpt as {
        include?: Record<string, unknown>;
        select?: Record<string, unknown>;
      };
      base.replyTo = hydrateGroupChatMessage(parent, {
        include: optObj.include,
        select: optObj.select,
      });
    } else {
      base.replyTo = { ...parent };
    }
  }

  if (include?.replies || select?.replies) {
    base.replies = demoGroupChatMessages
      .filter((m) => m.replyToId === msg.id)
      .map((m) => ({ ...m }));
  }

  if (select) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(select)) {
      if (v) {
        out[k] = base[k];
      }
    }
    return out;
  }

  return base;
}

function sortRecordsByOrderBy<T extends Record<string, unknown>>(
  rows: T[],
  orderBy?: Record<string, "asc" | "desc"> | Array<Record<string, "asc" | "desc">>
): T[] {
  if (!orderBy) return rows;
  const specs = Array.isArray(orderBy) ? orderBy : [orderBy];
  return [...rows].sort((a, b) => {
    for (const spec of specs) {
      for (const [field, dir] of Object.entries(spec)) {
        if (!dir) continue;
        const va = a[field];
        const vb = b[field];
        let cmp = 0;
        if (va instanceof Date && vb instanceof Date) {
          cmp = va.getTime() - vb.getTime();
        } else if (typeof va === "number" && typeof vb === "number") {
          cmp = va - vb;
        } else if (typeof va === "string" && typeof vb === "string") {
          cmp = va.localeCompare(vb, "vi");
        }
        if (cmp !== 0) {
          return dir === "desc" ? -cmp : cmp;
        }
      }
    }
    return 0;
  });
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
      findMany: async ({
        where,
        select,
        orderBy,
        take,
      }: {
        where?: Record<string, unknown>;
        select?: Record<string, boolean>;
        orderBy?: Record<string, "asc" | "desc"> | Array<Record<string, "asc" | "desc">>;
        take?: number;
      } = {}) => {
        let rows = demoUsers.filter((u) =>
          matchWhere(u as unknown as Record<string, unknown>, where)
        );
        if (orderBy) {
          rows = sortRecordsByOrderBy(
            rows as unknown as Array<Record<string, unknown>>,
            orderBy
          ) as unknown as DemoUser[];
        }
        if (typeof take === "number") {
          rows = rows.slice(0, take);
        }
        return rows.map((u) => pickSelect({ ...u }, select));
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
          accountLayer: data.accountLayer ?? AccountLayer.COMMUNE_AGENCY,
          villageCode: data.villageCode ?? null,
          villageName: data.villageName ?? null,
          phone: data.phone ?? null,
          avatarUrl: data.avatarUrl ?? null,
          sortOrder: data.sortOrder ?? 100,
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
          taskLayer: data.taskLayer ?? AccountLayer.COMMUNE_AGENCY,
          villageCode: data.villageCode ?? null,
          villageName: data.villageName ?? null,
          grassrootsStatus: data.grassrootsStatus ?? null,
          reportSummary: data.reportSummary ?? null,
          reportAttachments: data.reportAttachments ?? null,
          reviewedById: data.reviewedById ?? null,
          reviewedAt: data.reviewedAt ?? null,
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
    taskComment: {
      findMany: async ({
        where,
        include,
        orderBy,
        take,
      }: {
        where?: Record<string, unknown>;
        include?: Record<string, unknown>;
        orderBy?: { createdAt?: "asc" | "desc" };
        take?: number;
      } = {}) => {
        let rows = demoComments.filter((c) =>
          matchWhere(c as unknown as Record<string, unknown>, where)
        );
        if (orderBy?.createdAt) {
          rows = [...rows].sort((a, b) =>
            orderBy.createdAt === "desc"
              ? b.createdAt.getTime() - a.createdAt.getTime()
              : a.createdAt.getTime() - b.createdAt.getTime()
          );
        } else {
          rows = [...rows].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
        }
        if (typeof take === "number") rows = rows.slice(0, take);
        return rows.map((c) => {
          if (!include?.author) return { ...c };
          const author = demoUsers.find((u) => u.id === c.authorId) ?? null;
          return {
            ...c,
            author: author
              ? {
                  id: author.id,
                  name: author.name,
                  email: author.email,
                  position: author.position,
                  role: author.role,
                  orgCode: author.orgCode,
                  villageCode: author.villageCode,
                  villageName: author.villageName,
                }
              : null,
          };
        });
      },
      findUnique: async ({
        where,
        include,
      }: {
        where: { id: string };
        include?: Record<string, unknown>;
      }) => {
        const found = demoComments.find((c) => c.id === where.id) ?? null;
        if (!found) return null;
        if (!include?.author) return { ...found };
        const author = demoUsers.find((u) => u.id === found.authorId) ?? null;
        return {
          ...found,
          author: author
            ? {
                id: author.id,
                name: author.name,
                email: author.email,
                position: author.position,
                role: author.role,
                orgCode: author.orgCode,
                villageCode: author.villageCode,
                villageName: author.villageName,
              }
            : null,
        };
      },
      create: async ({
        data,
        include,
      }: {
        data: {
          taskId: string;
          authorId: string;
          content: string;
          mentionedUserIds?: string[];
        };
        include?: Record<string, unknown>;
      }) => {
        const now = new Date();
        const created: DemoTaskComment = {
          id: `comment-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          taskId: data.taskId,
          authorId: data.authorId,
          content: data.content,
          mentionedUserIds: Array.isArray(data.mentionedUserIds) ? data.mentionedUserIds : [],
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        };
        demoComments.push(created);
        if (!include?.author) return { ...created };
        const author = demoUsers.find((u) => u.id === created.authorId) ?? null;
        return {
          ...created,
          author: author
            ? {
                id: author.id,
                name: author.name,
                email: author.email,
                position: author.position,
                role: author.role,
                orgCode: author.orgCode,
                villageCode: author.villageCode,
                villageName: author.villageName,
              }
            : null,
        };
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<DemoTaskComment>;
      }) => {
        const idx = demoComments.findIndex((c) => c.id === where.id);
        if (idx === -1) throw new Error("TaskComment not found");
        demoComments[idx] = { ...demoComments[idx], ...data, updatedAt: new Date() };
        return { ...demoComments[idx] };
      },
      count: async ({ where }: { where?: Record<string, unknown> } = {}) => {
        return demoComments.filter((c) =>
          matchWhere(c as unknown as Record<string, unknown>, where)
        ).length;
      },
    },
    taskReaction: {
      findMany: async ({ where }: { where?: Record<string, unknown> } = {}) => {
        return demoReactions.filter((r) =>
          matchWhere(r as unknown as Record<string, unknown>, where)
        );
      },
      findUnique: async ({
        where,
      }: {
        where: {
          id?: string;
          taskId_userId_emoji?: { taskId: string; userId: string; emoji: string };
        };
      }) => {
        if (where.id) {
          return demoReactions.find((r) => r.id === where.id) ?? null;
        }
        if (where.taskId_userId_emoji) {
          const { taskId, userId, emoji } = where.taskId_userId_emoji;
          return (
            demoReactions.find(
              (r) => r.taskId === taskId && r.userId === userId && r.emoji === emoji
            ) ?? null
          );
        }
        return null;
      },
      create: async ({
        data,
      }: {
        data: { taskId: string; userId: string; emoji?: string };
      }) => {
        const created: DemoTaskReaction = {
          id: `react-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          taskId: data.taskId,
          userId: data.userId,
          emoji: data.emoji ?? "HEART",
          createdAt: new Date(),
        };
        demoReactions.push(created);
        return created;
      },
      delete: async ({
        where,
      }: {
        where: {
          id?: string;
          taskId_userId_emoji?: { taskId: string; userId: string; emoji: string };
        };
      }) => {
        const idx = demoReactions.findIndex((r) => {
          if (where.id) return r.id === where.id;
          if (where.taskId_userId_emoji) {
            const { taskId, userId, emoji } = where.taskId_userId_emoji;
            return r.taskId === taskId && r.userId === userId && r.emoji === emoji;
          }
          return false;
        });
        if (idx === -1) throw new Error("TaskReaction not found");
        const [removed] = demoReactions.splice(idx, 1);
        return removed;
      },
      count: async ({ where }: { where?: Record<string, unknown> } = {}) => {
        return demoReactions.filter((r) =>
          matchWhere(r as unknown as Record<string, unknown>, where)
        ).length;
      },
    },
    notification: {
      findMany: async ({
        where,
        include,
        orderBy,
        take,
      }: {
        where?: Record<string, unknown>;
        include?: Record<string, unknown>;
        orderBy?: { createdAt?: "asc" | "desc" };
        take?: number;
      } = {}) => {
        let rows = demoNotifications.filter((n) =>
          matchWhere(n as unknown as Record<string, unknown>, where)
        );
        rows = [...rows].sort((a, b) =>
          orderBy?.createdAt === "asc"
            ? a.createdAt.getTime() - b.createdAt.getTime()
            : b.createdAt.getTime() - a.createdAt.getTime()
        );
        if (typeof take === "number") rows = rows.slice(0, take);
        return rows.map((n) => {
          if (!include?.actor) return { ...n };
          const actor = n.actorId ? demoUsers.find((u) => u.id === n.actorId) ?? null : null;
          return {
            ...n,
            actor: actor
              ? { id: actor.id, name: actor.name, position: actor.position, role: actor.role }
              : null,
          };
        });
      },
      findUnique: async ({ where }: { where: { id: string } }) => {
        return demoNotifications.find((n) => n.id === where.id) ?? null;
      },
      create: async ({
        data,
      }: {
        data: {
          recipientId: string;
          actorId?: string | null;
          type: NotificationType;
          taskId?: string | null;
          commentId?: string | null;
          title: string;
          body: string;
          linkUrl: string;
          isRead?: boolean;
          readAt?: Date | null;
        };
      }) => {
        const created: DemoNotification = {
          id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          recipientId: data.recipientId,
          actorId: data.actorId ?? null,
          type: data.type,
          taskId: data.taskId ?? null,
          commentId: data.commentId ?? null,
          title: data.title,
          body: data.body,
          linkUrl: data.linkUrl,
          isRead: data.isRead ?? false,
          readAt: data.readAt ?? null,
          createdAt: new Date(),
        };
        demoNotifications.unshift(created);
        return created;
      },
      createMany: async ({
        data,
      }: {
        data: Array<{
          recipientId: string;
          actorId?: string | null;
          type: NotificationType;
          taskId?: string | null;
          commentId?: string | null;
          title: string;
          body: string;
          linkUrl: string;
          isRead?: boolean;
          readAt?: Date | null;
        }>;
      }) => {
        for (const d of data) {
          demoNotifications.unshift({
            id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            recipientId: d.recipientId,
            actorId: d.actorId ?? null,
            type: d.type,
            taskId: d.taskId ?? null,
            commentId: d.commentId ?? null,
            title: d.title,
            body: d.body,
            linkUrl: d.linkUrl,
            isRead: d.isRead ?? false,
            readAt: d.readAt ?? null,
            createdAt: new Date(),
          });
        }
        return { count: data.length };
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<DemoNotification>;
      }) => {
        const idx = demoNotifications.findIndex((n) => n.id === where.id);
        if (idx === -1) throw new Error("Notification not found");
        demoNotifications[idx] = { ...demoNotifications[idx], ...data };
        return demoNotifications[idx];
      },
      updateMany: async ({
        where,
        data,
      }: {
        where?: Record<string, unknown>;
        data: Partial<DemoNotification>;
      }) => {
        let count = 0;
        for (let i = 0; i < demoNotifications.length; i++) {
          if (matchWhere(demoNotifications[i] as unknown as Record<string, unknown>, where)) {
            demoNotifications[i] = { ...demoNotifications[i], ...data };
            count++;
          }
        }
        return { count };
      },
      count: async ({ where }: { where?: Record<string, unknown> } = {}) => {
        return demoNotifications.filter((n) =>
          matchWhere(n as unknown as Record<string, unknown>, where)
        ).length;
      },
    },
    groupChatMessage: {
      findMany: async ({
        where,
        include,
        select,
        orderBy,
        take,
        skip,
        cursor,
      }: {
        where?: Record<string, unknown>;
        include?: Record<string, unknown>;
        select?: Record<string, unknown>;
        orderBy?: Record<string, "asc" | "desc"> | Array<Record<string, "asc" | "desc">>;
        take?: number;
        skip?: number;
        cursor?: { id: string };
      } = {}) => {
        let rows = demoGroupChatMessages.filter((m) =>
          matchWhere(m as unknown as Record<string, unknown>, where)
        );
        rows = sortRecordsByOrderBy(
          rows as unknown as Array<Record<string, unknown>>,
          orderBy ?? { createdAt: "asc" }
        ) as unknown as DemoGroupChatMessage[];

        if (cursor?.id) {
          const cursorIdx = rows.findIndex((m) => m.id === cursor.id);
          if (cursorIdx !== -1) {
            if (typeof take === "number" && take < 0) {
              const endIdx = Math.max(0, cursorIdx + 1 - (skip ?? 0));
              const startIdx = Math.max(0, endIdx + take);
              rows = rows.slice(startIdx, endIdx);
              return rows.map((m) =>
                hydrateGroupChatMessage(m, { include, select })
              );
            }
            rows = rows.slice(cursorIdx);
          }
        }

        if (typeof skip === "number" && skip > 0) {
          rows = rows.slice(skip);
        }
        if (typeof take === "number") {
          rows = take >= 0 ? rows.slice(0, take) : rows.slice(take);
        }

        return rows.map((m) => hydrateGroupChatMessage(m, { include, select }));
      },
      findUnique: async ({
        where,
        include,
        select,
      }: {
        where: { id: string };
        include?: Record<string, unknown>;
        select?: Record<string, unknown>;
      }) => {
        const found =
          demoGroupChatMessages.find((m) => m.id === where.id) ?? null;
        return found
          ? hydrateGroupChatMessage(found, { include, select })
          : null;
      },
      findFirst: async ({
        where,
        include,
        select,
        orderBy,
      }: {
        where?: Record<string, unknown>;
        include?: Record<string, unknown>;
        select?: Record<string, unknown>;
        orderBy?: Record<string, "asc" | "desc"> | Array<Record<string, "asc" | "desc">>;
      } = {}) => {
        let rows = demoGroupChatMessages.filter((m) =>
          matchWhere(m as unknown as Record<string, unknown>, where)
        );
        if (orderBy) {
          rows = sortRecordsByOrderBy(
            rows as unknown as Array<Record<string, unknown>>,
            orderBy
          ) as unknown as DemoGroupChatMessage[];
        }
        const first = rows[0] ?? null;
        return first
          ? hydrateGroupChatMessage(first, { include, select })
          : null;
      },
      create: async ({
        data,
        include,
        select,
      }: {
        data: {
          id?: string;
          roomCode: ChatRoomCode;
          senderId: string;
          content: string;
          mentionedUserIds?: unknown;
          replyToId?: string | null;
          createdAt?: Date;
          deletedAt?: Date | null;
        };
        include?: Record<string, unknown>;
        select?: Record<string, unknown>;
      }) => {
        const created: DemoGroupChatMessage = {
          id:
            data.id ??
            `gchat-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
          roomCode: data.roomCode,
          senderId: data.senderId,
          content: data.content,
          mentionedUserIds: Array.isArray(data.mentionedUserIds)
            ? data.mentionedUserIds.filter(
                (v): v is string => typeof v === "string"
              )
            : [],
          replyToId: data.replyToId ?? null,
          createdAt: data.createdAt ?? new Date(),
          deletedAt: data.deletedAt ?? null,
        };
        demoGroupChatMessages.push(created);
        return hydrateGroupChatMessage(created, { include, select });
      },
      update: async ({
        where,
        data,
        include,
        select,
      }: {
        where: { id: string };
        data: Partial<DemoGroupChatMessage>;
        include?: Record<string, unknown>;
        select?: Record<string, unknown>;
      }) => {
        const idx = demoGroupChatMessages.findIndex((m) => m.id === where.id);
        if (idx === -1) throw new Error("GroupChatMessage not found");
        demoGroupChatMessages[idx] = {
          ...demoGroupChatMessages[idx],
          ...data,
        };
        return hydrateGroupChatMessage(demoGroupChatMessages[idx], {
          include,
          select,
        });
      },
      count: async ({ where }: { where?: Record<string, unknown> } = {}) => {
        return demoGroupChatMessages.filter((m) =>
          matchWhere(m as unknown as Record<string, unknown>, where)
        ).length;
      },
    },
    groupChatReadState: {
      findUnique: async ({
        where,
        select,
      }: {
        where: {
          id?: string;
          roomCode_userId?: { roomCode: ChatRoomCode; userId: string };
        };
        select?: Record<string, boolean>;
      }) => {
        const found =
          demoGroupChatReadStates.find((rs) => {
            if (where.id) return rs.id === where.id;
            if (where.roomCode_userId) {
              return (
                rs.roomCode === where.roomCode_userId.roomCode &&
                rs.userId === where.roomCode_userId.userId
              );
            }
            return false;
          }) ?? null;
        return found ? pickSelect({ ...found }, select) : null;
      },
      findMany: async ({
        where,
        select,
      }: {
        where?: Record<string, unknown>;
        select?: Record<string, boolean>;
      } = {}) => {
        return demoGroupChatReadStates
          .filter((rs) =>
            matchWhere(rs as unknown as Record<string, unknown>, where)
          )
          .map((rs) => pickSelect({ ...rs }, select));
      },
      create: async ({
        data,
        select,
      }: {
        data: {
          id?: string;
          roomCode: ChatRoomCode;
          userId: string;
          lastReadAt?: Date;
          lastReadMessageId?: string | null;
        };
        select?: Record<string, boolean>;
      }) => {
        const now = new Date();
        const created: DemoGroupChatReadState = {
          id:
            data.id ??
            `gchat-read-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
          roomCode: data.roomCode,
          userId: data.userId,
          lastReadAt: data.lastReadAt ?? now,
          lastReadMessageId: data.lastReadMessageId ?? null,
          updatedAt: now,
        };
        demoGroupChatReadStates.push(created);
        return pickSelect({ ...created }, select);
      },
      update: async ({
        where,
        data,
        select,
      }: {
        where: {
          id?: string;
          roomCode_userId?: { roomCode: ChatRoomCode; userId: string };
        };
        data: Partial<DemoGroupChatReadState>;
        select?: Record<string, boolean>;
      }) => {
        const idx = demoGroupChatReadStates.findIndex((rs) => {
          if (where.id) return rs.id === where.id;
          if (where.roomCode_userId) {
            return (
              rs.roomCode === where.roomCode_userId.roomCode &&
              rs.userId === where.roomCode_userId.userId
            );
          }
          return false;
        });
        if (idx === -1) throw new Error("GroupChatReadState not found");
        demoGroupChatReadStates[idx] = {
          ...demoGroupChatReadStates[idx],
          ...data,
          updatedAt: new Date(),
        };
        return pickSelect({ ...demoGroupChatReadStates[idx] }, select);
      },
      upsert: async ({
        where,
        create,
        update,
        select,
      }: {
        where: {
          id?: string;
          roomCode_userId?: { roomCode: ChatRoomCode; userId: string };
        };
        create: {
          roomCode: ChatRoomCode;
          userId: string;
          lastReadAt?: Date;
          lastReadMessageId?: string | null;
        };
        update: Partial<DemoGroupChatReadState>;
        select?: Record<string, boolean>;
      }) => {
        const idx = demoGroupChatReadStates.findIndex((rs) => {
          if (where.id) return rs.id === where.id;
          if (where.roomCode_userId) {
            return (
              rs.roomCode === where.roomCode_userId.roomCode &&
              rs.userId === where.roomCode_userId.userId
            );
          }
          return false;
        });
        const now = new Date();
        if (idx !== -1) {
          demoGroupChatReadStates[idx] = {
            ...demoGroupChatReadStates[idx],
            ...update,
            updatedAt: now,
          };
          return pickSelect({ ...demoGroupChatReadStates[idx] }, select);
        }
        const created: DemoGroupChatReadState = {
          id: `gchat-read-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
          roomCode: create.roomCode,
          userId: create.userId,
          lastReadAt: create.lastReadAt ?? now,
          lastReadMessageId: create.lastReadMessageId ?? null,
          updatedAt: now,
        };
        demoGroupChatReadStates.push(created);
        return pickSelect({ ...created }, select);
      },
    },
    pushSubscription: {
      findUnique: async ({
        where,
        select,
      }: {
        where: { id?: string; endpoint?: string };
        select?: Record<string, boolean>;
      }) => {
        const found =
          demoPushSubscriptions.find((s) =>
            where.id ? s.id === where.id : s.endpoint === where.endpoint
          ) ?? null;
        return found ? pickSelect({ ...found }, select) : null;
      },
      findFirst: async ({
        where,
        select,
      }: {
        where?: Record<string, unknown>;
        select?: Record<string, boolean>;
      } = {}) => {
        const found =
          demoPushSubscriptions.find((s) =>
            matchWhere(s as unknown as Record<string, unknown>, where)
          ) ?? null;
        return found ? pickSelect({ ...found }, select) : null;
      },
      findMany: async ({
        where,
        select,
        orderBy,
        take,
      }: {
        where?: Record<string, unknown>;
        select?: Record<string, boolean>;
        orderBy?: Record<string, "asc" | "desc"> | Array<Record<string, "asc" | "desc">>;
        take?: number;
      } = {}) => {
        let rows = demoPushSubscriptions.filter((s) =>
          matchWhere(s as unknown as Record<string, unknown>, where)
        );
        if (orderBy) {
          rows = sortRecordsByOrderBy(
            rows as unknown as Array<Record<string, unknown>>,
            orderBy
          ) as unknown as DemoPushSubscription[];
        }
        if (typeof take === "number") {
          rows = rows.slice(0, take);
        }
        return rows.map((s) => pickSelect({ ...s }, select));
      },
      create: async ({
        data,
        select,
      }: {
        data: {
          id?: string;
          userId: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          userAgent?: string | null;
          isActive?: boolean;
        };
        select?: Record<string, boolean>;
      }) => {
        const now = new Date();
        const created: DemoPushSubscription = {
          id:
            data.id ??
            `push-sub-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
          userId: data.userId,
          endpoint: data.endpoint,
          p256dh: data.p256dh,
          auth: data.auth,
          userAgent: data.userAgent ?? null,
          isActive: data.isActive ?? true,
          createdAt: now,
          updatedAt: now,
        };
        demoPushSubscriptions.push(created);
        return pickSelect({ ...created }, select);
      },
      update: async ({
        where,
        data,
        select,
      }: {
        where: { id?: string; endpoint?: string };
        data: Partial<DemoPushSubscription>;
        select?: Record<string, boolean>;
      }) => {
        const idx = demoPushSubscriptions.findIndex((s) =>
          where.id ? s.id === where.id : s.endpoint === where.endpoint
        );
        if (idx === -1) throw new Error("PushSubscription not found");
        demoPushSubscriptions[idx] = {
          ...demoPushSubscriptions[idx],
          ...data,
          updatedAt: new Date(),
        };
        return pickSelect({ ...demoPushSubscriptions[idx] }, select);
      },
      updateMany: async ({
        where,
        data,
      }: {
        where?: Record<string, unknown>;
        data: Partial<DemoPushSubscription>;
      }) => {
        let count = 0;
        const now = new Date();
        for (let i = 0; i < demoPushSubscriptions.length; i++) {
          if (
            matchWhere(
              demoPushSubscriptions[i] as unknown as Record<string, unknown>,
              where
            )
          ) {
            demoPushSubscriptions[i] = {
              ...demoPushSubscriptions[i],
              ...data,
              updatedAt: now,
            };
            count++;
          }
        }
        return { count };
      },
      upsert: async ({
        where,
        create,
        update,
        select,
      }: {
        where: { id?: string; endpoint?: string };
        create: {
          id?: string;
          userId: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          userAgent?: string | null;
          isActive?: boolean;
        };
        update: Partial<DemoPushSubscription>;
        select?: Record<string, boolean>;
      }) => {
        const idx = demoPushSubscriptions.findIndex((s) =>
          where.id ? s.id === where.id : s.endpoint === where.endpoint
        );
        const now = new Date();
        if (idx !== -1) {
          demoPushSubscriptions[idx] = {
            ...demoPushSubscriptions[idx],
            ...update,
            updatedAt: now,
          };
          return pickSelect({ ...demoPushSubscriptions[idx] }, select);
        }
        const created: DemoPushSubscription = {
          id:
            create.id ??
            `push-sub-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
          userId: create.userId,
          endpoint: create.endpoint,
          p256dh: create.p256dh,
          auth: create.auth,
          userAgent: create.userAgent ?? null,
          isActive: create.isActive ?? true,
          createdAt: now,
          updatedAt: now,
        };
        demoPushSubscriptions.push(created);
        return pickSelect({ ...created }, select);
      },
      delete: async ({
        where,
      }: {
        where: { id?: string; endpoint?: string };
      }) => {
        const idx = demoPushSubscriptions.findIndex((s) =>
          where.id ? s.id === where.id : s.endpoint === where.endpoint
        );
        if (idx === -1) throw new Error("PushSubscription not found");
        const [removed] = demoPushSubscriptions.splice(idx, 1);
        return removed;
      },
      deleteMany: async ({ where }: { where?: Record<string, unknown> } = {}) => {
        let count = 0;
        for (let i = demoPushSubscriptions.length - 1; i >= 0; i--) {
          if (
            matchWhere(
              demoPushSubscriptions[i] as unknown as Record<string, unknown>,
              where
            )
          ) {
            demoPushSubscriptions.splice(i, 1);
            count++;
          }
        }
        return { count };
      },
      count: async ({ where }: { where?: Record<string, unknown> } = {}) => {
        return demoPushSubscriptions.filter((s) =>
          matchWhere(s as unknown as Record<string, unknown>, where)
        ).length;
      },
    },
  };

  return client;
}
