import {
  AccountLayer,
  ChatRoomCode,
  Complexity,
  GrassrootsReportStatus,
  HourType,
  LockWindowMode,
  NotificationType,
  PrismaClient,
  Role,
  TaskStatus,
} from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const defaultPasswordHash = await bcrypt.hash("EaSup@2026", 10);

  // Clean up legacy sample users if present
  const oldSampleEmails = [
    "chutich.mttq@easupso.com",
    "phochutich1.mttq@easupso.com",
    "phochutich2.mttq@easupso.com",
    "canbo.vanphong@easupso.com",
    "canbo.phongtrao@easupso.com",
    "canbo.giamsat@easupso.com",
    "canbo.ansinh@easupso.com",
    "canbo.dantoc@easupso.com",
    "canbo.thidua@easupso.com",
    "khach.thanhtra@easupso.com",
  ];
  await prisma.task.deleteMany({
    where: {
      OR: [
        { assignee: { email: { in: oldSampleEmails } } },
        { creator: { email: { in: oldSampleEmails } } },
      ],
    },
  });
  await prisma.user.deleteMany({
    where: { email: { in: oldSampleEmails } },
  });

  // 1. Seed 10 real officials of Cơ quan Ủy ban MTTQ Việt Nam xã Ea Súp + 01 GUEST account
  const usersSeed = [
    {
      email: "lehanhkt01@gmail.com",
      name: "Lê Hồng Hạnh",
      position: "Ủy viên BTV Đảng ủy, Chủ tịch Ủy ban MTTQ Việt Nam xã",
      role: Role.EXECUTIVE,
      orgCode: "MTTQ",
      vtvlCode: "A15.131.04.LD.01",
      mustChangePassword: true,
      permissions: undefined,
    },
    {
      email: "nguyenthimien3@gmail.com",
      name: "Nguyễn Thị Miên",
      position:
        "Đảng ủy viên, Phó Chủ tịch Thường trực UBMTTQ xã, Chủ tịch Hội Nông dân xã",
      role: Role.DEPUTY,
      orgCode: "HOI_NONG_DAN",
      vtvlCode: "A15.131.04.LD.04",
      mustChangePassword: true,
      permissions: {
        scope: "ALL",
        canApprove: true,
        canExportReport: true,
        canAssignAll: true,
      },
    },
    {
      email: "bunmisiu@gmail.com",
      name: "H' Bun Mi Siu",
      position: "Đảng ủy viên, Phó Chủ tịch UBMTTQ xã, Chủ tịch Hội LHPN xã",
      role: Role.DEPUTY,
      orgCode: "HOI_PHU_NU",
      vtvlCode: "A15.131.04.LD.03",
      mustChangePassword: true,
      permissions: {
        scope: "ORG",
        canApprove: true,
        canExportReport: true,
        canAssignAll: false,
      },
    },
    {
      email: "dangvantinht@gmail.com",
      name: "Đặng Văn Tình",
      position:
        "Đảng ủy viên, Phó Chủ tịch UBMTTQ xã, Bí thư Đoàn TNCS Hồ Chí Minh xã",
      role: Role.DEPUTY,
      orgCode: "DOAN_THANH_NIEN",
      vtvlCode: "A15.131.04.LD.06",
      mustChangePassword: true,
      permissions: {
        scope: "ORG",
        canApprove: true,
        canExportReport: true,
        canAssignAll: false,
      },
    },
    {
      email: "trunghieuktkt@gmail.com",
      name: "Đặng Trung Hiếu",
      position:
        "Đảng ủy viên, Phó Chủ tịch UBMTTQ xã, Chủ tịch Hội Cựu chiến binh xã",
      role: Role.DEPUTY,
      orgCode: "HOI_CCB",
      vtvlCode: "A15.131.04.LD.05",
      mustChangePassword: true,
      permissions: {
        scope: "ORG",
        canApprove: true,
        canExportReport: true,
        canAssignAll: false,
      },
    },
    {
      email: "quachtuandctdv@gmail.com",
      name: "Quách Minh Tuấn",
      position: "Chuyên viên Cơ quan Ủy ban MTTQ Việt Nam xã",
      role: Role.STAFF,
      orgCode: "MTTQ",
      vtvlCode: "A15.131.04.CM.01",
      mustChangePassword: true,
      permissions: undefined,
    },
    {
      email: "huuchien22383@gmail.com",
      name: "Hà Văn Chiến",
      position: "Chuyên viên Cơ quan Ủy ban MTTQ Việt Nam xã",
      role: Role.STAFF,
      orgCode: "MTTQ",
      vtvlCode: "A15.131.04.CM.03",
      mustChangePassword: true,
      permissions: undefined,
    },
    {
      email: "ngohongxuan81@gmail.com",
      name: "Ngô Thị Hồng Xuân",
      position: "Chuyên viên Cơ quan Ủy ban MTTQ Việt Nam xã",
      role: Role.STAFF,
      orgCode: "MTTQ",
      vtvlCode: "A15.131.04.CM.04",
      mustChangePassword: true,
      permissions: undefined,
    },
    {
      email: "cuong0989249086@gmail.com",
      name: "Lê Xuân Cường",
      position:
        "Chuyên viên Cơ quan Ủy ban MTTQ Việt Nam xã, Phó Chủ tịch Hội Nông dân xã",
      role: Role.STAFF,
      orgCode: "HOI_NONG_DAN",
      vtvlCode: "A15.131.04.CM.02",
      mustChangePassword: true,
      permissions: undefined,
    },
    {
      email: "violetvatoi@gmail.com",
      name: "Thân Thị Hiền",
      position: "Nhân viên Kế toán Cơ quan Ủy ban MTTQ Việt Nam xã",
      role: Role.STAFF,
      orgCode: "VAN_PHONG_KE_TOAN",
      vtvlCode: "A15.131.04.CM.05",
      mustChangePassword: true,
      permissions: undefined,
    },
    {
      email: "khach.danguy@easupso.com",
      name: "Thường trực Đảng ủy / Đoàn kiểm tra",
      position: "Thường trực Đảng ủy / Đoàn kiểm tra (chỉ xem)",
      role: Role.GUEST,
      orgCode: "MTTQ",
      vtvlCode: null,
      mustChangePassword: false,
      permissions: undefined,
    },
  ];

  const userMap = new Map<string, string>();
  for (const u of usersSeed) {
    const email = u.email.toLowerCase();
    const record = await prisma.user.upsert({
      where: { email },
      update: {
        name: u.name,
        position: u.position,
        role: u.role,
        orgCode: u.orgCode,
        vtvlCode: u.vtvlCode,
        accountLayer: AccountLayer.COMMUNE_AGENCY,
        villageCode: null,
        villageName: null,
        weeklyHoursQuota: 40,
        passwordHash: defaultPasswordHash,
        isActive: true,
        mustChangePassword: u.mustChangePassword,
        permissions: u.permissions,
        deletedAt: null,
      },
      create: {
        email,
        name: u.name,
        position: u.position,
        role: u.role,
        orgCode: u.orgCode,
        vtvlCode: u.vtvlCode,
        accountLayer: AccountLayer.COMMUNE_AGENCY,
        villageCode: null,
        villageName: null,
        weeklyHoursQuota: 40,
        passwordHash: defaultPasswordHash,
        isActive: true,
        mustChangePassword: u.mustChangePassword,
        permissions: u.permissions,
      },
    });
    userMap.set(email, record.id);
  }

  // 2. Seed 38 standard KPI tasks from 04_Seed_Data_38_Dau_viec_Chuan_KPI_A15_131_04.xlsx (TaskCatalog_SeedData)
  // 06 EASY (10.0h) + 18 NORMAL (66.0h) + 14 HARD (113.0h) = 38 items, 189.0 standard hours
  const catalogSeed = [
    {
      code: "CV-01",
      title: "Xây dựng chương trình phối hợp và thống nhất hành động, kế hoạch công tác năm/quý",
      axisNumber: 1,
      orgCode: "MTTQ",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.HARD,
      defaultWeight: 2.0,
      standardHours: 6.0,
      evidenceRequired: "Dự thảo/Văn bản chương trình, kế hoạch ký số ban hành",
      vtvlRef: "A15.131.04-0001",
      isActive: true,
    },
    {
      code: "CV-02",
      title: "Tham mưu chuẩn bị nội dung, tài liệu và tổ chức hội nghị Ủy ban, Ban Thường trực",
      axisNumber: 1,
      orgCode: "MTTQ",
      defaultHourType: HourType.MEETING,
      defaultComplexity: Complexity.NORMAL,
      defaultWeight: 1.5,
      standardHours: 4.0,
      evidenceRequired: "Bộ tài liệu hội nghị, biên bản hoặc thông báo kết luận",
      vtvlRef: "A15.131.04-0002",
      isActive: true,
    },
    {
      code: "CV-03",
      title: "Dự họp giao ban Thường trực Đảng ủy, HĐND, UBND và các cuộc họp cấp trên/liên ngành",
      axisNumber: 1,
      orgCode: "MTTQ",
      defaultHourType: HourType.MEETING,
      defaultComplexity: Complexity.EASY,
      defaultWeight: 1.0,
      standardHours: 2.0,
      evidenceRequired: "Giấy mời, sổ ghi chép/báo cáo nhanh kết quả cuộc họp",
      vtvlRef: "A15.131.04-0074",
      isActive: true,
    },
    {
      code: "CV-04",
      title: "Tham mưu xây dựng, ban hành lịch công tác tuần và điều phối lịch làm việc cơ quan",
      axisNumber: 1,
      orgCode: "VAN_PHONG_KE_TOAN",
      defaultHourType: HourType.MEETING,
      defaultComplexity: Complexity.EASY,
      defaultWeight: 1.0,
      standardHours: 1.0,
      evidenceRequired: "Thông báo lịch công tác tuần bản Word/PDF cập nhật hệ thống",
      vtvlRef: "A15.131.04-0074",
      isActive: true,
    },
    {
      code: "CV-05",
      title: "Theo dõi, đôn đốc tiến độ thực hiện chương trình, kết luận chỉ đạo của Đảng ủy và cấp trên",
      axisNumber: 1,
      orgCode: "MTTQ",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.NORMAL,
      defaultWeight: 1.5,
      standardHours: 3.0,
      evidenceRequired: "Bảng theo dõi tiến độ 6 rõ và báo cáo rà soát định kỳ",
      vtvlRef: "A15.131.04-0001-03",
      isActive: true,
    },
    {
      code: "CV-06",
      title: "Biên soạn tài liệu, công văn tuyên truyền chủ trương của Đảng, chính sách pháp luật",
      axisNumber: 2,
      orgCode: "MTTQ",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.NORMAL,
      defaultWeight: 1.5,
      standardHours: 3.0,
      evidenceRequired: "Tài liệu/công văn tuyên truyền và lịch sử triển khai tới 20 thôn, buôn",
      vtvlRef: "A15.131.04-0013",
      isActive: true,
    },
    {
      code: "CV-07",
      title: "Triển khai 05 phong trào thi đua, cuộc vận động lớn (NTM, Vì người nghèo, ĐSVH, ANTQ, BVMT)",
      axisNumber: 2,
      orgCode: "MTTQ",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.HARD,
      defaultWeight: 2.0,
      standardHours: 8.0,
      evidenceRequired: "Kế hoạch đợt cao điểm, ảnh hiện trường và báo cáo kết quả",
      vtvlRef: "A15.131.04-0013",
      isActive: true,
    },
    {
      code: "CV-08",
      title: "Tổ chức Ngày hội Đại đoàn kết toàn dân tộc tại 20 thôn, buôn",
      axisNumber: 2,
      orgCode: "MTTQ",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.HARD,
      defaultWeight: 2.5,
      standardHours: 8.0,
      evidenceRequired: "Kế hoạch, lịch phân công lãnh đạo dự, ảnh và báo cáo tổng kết",
      vtvlRef: "A15.131.04-0014",
      isActive: true,
    },
    {
      code: "CV-09",
      title: "Rà soát, thẩm định hồ sơ và trao hỗ trợ an sinh xã hội, Quỹ Vì người nghèo",
      axisNumber: 2,
      orgCode: "MTTQ",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.NORMAL,
      defaultWeight: 1.5,
      standardHours: 3.0,
      evidenceRequired: "Danh sách đối tượng thẩm định, biên bản trao quà/hỗ trợ và ảnh",
      vtvlRef: "A15.131.04-0015",
      isActive: true,
    },
    {
      code: "CV-10",
      title: "Vận động, tiếp nhận, công khai minh bạch và giám sát nguồn quỹ, tài trợ xã hội",
      axisNumber: 2,
      orgCode: "MTTQ",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.NORMAL,
      defaultWeight: 1.5,
      standardHours: 3.0,
      evidenceRequired: "Thư ngỏ, sao kê công khai trên vinguoingheo.easupso.com, biên bản",
      vtvlRef: "A15.131.04-0016",
      isActive: true,
    },
    {
      code: "CV-11",
      title: "Triển khai xóa nhà tạm, nhà dột nát: khảo sát, thẩm định, giám sát thi công, bàn giao",
      axisNumber: 2,
      orgCode: "MTTQ",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.HARD,
      defaultWeight: 3.0,
      standardHours: 12.0,
      evidenceRequired: "Hồ sơ khảo sát hộ nghèo, biên bản nghiệm thu, ảnh bàn giao nhà",
      vtvlRef: "A15.131.04-0106",
      isActive: true,
    },
    {
      code: "CV-12",
      title: "Tham gia ra quân xây dựng nông thôn mới, vệ sinh môi trường, cảnh quan tại thôn, buôn",
      axisNumber: 2,
      orgCode: "MTTQ",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.NORMAL,
      defaultWeight: 1.5,
      standardHours: 4.0,
      evidenceRequired: "Ảnh hiện trường có mốc thời gian, thống kê lực lượng tham gia",
      vtvlRef: "A15.131.04-0107",
      isActive: true,
    },
    {
      code: "CV-13",
      title: "Viết tin, bài tuyên truyền, ghi hình, dựng video clip/phóng sự hoạt động cơ quan",
      axisNumber: 2,
      orgCode: "MTTQ",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.NORMAL,
      defaultWeight: 1.5,
      standardHours: 5.0,
      evidenceRequired: "Đường dẫn tin/bài đăng Cổng TTĐT, Fanpage hoặc tệp video clip",
      vtvlRef: "A15.131.04-0078",
      isActive: true,
    },
    {
      code: "CV-14",
      title: "Xây dựng kế hoạch, tổ chức đoàn giám sát chuyên đề theo QĐ 217-QĐ/TW và QĐ 124-QĐ/TW",
      axisNumber: 3,
      orgCode: "MTTQ",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.HARD,
      defaultWeight: 3.0,
      standardHours: 12.0,
      evidenceRequired: "Kế hoạch, quyết định thành lập đoàn, biên bản và thông báo kết luận",
      vtvlRef: "A15.131.04-0007; 0085",
      isActive: true,
    },
    {
      code: "CV-15",
      title: "Tổ chức hội nghị phản biện xã hội, tham vấn cộng đồng dân cư (QĐ 218-QĐ/TW, dự án đất đai)",
      axisNumber: 3,
      orgCode: "MTTQ",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.HARD,
      defaultWeight: 2.5,
      standardHours: 8.0,
      evidenceRequired: "Biên bản hội nghị kèm danh sách ký tên, văn bản kiến nghị phản biện",
      vtvlRef: "A15.131.04-0008; 0093",
      isActive: true,
    },
    {
      code: "CV-16",
      title: "Phối hợp tổ chức tiếp xúc cử tri, tổng hợp phân loại ý kiến, kiến nghị cử tri",
      axisNumber: 3,
      orgCode: "MTTQ",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.HARD,
      defaultWeight: 2.0,
      standardHours: 8.0,
      evidenceRequired: "Biên bản hội nghị TXCT, báo cáo tổng hợp ý kiến chuyển cơ quan chức năng",
      vtvlRef: "A15.131.04-0011",
      isActive: true,
    },
    {
      code: "CV-17",
      title: "Hướng dẫn, kiểm tra hoạt động Ban Thanh tra nhân dân, Ban GSĐT cộng đồng tại 20 thôn, buôn",
      axisNumber: 3,
      orgCode: "MTTQ",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.NORMAL,
      defaultWeight: 1.5,
      standardHours: 4.0,
      evidenceRequired: "Biên bản hướng dẫn/kiểm tra, báo cáo hoạt động Ban TTND, Ban GSĐTCĐ",
      vtvlRef: "A15.131.04-0083",
      isActive: true,
    },
    {
      code: "CV-18",
      title: "Tiếp công dân, tiếp nhận, phân loại, theo dõi giải quyết đơn thư khiếu nại, tố cáo",
      axisNumber: 3,
      orgCode: "MTTQ",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.HARD,
      defaultWeight: 2.0,
      standardHours: 5.0,
      evidenceRequired: "Sổ tiếp công dân, phiếu chuyển đơn và văn bản theo dõi kết quả giải quyết",
      vtvlRef: "A15.131.04-0086",
      isActive: true,
    },
    {
      code: "CV-19",
      title: "Giám sát triển khai Chương trình MTQG 1719 và chính sách đất đai, nông lâm trường",
      axisNumber: 3,
      orgCode: "MTTQ",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.HARD,
      defaultWeight: 2.0,
      standardHours: 6.0,
      evidenceRequired: "Báo cáo giám sát chuyên đề, danh sách kiến nghị tháo gỡ vướng mắc",
      vtvlRef: "A15.131.04-0087; 0093",
      isActive: true,
    },
    {
      code: "CV-20",
      title: "Hướng dẫn nghiệp vụ, củng cố, kiện toàn Ban Công tác Mặt trận tại 20 thôn, buôn",
      axisNumber: 4,
      orgCode: "MTTQ",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.NORMAL,
      defaultWeight: 1.5,
      standardHours: 3.0,
      evidenceRequired: "Quyết định công nhận/kiện toàn, biên bản họp thôn, buôn",
      vtvlRef: "A15.131.04-0003",
      isActive: true,
    },
    {
      code: "CV-21",
      title: "Rà soát cơ cấu, hồ sơ hiệp thương, kiện toàn Ủy viên Ủy ban MTTQ Việt Nam xã",
      axisNumber: 4,
      orgCode: "MTTQ",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.NORMAL,
      defaultWeight: 1.5,
      standardHours: 3.0,
      evidenceRequired: "Bảng rà soát cơ cấu 45 vị, tờ trình và quyết định kiện toàn",
      vtvlRef: "A15.131.04-0004",
      isActive: true,
    },
    {
      code: "CV-22",
      title: "Nắm bắt tình hình Nhân dân, dân tộc, tôn giáo định kỳ và xử lý vấn đề phát sinh cơ sở",
      axisNumber: 4,
      orgCode: "MTTQ",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.NORMAL,
      defaultWeight: 1.5,
      standardHours: 4.0,
      evidenceRequired: "Báo cáo tình hình dư luận/dân tộc/tôn giáo, phiếu đề xuất xử lý",
      vtvlRef: "A15.131.04-0017; 0024",
      isActive: true,
    },
    {
      code: "CV-23",
      title: "Điều phối, giao ban và theo dõi hoạt động 05-08 Hội quần chúng trên địa bàn xã",
      axisNumber: 4,
      orgCode: "MTTQ",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.NORMAL,
      defaultWeight: 1.5,
      standardHours: 4.0,
      evidenceRequired: "Thông báo kết luận giao ban, bảng tổng hợp hoạt động các Hội quần chúng",
      vtvlRef: "A15.131.04-0030; 0031",
      isActive: true,
    },
    {
      code: "CV-24",
      title: "Triển khai nghiệp vụ, quản lý hội viên và phong trào sản xuất kinh doanh giỏi (Hội Nông dân)",
      axisNumber: 4,
      orgCode: "HOI_NONG_DAN",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.NORMAL,
      defaultWeight: 1.5,
      standardHours: 4.0,
      evidenceRequired: "Hồ sơ phát triển hội viên, báo cáo hoạt động 20 chi hội Nông dân",
      vtvlRef: "A15.131.04-0038; 0039",
      isActive: true,
    },
    {
      code: "CV-25",
      title: "Triển khai nghiệp vụ, Dự án 8/9 CTMTQG 1719 và mô hình kinh tế phụ nữ (Hội LHPN)",
      axisNumber: 4,
      orgCode: "HOI_PHU_NU",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.NORMAL,
      defaultWeight: 1.5,
      standardHours: 4.0,
      evidenceRequired: "Hồ sơ truyền thông, danh sách mô hình kinh tế phụ nữ và báo cáo",
      vtvlRef: "A15.131.04-0054; 0056",
      isActive: true,
    },
    {
      code: "CV-26",
      title: "Triển khai nghiệp vụ, nghĩa tình đồng đội, giáo dục truyền thống (Hội Cựu chiến binh)",
      axisNumber: 4,
      orgCode: "HOI_CCB",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.NORMAL,
      defaultWeight: 1.5,
      standardHours: 4.0,
      evidenceRequired: "Hồ sơ hội viên trên eccb.easupso.com, biên bản hoạt động chi hội CCB",
      vtvlRef: "A15.131.04-0062; 0068",
      isActive: true,
    },
    {
      code: "CV-27",
      title: "Triển khai công tác Đoàn - Hội - Đội, khảo sát thanh niên NVQS và Mẫu A5 (Đoàn Thanh niên)",
      axisNumber: 4,
      orgCode: "DOAN_THANH_NIEN",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.NORMAL,
      defaultWeight: 1.5,
      standardHours: 4.0,
      evidenceRequired: "CSDL đoàn viên, danh sách rà soát NVQS và phiếu khảo sát Mẫu A5",
      vtvlRef: "A15.131.04-0046; 0131",
      isActive: true,
    },
    {
      code: "CV-28",
      title: "Quản lý, kiểm tra, đối chiếu vốn vay ủy thác NHCSXH và Tổ TK&VV tại 20 thôn, buôn",
      axisNumber: 4,
      orgCode: "MTTQ",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.HARD,
      defaultWeight: 2.0,
      standardHours: 6.0,
      evidenceRequired: "Biên bản kiểm tra 30 ngày, bảng đối chiếu dư nợ và nợ quá hạn NHCSXH",
      vtvlRef: "A15.131.04-0088",
      isActive: true,
    },
    {
      code: "CV-29",
      title: "Thiết kế, nâng cấp, quản trị và vận hành các WebApp Hệ sinh thái Ea Súp Số",
      axisNumber: 5,
      orgCode: "MTTQ",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.HARD,
      defaultWeight: 3.0,
      standardHours: 16.0,
      evidenceRequired: "Đề án/nhật ký triển khai, đường dẫn WebApp hoạt động ổn định (HTTPS)",
      vtvlRef: "A15.131.04-0113",
      isActive: true,
    },
    {
      code: "CV-30",
      title: "Làm sạch, số hóa dữ liệu đoàn viên, hội viên, Bản đồ số nông nghiệp và dân nguyện số",
      axisNumber: 5,
      orgCode: "MTTQ",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.HARD,
      defaultWeight: 2.0,
      standardHours: 6.0,
      evidenceRequired: "Bảng dữ liệu đã làm sạch trên nongnghiep/ykien/eccb.easupso.com",
      vtvlRef: "A15.131.04-0115; 0132",
      isActive: true,
    },
    {
      code: "CV-31",
      title: "Hướng dẫn kỹ năng số, hỗ trợ Tổ CNSCĐ và người dân sử dụng dịch vụ công, Ea Súp Số",
      axisNumber: 5,
      orgCode: "DOAN_THANH_NIEN",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.NORMAL,
      defaultWeight: 1.5,
      standardHours: 3.0,
      evidenceRequired: "Ảnh buổi hướng dẫn, số liệu lượt hỗ trợ người dân tại thôn, buôn",
      vtvlRef: "A15.131.04-0051",
      isActive: true,
    },
    {
      code: "CV-32",
      title: "Xây dựng, thẩm định sáng kiến cấp cơ sở và mô hình chuyển đổi số, dân vận khéo",
      axisNumber: 5,
      orgCode: "MTTQ",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.HARD,
      defaultWeight: 2.5,
      standardHours: 8.0,
      evidenceRequired: "Hồ sơ sáng kiến/mô hình, minh chứng hiệu quả áp dụng thực tiễn",
      vtvlRef: "A15.131.04-0022; 0113",
      isActive: true,
    },
    {
      code: "CV-33",
      title: "Tiếp nhận, vào sổ, phân luồng văn bản đến trên iOffice và đôn đốc hạn xử lý (theo lô/ngày)",
      axisNumber: 6,
      orgCode: "VAN_PHONG_KE_TOAN",
      defaultHourType: HourType.MEETING,
      defaultComplexity: Complexity.EASY,
      defaultWeight: 1.0,
      standardHours: 1.0,
      evidenceRequired: "Sổ đăng ký văn bản đến điện tử iOffice và nhật ký phân luồng",
      vtvlRef: "A15.131.04-0070",
      isActive: true,
    },
    {
      code: "CV-34",
      title: "Thẩm định thể thức NĐ 30/2020/NĐ-CP, cấp số, ký số và phát hành văn bản đi (theo lô/ngày)",
      axisNumber: 6,
      orgCode: "VAN_PHONG_KE_TOAN",
      defaultHourType: HourType.MEETING,
      defaultComplexity: Complexity.EASY,
      defaultWeight: 1.0,
      standardHours: 1.5,
      evidenceRequired: "Văn bản đi ký số chuyên dùng phát hành đúng thể thức trên iOffice",
      vtvlRef: "A15.131.04-0071",
      isActive: true,
    },
    {
      code: "CV-35",
      title: "Lập hồ sơ công việc, số hóa, lưu trữ điện tử và quản lý văn bản mật, con dấu",
      axisNumber: 6,
      orgCode: "VAN_PHONG_KE_TOAN",
      defaultHourType: HourType.MEETING,
      defaultComplexity: Complexity.EASY,
      defaultWeight: 1.0,
      standardHours: 2.0,
      evidenceRequired: "Mục lục hồ sơ lưu trữ điện tử trên Google Drive và sổ quản lý con dấu",
      vtvlRef: "A15.131.04-0072; 0073",
      isActive: true,
    },
    {
      code: "CV-36",
      title: "Tổng hợp Báo cáo ngày mới gửi Thường trực Đảng ủy, báo cáo tuần/tháng/quý/chuyên đề",
      axisNumber: 6,
      orgCode: "MTTQ",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.EASY,
      defaultWeight: 1.0,
      standardHours: 2.5,
      evidenceRequired: "Báo cáo định kỳ/chuyên đề hoàn chỉnh gửi đúng thời hạn quy định",
      vtvlRef: "A15.131.04-0130",
      isActive: true,
    },
    {
      code: "CV-37",
      title: "Lập dự toán, kiểm soát chứng từ, thanh quyết toán Kho bạc, quản lý tài sản và kinh phí Hội",
      axisNumber: 6,
      orgCode: "VAN_PHONG_KE_TOAN",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.HARD,
      defaultWeight: 2.0,
      standardHours: 4.0,
      evidenceRequired: "Bộ chứng từ thanh quyết toán Kho bạc, báo cáo tài chính/dự toán",
      vtvlRef: "A15.131.04-0080; 0089",
      isActive: true,
    },
    {
      code: "CV-38",
      title: "Tham mưu hồ sơ thi đua, khen thưởng, chấm điểm KPI quý và hoạt động Cụm thi đua số 5",
      axisNumber: 6,
      orgCode: "MTTQ",
      defaultHourType: HourType.PRODUCT,
      defaultComplexity: Complexity.NORMAL,
      defaultWeight: 1.5,
      standardHours: 4.0,
      evidenceRequired: "Phụ lục 04, Biểu mẫu 05 KPI, tờ trình và hồ sơ thi đua khen thưởng",
      vtvlRef: "A15.131.04-0022; 0120",
      isActive: true,
    },
  ];

  const catalogMap = new Map<string, string>();
  for (const item of catalogSeed) {
    const estimatedMinutes = Math.round(item.standardHours * 60);
    const description = `[Trục ${item.axisNumber} | ${item.orgCode} | ${item.vtvlRef}] Minh chứng: ${item.evidenceRequired}`;
    const record = await prisma.taskCatalog.upsert({
      where: { code: item.code },
      update: {
        title: item.title,
        description,
        axisNumber: item.axisNumber,
        orgCode: item.orgCode,
        defaultComplexity: item.defaultComplexity,
        defaultHourType: item.defaultHourType,
        defaultWeight: item.defaultWeight,
        standardHours: item.standardHours,
        estimatedMinutes,
        evidenceRequired: item.evidenceRequired,
        vtvlRef: item.vtvlRef,
        isActive: item.isActive,
      },
      create: {
        code: item.code,
        title: item.title,
        description,
        axisNumber: item.axisNumber,
        orgCode: item.orgCode,
        defaultComplexity: item.defaultComplexity,
        defaultHourType: item.defaultHourType,
        defaultWeight: item.defaultWeight,
        standardHours: item.standardHours,
        estimatedMinutes,
        evidenceRequired: item.evidenceRequired,
        vtvlRef: item.vtvlRef,
        isActive: item.isActive,
      },
    });
    catalogMap.set(item.code, record.id);
  }

  // 3. Seed SystemSettings
  await prisma.systemSetting.upsert({
    where: { key: "LOCK_WINDOW_MODE" },
    update: {
      value: LockWindowMode.CALENDAR_DAY,
      description:
        "Cơ chế tính cửa sổ cập nhật kết quả T+1 (CALENDAR_DAY hoặc WORKING_DAY)",
    },
    create: {
      key: "LOCK_WINDOW_MODE",
      value: LockWindowMode.CALENDAR_DAY,
      description:
        "Cơ chế tính cửa sổ cập nhật kết quả T+1 (CALENDAR_DAY hoặc WORKING_DAY)",
    },
  });

  await prisma.systemSetting.upsert({
    where: { key: "AGENCY_CODE" },
    update: {
      value: "A15.131.04",
      description: "Mã định danh cơ quan Ủy ban MTTQ Việt Nam xã Ea Súp",
    },
    create: {
      key: "AGENCY_CODE",
      value: "A15.131.04",
      description: "Mã định danh cơ quan Ủy ban MTTQ Việt Nam xã Ea Súp",
    },
  });

  // 4. Clean up any legacy sample tasks so production starts with real staff input only
  const legacySampleCodes = [
    "CV-2026-0001",
    "CV-2026-0002",
    "CV-2026-0003",
    "CV-2026-0004",
    "CV-2026-0005",
    "CV-2026-0006",
  ];
  await prisma.task.deleteMany({
    where: { code: { in: legacySampleCodes } },
  });

  // 5. Seed 10 sample VILLAGE_REP accounts (05 grassroots orgs across Thôn 1, Thôn Đoàn Kết, Buôn A)
  const villageRepSeed = [
    {
      email: "ctmt.thon1@easupso.com",
      name: "Nguyễn Văn An",
      position: "Trưởng Ban Công tác Mặt trận Thôn 1",
      orgCode: "BAN_CTMT",
      villageCode: "THON_1",
      villageName: "Thôn 1",
      phone: "0914000101",
      sortOrder: 201,
    },
    {
      email: "nongdan.thon1@easupso.com",
      name: "Trần Văn Bình",
      position: "Chi hội trưởng Nông dân Thôn 1",
      orgCode: "HOI_NONG_DAN",
      villageCode: "THON_1",
      villageName: "Thôn 1",
      phone: "0914000102",
      sortOrder: 202,
    },
    {
      email: "phunu.thon1@easupso.com",
      name: "Lê Thị Cúc",
      position: "Chi hội trưởng Phụ nữ Thôn 1",
      orgCode: "HOI_PHU_NU",
      villageCode: "THON_1",
      villageName: "Thôn 1",
      phone: "0914000103",
      sortOrder: 203,
    },
    {
      email: "doantn.thon1@easupso.com",
      name: "Phạm Minh Đức",
      position: "Bí thư Chi đoàn Thôn 1",
      orgCode: "DOAN_THANH_NIEN",
      villageCode: "THON_1",
      villageName: "Thôn 1",
      phone: "0914000104",
      sortOrder: 204,
    },
    {
      email: "ccb.doanket@easupso.com",
      name: "Hoàng Văn Dũng",
      position: "Chi hội trưởng Cựu chiến binh Thôn Đoàn Kết",
      orgCode: "HOI_CCB",
      villageCode: "THON_DOAN_KET",
      villageName: "Thôn Đoàn Kết",
      phone: "0914000201",
      sortOrder: 205,
    },
    {
      email: "ctmt.doanket@easupso.com",
      name: "Vũ Thị Em",
      position: "Trưởng Ban Công tác Mặt trận Thôn Đoàn Kết",
      orgCode: "BAN_CTMT",
      villageCode: "THON_DOAN_KET",
      villageName: "Thôn Đoàn Kết",
      phone: "0914000202",
      sortOrder: 206,
    },
    {
      email: "phunu.doanket@easupso.com",
      name: "Đỗ Thị Giang",
      position: "Chi hội trưởng Phụ nữ Thôn Đoàn Kết",
      orgCode: "HOI_PHU_NU",
      villageCode: "THON_DOAN_KET",
      villageName: "Thôn Đoàn Kết",
      phone: "0914000203",
      sortOrder: 207,
    },
    {
      email: "ctmt.buona@easupso.com",
      name: "Y Blứ Niê",
      position: "Trưởng Ban Công tác Mặt trận Buôn A",
      orgCode: "BAN_CTMT",
      villageCode: "BUON_A",
      villageName: "Buôn A",
      phone: "0914000301",
      sortOrder: 208,
    },
    {
      email: "nongdan.buona@easupso.com",
      name: "H' Mơ Êban",
      position: "Chi hội trưởng Nông dân Buôn A",
      orgCode: "HOI_NONG_DAN",
      villageCode: "BUON_A",
      villageName: "Buôn A",
      phone: "0914000302",
      sortOrder: 209,
    },
    {
      email: "doantn.buona@easupso.com",
      name: "Y Khăm Mlô",
      position: "Bí thư Chi đoàn Buôn A",
      orgCode: "DOAN_THANH_NIEN",
      villageCode: "BUON_A",
      villageName: "Buôn A",
      phone: "0914000303",
      sortOrder: 210,
    },
  ];

  for (const v of villageRepSeed) {
    const email = v.email.toLowerCase();
    const record = await prisma.user.upsert({
      where: { email },
      update: {
        name: v.name,
        position: v.position,
        role: Role.VILLAGE_REP,
        orgCode: v.orgCode,
        accountLayer: AccountLayer.GRASSROOTS_VILLAGE,
        villageCode: v.villageCode,
        villageName: v.villageName,
        phone: v.phone,
        sortOrder: v.sortOrder,
        weeklyHoursQuota: 0,
        passwordHash: defaultPasswordHash,
        isActive: true,
        mustChangePassword: false,
        deletedAt: null,
      },
      create: {
        email,
        name: v.name,
        position: v.position,
        role: Role.VILLAGE_REP,
        orgCode: v.orgCode,
        accountLayer: AccountLayer.GRASSROOTS_VILLAGE,
        villageCode: v.villageCode,
        villageName: v.villageName,
        phone: v.phone,
        sortOrder: v.sortOrder,
        weeklyHoursQuota: 0,
        passwordHash: defaultPasswordHash,
        isActive: true,
        mustChangePassword: false,
      },
    });
    userMap.set(email, record.id);
  }

  // 6. Seed 05 sample grassroots tasks/reports + comments (@mention) + reactions (HEART) + notifications
  const now = new Date();
  const vnToday = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const vnMidnight = (dayOffset: number, hour = 0, minute = 0, second = 0) =>
    new Date(
      Date.UTC(
        vnToday.getUTCFullYear(),
        vnToday.getUTCMonth(),
        vnToday.getUTCDate() + dayOffset,
        hour,
        minute,
        second,
        0
      ) -
        7 * 60 * 60 * 1000
    );

  const execId = userMap.get("lehanhkt01@gmail.com")!;
  const deputyNdId = userMap.get("nguyenthimien3@gmail.com")!;
  const deputyPnId = userMap.get("bunmisiu@gmail.com")!;
  const repCtmtThon1 = userMap.get("ctmt.thon1@easupso.com")!;
  const repNdThon1 = userMap.get("nongdan.thon1@easupso.com")!;
  const repPnDoanKet = userMap.get("phunu.doanket@easupso.com")!;
  const repCtmtBuonA = userMap.get("ctmt.buona@easupso.com")!;
  const repTnBuonA = userMap.get("doantn.buona@easupso.com")!;

  const grassrootsTasksSeed = [
    {
      code: "CS-2026-0001",
      title: "Tổng vệ sinh đường làng, ngõ xóm và thu gom rác thải khu vực Thôn 1",
      description:
        "Ban Công tác Mặt trận Thôn 1 phối hợp các chi hội ra quân vệ sinh môi trường định kỳ.",
      assigneeId: repCtmtThon1,
      creatorId: repCtmtThon1,
      approverId: execId,
      scheduledDate: vnMidnight(-1),
      startAt: vnMidnight(-1, 7, 30),
      dueAt: vnMidnight(-1, 17, 0),
      resultLockAt: vnMidnight(0, 23, 59, 59),
      submittedAt: vnMidnight(-1, 16, 15),
      completedAt: vnMidnight(-1, 16, 45),
      status: TaskStatus.COMPLETED,
      taskLayer: AccountLayer.GRASSROOTS_VILLAGE,
      villageCode: "THON_1",
      villageName: "Thôn 1",
      grassrootsStatus: GrassrootsReportStatus.APPROVED,
      reportSummary:
        "Đã huy động 45 hộ dân Thôn 1 phát quang 1,8 km đường nội thôn và phân loại 120 kg rác tái chế.",
      reportAttachments: [
        { fileName: "anh-ra-quan-thon1.jpg", fileUrl: "/uploads/demo/thon1-vsmt.jpg" },
      ],
      reviewedById: execId,
      reviewedAt: vnMidnight(-1, 17, 30),
    },
    {
      code: "CS-2026-0002",
      title: "Rà soát hộ hội viên Nông dân Thôn 1 đăng ký vay vốn phát triển kinh tế",
      description:
        "Tổng hợp danh sách hộ hội viên có nhu cầu vay vốn Quỹ Hỗ trợ nông dân quý hiện tại.",
      assigneeId: repNdThon1,
      creatorId: deputyNdId,
      approverId: deputyNdId,
      scheduledDate: vnMidnight(0),
      startAt: vnMidnight(0, 8, 0),
      dueAt: vnMidnight(0, 17, 0),
      resultLockAt: vnMidnight(1, 23, 59, 59),
      submittedAt: vnMidnight(0, 10, 30),
      completedAt: null,
      status: TaskStatus.PENDING_REVIEW,
      taskLayer: AccountLayer.GRASSROOTS_VILLAGE,
      villageCode: "THON_1",
      villageName: "Thôn 1",
      grassrootsStatus: GrassrootsReportStatus.RECEIVED,
      reportSummary:
        "Đã rà soát 14 hộ hội viên đủ điều kiện, đang hoàn thiện biên bản bình xét tại chi hội.",
      reportAttachments: [
        { fileName: "danh-sach-vay-von-thon1.pdf", fileUrl: "/uploads/demo/thon1-vayvon.pdf" },
      ],
      reviewedById: deputyNdId,
      reviewedAt: vnMidnight(0, 11, 0),
    },
    {
      code: "CS-2026-0003",
      title: "Sinh hoạt mô hình '5 không, 3 sạch' tại Chi hội Phụ nữ Thôn Đoàn Kết",
      description:
        "Tuyên truyền phân loại rác tại nguồn và kiểm tra tuyến đường hoa phụ nữ tự quản.",
      assigneeId: repPnDoanKet,
      creatorId: repPnDoanKet,
      approverId: deputyPnId,
      scheduledDate: vnMidnight(0),
      startAt: vnMidnight(0, 8, 0),
      dueAt: vnMidnight(0, 17, 0),
      resultLockAt: vnMidnight(1, 23, 59, 59),
      submittedAt: vnMidnight(0, 14, 0),
      completedAt: null,
      status: TaskStatus.PENDING_REVIEW,
      taskLayer: AccountLayer.GRASSROOTS_VILLAGE,
      villageCode: "THON_DOAN_KET",
      villageName: "Thôn Đoàn Kết",
      grassrootsStatus: GrassrootsReportStatus.SUBMITTED,
      reportSummary:
        "Có 38 hội viên tham dự sinh hoạt chuyên đề, bổ sung trồng mới 60m đường hoa trước nhà văn hóa.",
      reportAttachments: [],
      reviewedById: null,
      reviewedAt: null,
    },
    {
      code: "CS-2026-0004",
      title: "Họp Ban Công tác Mặt trận Buôn A bình xét hộ nghèo, cận nghèo bổ sung",
      description:
        "Tổng hợp ý kiến cử tri và biên bản bình xét công khai tại nhà sinh hoạt cộng đồng Buôn A.",
      assigneeId: repCtmtBuonA,
      creatorId: repCtmtBuonA,
      approverId: execId,
      scheduledDate: vnMidnight(-1),
      startAt: vnMidnight(-1, 8, 0),
      dueAt: vnMidnight(-1, 17, 0),
      resultLockAt: vnMidnight(0, 23, 59, 59),
      submittedAt: vnMidnight(-1, 15, 20),
      completedAt: null,
      status: TaskStatus.RETURNED,
      taskLayer: AccountLayer.GRASSROOTS_VILLAGE,
      villageCode: "BUON_A",
      villageName: "Buôn A",
      grassrootsStatus: GrassrootsReportStatus.NEEDS_INFO,
      reportSummary:
        "Đã họp 28 hộ đại diện tại Buôn A và lập danh sách đề nghị xem xét 03 hộ khó khăn đột xuất.",
      reportAttachments: [],
      reviewedById: execId,
      reviewedAt: vnMidnight(-1, 16, 40),
    },
    {
      code: "CS-2026-0005",
      title: "Chi đoàn Buôn A tổ chức ngày thứ Bảy tình nguyện hỗ trợ cài đặt VNeID",
      description:
        "Hướng dẫn đoàn viên, thanh niên và bà con Buôn A kích hoạt định danh điện tử mức 2.",
      assigneeId: repTnBuonA,
      creatorId: repTnBuonA,
      approverId: execId,
      scheduledDate: vnMidnight(1),
      startAt: vnMidnight(1, 7, 30),
      dueAt: vnMidnight(1, 17, 0),
      resultLockAt: vnMidnight(2, 23, 59, 59),
      submittedAt: null,
      completedAt: null,
      status: TaskStatus.SCHEDULED,
      taskLayer: AccountLayer.GRASSROOTS_VILLAGE,
      villageCode: "BUON_A",
      villageName: "Buôn A",
      grassrootsStatus: null,
      reportSummary: null,
      reportAttachments: [],
      reviewedById: null,
      reviewedAt: null,
    },
  ];

  const grassrootsTaskMap = new Map<string, string>();
  for (const gt of grassrootsTasksSeed) {
    const saved = await prisma.task.upsert({
      where: { code: gt.code },
      update: {
        title: gt.title,
        description: gt.description,
        assigneeId: gt.assigneeId,
        creatorId: gt.creatorId,
        approverId: gt.approverId,
        scheduledDate: gt.scheduledDate,
        startAt: gt.startAt,
        dueAt: gt.dueAt,
        resultLockAt: gt.resultLockAt,
        submittedAt: gt.submittedAt,
        completedAt: gt.completedAt,
        status: gt.status,
        taskLayer: gt.taskLayer,
        villageCode: gt.villageCode,
        villageName: gt.villageName,
        grassrootsStatus: gt.grassrootsStatus,
        reportSummary: gt.reportSummary,
        reportAttachments: gt.reportAttachments,
        reviewedById: gt.reviewedById,
        reviewedAt: gt.reviewedAt,
        complexity: Complexity.NORMAL,
        hourType: HourType.PRODUCT,
        estimatedMinutes: 180,
      },
      create: {
        code: gt.code,
        title: gt.title,
        description: gt.description,
        assigneeId: gt.assigneeId,
        creatorId: gt.creatorId,
        approverId: gt.approverId,
        scheduledDate: gt.scheduledDate,
        startAt: gt.startAt,
        dueAt: gt.dueAt,
        resultLockAt: gt.resultLockAt,
        submittedAt: gt.submittedAt,
        completedAt: gt.completedAt,
        status: gt.status,
        taskLayer: gt.taskLayer,
        villageCode: gt.villageCode,
        villageName: gt.villageName,
        grassrootsStatus: gt.grassrootsStatus,
        reportSummary: gt.reportSummary,
        reportAttachments: gt.reportAttachments,
        reviewedById: gt.reviewedById,
        reviewedAt: gt.reviewedAt,
        complexity: Complexity.NORMAL,
        hourType: HourType.PRODUCT,
        estimatedMinutes: 180,
      },
    });
    grassrootsTaskMap.set(gt.code, saved.id);
  }

  const cs1Id = grassrootsTaskMap.get("CS-2026-0001")!;
  const cs2Id = grassrootsTaskMap.get("CS-2026-0002")!;
  const cs4Id = grassrootsTaskMap.get("CS-2026-0004")!;

  // Seed idempotent sample comments with @mention
  const existingCommentsCount = await prisma.taskComment.count({
    where: { taskId: { in: [cs1Id, cs2Id, cs4Id] } },
  });
  let sampleMentionCommentId: string | undefined;
  if (existingCommentsCount === 0) {
    const c1 = await prisma.taskComment.create({
      data: {
        taskId: cs1Id,
        authorId: repCtmtThon1,
        content:
          "Nhờ @Trần Văn Bình phối hợp nhắc bà con xóm trên tập kết rác đúng điểm trước 16h00.",
        mentionedUserIds: [repNdThon1],
      },
    });
    sampleMentionCommentId = c1.id;

    await prisma.taskComment.create({
      data: {
        taskId: cs2Id,
        authorId: deputyNdId,
        content:
          "Đã tiếp nhận báo cáo Thôn 1, @Trần Văn Bình bổ sung thêm chữ ký xác nhận của Ban tự quản thôn nhé.",
        mentionedUserIds: [repNdThon1],
      },
    });

    await prisma.taskComment.create({
      data: {
        taskId: cs4Id,
        authorId: execId,
        content:
          "Đề nghị @Y Blứ Niê chụp bổ sung biên bản họp dân Buôn A có chữ ký chủ tọa để xã tổng hợp.",
        mentionedUserIds: [repCtmtBuonA],
      },
    });
  }

  // Seed idempotent HEART reactions
  const reactionPairs = [
    { taskId: cs1Id, userId: execId },
    { taskId: cs1Id, userId: repNdThon1 },
    { taskId: cs2Id, userId: deputyNdId },
  ];
  for (const r of reactionPairs) {
    await prisma.taskReaction.upsert({
      where: {
        taskId_userId_emoji: {
          taskId: r.taskId,
          userId: r.userId,
          emoji: "HEART",
        },
      },
      update: {},
      create: {
        taskId: r.taskId,
        userId: r.userId,
        emoji: "HEART",
      },
    });
  }

  // Seed idempotent sample notifications
  const existingNotifCount = await prisma.notification.count({
    where: { recipientId: { in: [repNdThon1, repCtmtBuonA, execId] } },
  });
  if (existingNotifCount === 0) {
    await prisma.notification.createMany({
      data: [
        {
          recipientId: repNdThon1,
          actorId: repCtmtThon1,
          type: NotificationType.MENTION,
          taskId: cs1Id,
          commentId: sampleMentionCommentId ?? null,
          title: "Bạn được nhắc tên trong báo cáo Thôn 1",
          body: "Nguyễn Văn An đã nhắc @Trần Văn Bình trong trao đổi về tổng vệ sinh Thôn 1.",
          linkUrl: `/grassroots?taskId=${cs1Id}`,
          isRead: false,
        },
        {
          recipientId: repCtmtBuonA,
          actorId: execId,
          type: NotificationType.REPORT_STATUS,
          taskId: cs4Id,
          title: "Báo cáo Buôn A cần bổ sung thông tin",
          body: "Thủ trưởng cơ quan đề nghị bổ sung biên bản họp dân Buôn A.",
          linkUrl: `/grassroots?taskId=${cs4Id}`,
          isRead: false,
        },
        {
          recipientId: execId,
          actorId: repPnDoanKet,
          type: NotificationType.GRASSROOTS_REPORT,
          taskId: grassrootsTaskMap.get("CS-2026-0003")!,
          title: "Báo cáo cơ sở mới từ Thôn Đoàn Kết",
          body: "Đỗ Thị Giang vừa gửi báo cáo sinh hoạt mô hình '5 không, 3 sạch'.",
          linkUrl: `/grassroots?taskId=${grassrootsTaskMap.get("CS-2026-0003")!}`,
          isRead: false,
        },
      ],
    });
  }

  // 7. Seed idempotent sample GroupChatMessage & GroupChatReadState for both rooms
  const staffTuanId = userMap.get("quachtuandctdv@gmail.com")!;
  const staffCuongId = userMap.get("cuong0989249086@gmail.com")!;

  const existingChatCount = await prisma.groupChatMessage.count();
  if (existingChatCount === 0) {
    const agencyRoot = await prisma.groupChatMessage.create({
      data: {
        roomCode: ChatRoomCode.COMMUNE_AGENCY_GROUP,
        senderId: execId,
        content:
          "Đề nghị các đồng chí trong Ban Thường trực và chuyên viên cơ quan rà soát tiến độ nhiệm vụ tuần, chuẩn bị tài liệu họp giao ban đầu tuần đúng 08h00.",
        mentionedUserIds: [],
        createdAt: vnMidnight(-1, 8, 30),
      },
    });

    await prisma.groupChatMessage.create({
      data: {
        roomCode: ChatRoomCode.COMMUNE_AGENCY_GROUP,
        senderId: deputyNdId,
        content:
          "Khối Hội Nông dân đã tổng hợp xong danh sách rà soát 20 thôn, buôn. Nhờ @Lê Xuân Cường đối chiếu lại biểu mẫu trước 15h00 chiều nay.",
        mentionedUserIds: [staffCuongId],
        replyToId: agencyRoot.id,
        createdAt: vnMidnight(-1, 9, 10),
      },
    });

    const agencyLast = await prisma.groupChatMessage.create({
      data: {
        roomCode: ChatRoomCode.COMMUNE_AGENCY_GROUP,
        senderId: staffTuanId,
        content:
          "Dạ em đã chuẩn bị xong dự thảo báo cáo tuần và tài liệu họp giao ban cơ quan ạ.",
        mentionedUserIds: [],
        replyToId: agencyRoot.id,
        createdAt: vnMidnight(0, 8, 15),
      },
    });

    const grassrootsRoot = await prisma.groupChatMessage.create({
      data: {
        roomCode: ChatRoomCode.GRASSROOTS_ALL_GROUP,
        senderId: execId,
        content:
          "Thông báo tới Ban Công tác Mặt trận và các chi hội đoàn thể 20 thôn, buôn: Đề nghị các thôn, buôn cập nhật kết quả ra quân vệ sinh môi trường và nắm tình hình Nhân dân định kỳ lên hệ thống.",
        mentionedUserIds: [],
        createdAt: vnMidnight(-1, 8, 45),
      },
    });

    const grassrootsSecond = await prisma.groupChatMessage.create({
      data: {
        roomCode: ChatRoomCode.GRASSROOTS_ALL_GROUP,
        senderId: repCtmtThon1,
        content:
          "Báo cáo Thường trực Mặt trận xã, Thôn 1 đã huy động 45 hộ dân ra quân phát quang đường nội thôn. Nhờ @Trần Văn Bình gửi bổ sung danh sách hộ hội viên Nông dân đăng ký mô hình sản xuất.",
        mentionedUserIds: [repNdThon1],
        replyToId: grassrootsRoot.id,
        createdAt: vnMidnight(-1, 14, 20),
      },
    });

    await prisma.groupChatMessage.create({
      data: {
        roomCode: ChatRoomCode.GRASSROOTS_ALL_GROUP,
        senderId: repCtmtBuonA,
        content:
          "Ban Công tác Mặt trận Buôn A đã tổ chức họp dân bình xét và đang hoàn thiện biên bản gửi Mặt trận xã.",
        mentionedUserIds: [],
        replyToId: grassrootsRoot.id,
        createdAt: vnMidnight(0, 9, 5),
      },
    });

    await prisma.groupChatReadState.upsert({
      where: {
        roomCode_userId: {
          roomCode: ChatRoomCode.COMMUNE_AGENCY_GROUP,
          userId: execId,
        },
      },
      update: {
        lastReadAt: vnMidnight(0, 8, 20),
        lastReadMessageId: agencyLast.id,
      },
      create: {
        roomCode: ChatRoomCode.COMMUNE_AGENCY_GROUP,
        userId: execId,
        lastReadAt: vnMidnight(0, 8, 20),
        lastReadMessageId: agencyLast.id,
      },
    });

    await prisma.groupChatReadState.upsert({
      where: {
        roomCode_userId: {
          roomCode: ChatRoomCode.GRASSROOTS_ALL_GROUP,
          userId: execId,
        },
      },
      update: {
        lastReadAt: vnMidnight(-1, 15, 0),
        lastReadMessageId: grassrootsSecond.id,
      },
      create: {
        roomCode: ChatRoomCode.GRASSROOTS_ALL_GROUP,
        userId: execId,
        lastReadAt: vnMidnight(-1, 15, 0),
        lastReadMessageId: grassrootsSecond.id,
      },
    });
  }

  console.log(
    `Seeded ${usersSeed.length} agency users + ${villageRepSeed.length} village reps (${userMap.size} mapped), ${catalogSeed.length} VTVL catalog items (${catalogMap.size} mapped), ${grassrootsTasksSeed.length} grassroots reports, and group chat rooms.`
  );
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
