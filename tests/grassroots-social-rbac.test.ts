import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  AccountLayer,
  GrassrootsReportStatus,
  NotificationType,
  Role,
  TaskStatus,
} from "@prisma/client";

const {
  mockAuth,
  mockUserFindUnique,
  mockUserFindFirst,
  mockUserFindMany,
  mockUserCreate,
  mockTaskFindUnique,
  mockTaskFindFirst,
  mockTaskFindMany,
  mockTaskCreate,
  mockTaskUpdate,
  mockCommentFindMany,
  mockCommentCreate,
  mockReactionFindUnique,
  mockReactionFindMany,
  mockReactionCreate,
  mockReactionDelete,
  mockNotificationCreate,
  mockNotificationCreateMany,
  mockSystemSettingFindUnique,
  mockAuditCreate,
  prismaClientMock,
} = vi.hoisted(() => {
  const mAuth = vi.fn();
  const mUserFindUnique = vi.fn();
  const mUserFindFirst = vi.fn();
  const mUserFindMany = vi.fn();
  const mUserCreate = vi.fn();
  const mUserUpdate = vi.fn();
  const mTaskFindUnique = vi.fn();
  const mTaskFindFirst = vi.fn();
  const mTaskFindMany = vi.fn();
  const mTaskCreate = vi.fn();
  const mTaskUpdate = vi.fn();
  const mCommentFindMany = vi.fn();
  const mCommentCreate = vi.fn();
  const mReactionFindUnique = vi.fn();
  const mReactionFindMany = vi.fn();
  const mReactionCreate = vi.fn();
  const mReactionDelete = vi.fn();
  const mReactionCount = vi.fn();
  const mNotificationCreate = vi.fn();
  const mNotificationCreateMany = vi.fn();
  const mSystemSettingFindUnique = vi.fn();
  const mAuditCreate = vi.fn();

  const client = {
    user: {
      findUnique: (...args: unknown[]) => mUserFindUnique(...args),
      findFirst: (...args: unknown[]) => mUserFindFirst(...args),
      findMany: (...args: unknown[]) => mUserFindMany(...args),
      create: (...args: unknown[]) => mUserCreate(...args),
      update: (...args: unknown[]) => mUserUpdate(...args),
    },
    task: {
      findUnique: (...args: unknown[]) => mTaskFindUnique(...args),
      findFirst: (...args: unknown[]) => mTaskFindFirst(...args),
      findMany: (...args: unknown[]) => mTaskFindMany(...args),
      create: (...args: unknown[]) => mTaskCreate(...args),
      update: (...args: unknown[]) => mTaskUpdate(...args),
    },
    taskComment: {
      findMany: (...args: unknown[]) => mCommentFindMany(...args),
      create: (...args: unknown[]) => mCommentCreate(...args),
    },
    taskReaction: {
      findUnique: (...args: unknown[]) => mReactionFindUnique(...args),
      findMany: (...args: unknown[]) => mReactionFindMany(...args),
      create: (...args: unknown[]) => mReactionCreate(...args),
      delete: (...args: unknown[]) => mReactionDelete(...args),
      count: (...args: unknown[]) => mReactionCount(...args),
    },
    notification: {
      create: (...args: unknown[]) => mNotificationCreate(...args),
      createMany: (...args: unknown[]) => mNotificationCreateMany(...args),
    },
    systemSetting: {
      findUnique: (...args: unknown[]) => mSystemSettingFindUnique(...args),
    },
    auditLog: {
      create: (...args: unknown[]) => mAuditCreate(...args),
    },
    $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
      cb(client)
    ),
  };

  return {
    mockAuth: mAuth,
    mockUserFindUnique: mUserFindUnique,
    mockUserFindFirst: mUserFindFirst,
    mockUserFindMany: mUserFindMany,
    mockUserCreate: mUserCreate,
    mockUserUpdate: mUserUpdate,
    mockTaskFindUnique: mTaskFindUnique,
    mockTaskFindFirst: mTaskFindFirst,
    mockTaskFindMany: mTaskFindMany,
    mockTaskCreate: mTaskCreate,
    mockTaskUpdate: mTaskUpdate,
    mockCommentFindMany: mCommentFindMany,
    mockCommentCreate: mCommentCreate,
    mockReactionFindUnique: mReactionFindUnique,
    mockReactionFindMany: mReactionFindMany,
    mockReactionCreate: mReactionCreate,
    mockReactionDelete: mReactionDelete,
    mockReactionCount: mReactionCount,
    mockNotificationCreate: mNotificationCreate,
    mockNotificationCreateMany: mNotificationCreateMany,
    mockSystemSettingFindUnique: mSystemSettingFindUnique,
    mockAuditCreate: mAuditCreate,
    prismaClientMock: client,
  };
});

vi.mock("@/lib/auth", () => ({
  auth: () => mockAuth(),
  prisma: prismaClientMock,
}));

import {
  assertCommuneAgencyAccess,
  canManageGrassrootsUser,
  canViewTask,
  filterMentionableUsers,
} from "@/lib/auth/grassroots-guard";
import { GET as getDashboardHandler } from "@/app/api/dashboard/route";
import {
  GET as getUsersHandler,
  POST as createUsersHandler,
} from "@/app/api/users/route";
import { GET as getDocxHandler } from "@/app/api/reports/docx/route";
import { GET as getXlsxHandler } from "@/app/api/reports/xlsx/route";
import { GET as getCommuneTaskDetailHandler } from "@/app/api/tasks/[id]/route";
import {
  GET as getCommuneTasksHandler,
  POST as createCommuneTaskHandler,
} from "@/app/api/tasks/route";
import {
  GET as getGrassrootsUsersHandler,
  POST as createGrassrootsUserHandler,
} from "@/app/api/grassroots/users/route";
import { PATCH as patchGrassrootsUserHandler } from "@/app/api/grassroots/users/[id]/route";
import {
  GET as getGrassrootsTasksHandler,
  POST as createGrassrootsTaskHandler,
} from "@/app/api/grassroots/tasks/route";
import { PATCH as reviewGrassrootsTaskHandler } from "@/app/api/grassroots/tasks/[id]/review/route";
import {
  GET as getCommentsHandler,
  POST as postCommentHandler,
} from "@/app/api/tasks/[id]/comments/route";
import { POST as toggleReactionHandler } from "@/app/api/tasks/[id]/reactions/route";
import { GET as getMentionableHandler } from "@/app/api/users/mentionable/route";

type MockUser = {
  id: string;
  email: string;
  name: string;
  position: string;
  role: Role;
  accountLayer: AccountLayer;
  orgCode: string;
  villageCode: string | null;
  villageName: string | null;
  vtvlCode?: string | null;
  weeklyHoursQuota?: number;
  isActive?: boolean;
  mustChangePassword?: boolean;
  permissions?: Record<string, unknown> | null;
  deletedAt?: Date | null;
};

function makeCtx(id: string) {
  return { params: Promise.resolve({ id }) };
}

function setSessionUser(user: MockUser) {
  mockAuth.mockResolvedValue({ user: { id: user.id } });
  mockUserFindUnique.mockImplementation(
    async ({ where }: { where: { id?: string; email?: string } }) => {
      if (where.id === user.id) {
        return {
          ...user,
          vtvlCode: user.vtvlCode ?? null,
          weeklyHoursQuota: user.weeklyHoursQuota ?? 40,
          isActive: user.isActive ?? true,
          mustChangePassword: user.mustChangePassword ?? false,
          permissions: user.permissions ?? null,
          deletedAt: user.deletedAt ?? null,
        };
      }
      return null;
    }
  );
}

describe("Grassroots Zero-Leak RBAC, 2-Axis Scope & Social Collaboration", () => {
  const execUser: MockUser = {
    id: "exec-1",
    email: "lehanhkt01@gmail.com",
    name: "Lê Hồng Hạnh",
    position: "Chủ tịch UBMTTQ xã",
    role: Role.EXECUTIVE,
    accountLayer: AccountLayer.COMMUNE_AGENCY,
    orgCode: "MTTQ",
    villageCode: null,
    villageName: null,
  };

  const deputyNongDan: MockUser = {
    id: "dep-nd-1",
    email: "nguyenthimien3@gmail.com",
    name: "Nguyễn Thị Miên",
    position: "Phó Chủ tịch UBMTTQ / Chủ tịch Hội Nông dân",
    role: Role.DEPUTY,
    accountLayer: AccountLayer.COMMUNE_AGENCY,
    orgCode: "HOI_NONG_DAN",
    villageCode: null,
    villageName: null,
  };

  const staffUser: MockUser = {
    id: "staff-1",
    email: "quachtuandctdv@gmail.com",
    name: "Quách Minh Tuấn",
    position: "Chuyên viên",
    role: Role.STAFF,
    accountLayer: AccountLayer.COMMUNE_AGENCY,
    orgCode: "MTTQ",
    villageCode: null,
    villageName: null,
  };

  const guestUser: MockUser = {
    id: "guest-1",
    email: "khach.danguy@easupso.com",
    name: "Đoàn kiểm tra",
    position: "Khách",
    role: Role.GUEST,
    accountLayer: AccountLayer.COMMUNE_AGENCY,
    orgCode: "MTTQ",
    villageCode: null,
    villageName: null,
  };

  const repThon1NongDan: MockUser = {
    id: "rep-t1-nd",
    email: "nd.thon1@easupso.com",
    name: "Chi hội trưởng ND Thôn 1",
    position: "Chi hội trưởng Nông dân",
    role: Role.VILLAGE_REP,
    accountLayer: AccountLayer.GRASSROOTS_VILLAGE,
    orgCode: "HOI_NONG_DAN",
    villageCode: "THON_1",
    villageName: "Thôn 1",
  };

  const repThon1PhuNu: MockUser = {
    id: "rep-t1-pn",
    email: "pn.thon1@easupso.com",
    name: "Chi hội trưởng PN Thôn 1",
    position: "Chi hội trưởng Phụ nữ",
    role: Role.VILLAGE_REP,
    accountLayer: AccountLayer.GRASSROOTS_VILLAGE,
    orgCode: "HOI_PHU_NU",
    villageCode: "THON_1",
    villageName: "Thôn 1",
  };

  const repThon2NongDan: MockUser = {
    id: "rep-t2-nd",
    email: "nd.thon2@easupso.com",
    name: "Chi hội trưởng ND Thôn 2",
    position: "Chi hội trưởng Nông dân",
    role: Role.VILLAGE_REP,
    accountLayer: AccountLayer.GRASSROOTS_VILLAGE,
    orgCode: "HOI_NONG_DAN",
    villageCode: "THON_2",
    villageName: "Thôn 2",
  };

  const repThon2PhuNu: MockUser = {
    id: "rep-t2-pn",
    email: "pn.thon2@easupso.com",
    name: "Chi hội trưởng PN Thôn 2",
    position: "Chi hội trưởng Phụ nữ",
    role: Role.VILLAGE_REP,
    accountLayer: AccountLayer.GRASSROOTS_VILLAGE,
    orgCode: "HOI_PHU_NU",
    villageCode: "THON_2",
    villageName: "Thôn 2",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockAuditCreate.mockResolvedValue({ id: "audit-1" });
    mockNotificationCreate.mockResolvedValue({ id: "notif-1" });
    mockNotificationCreateMany.mockResolvedValue({ count: 1 });
  });

  describe("1. Zero-Leak: VILLAGE_REP bị chặn 403 trên mọi API cơ quan", () => {
    it("assertCommuneAgencyAccess ném RbacError(403) với VILLAGE_REP", () => {
      expect(() => assertCommuneAgencyAccess(repThon1NongDan)).toThrowError(
        /cơ sở thôn\/buôn/i
      );
    });

    it("Chặn 403 trên /api/dashboard, /api/users, /api/reports/docx, /api/reports/xlsx, /api/tasks, /api/tasks/[communeId]", async () => {
      setSessionUser(repThon1NongDan);

      mockTaskFindUnique.mockResolvedValue({
        id: "commune-task-1",
        code: "CV-2026-0001",
        title: "Nhiệm vụ nội bộ cơ quan",
        assigneeId: staffUser.id,
        creatorId: execUser.id,
        approverId: execUser.id,
        taskLayer: AccountLayer.COMMUNE_AGENCY,
        assignee: { id: staffUser.id, name: staffUser.name, position: staffUser.position, role: staffUser.role },
        creator: { id: execUser.id, name: execUser.name, position: execUser.position, role: execUser.role },
        approver: { id: execUser.id, name: execUser.name, position: execUser.position, role: execUser.role },
        catalog: null,
        evidences: [],
      });

      const resDashboard = await getDashboardHandler(
        new NextRequest("http://localhost/api/dashboard")
      );
      expect(resDashboard.status).toBe(403);

      const resUsersGet = await getUsersHandler();
      expect(resUsersGet.status).toBe(403);

      const resUsersPost = await createUsersHandler(
        new NextRequest("http://localhost/api/users", {
          method: "POST",
          body: JSON.stringify({ email: "a@b.com", name: "A", position: "B", role: Role.STAFF, orgCode: "MTTQ" }),
        })
      );
      expect(resUsersPost.status).toBe(403);

      const resDocx = await getDocxHandler(
        new NextRequest("http://localhost/api/reports/docx")
      );
      expect(resDocx.status).toBe(403);

      const resXlsx = await getXlsxHandler(
        new NextRequest("http://localhost/api/reports/xlsx")
      );
      expect(resXlsx.status).toBe(403);

      const resTasksGet = await getCommuneTasksHandler(
        new NextRequest("http://localhost/api/tasks")
      );
      expect(resTasksGet.status).toBe(403);

      const resTaskDetail = await getCommuneTaskDetailHandler(
        new NextRequest("http://localhost/api/tasks/commune-task-1"),
        makeCtx("commune-task-1")
      );
      expect(resTaskDetail.status).toBe(403);
    });
  });

  describe("2. Phạm vi 2 trục (villageCode === user.villageCode HOẶC orgCode === user.orgCode)", () => {
    const taskThon2PhuNu = {
      id: "gr-t2-pn",
      code: "CS-2026-0001",
      title: "Báo cáo Phụ nữ Thôn 2",
      assigneeId: repThon2PhuNu.id,
      creatorId: repThon2PhuNu.id,
      approverId: null,
      taskLayer: AccountLayer.GRASSROOTS_VILLAGE,
      villageCode: "THON_2",
      assignee: { orgCode: "HOI_PHU_NU" },
      creator: { orgCode: "HOI_PHU_NU" },
    };

    const taskThon1PhuNu = {
      id: "gr-t1-pn",
      code: "CS-2026-0002",
      title: "Báo cáo Phụ nữ Thôn 1",
      assigneeId: repThon1PhuNu.id,
      creatorId: repThon1PhuNu.id,
      approverId: null,
      taskLayer: AccountLayer.GRASSROOTS_VILLAGE,
      villageCode: "THON_1",
      assignee: { orgCode: "HOI_PHU_NU" },
      creator: { orgCode: "HOI_PHU_NU" },
    };

    const taskThon2NongDan = {
      id: "gr-t2-nd",
      code: "CS-2026-0003",
      title: "Báo cáo Nông dân Thôn 2",
      assigneeId: repThon2NongDan.id,
      creatorId: repThon2NongDan.id,
      approverId: null,
      taskLayer: AccountLayer.GRASSROOTS_VILLAGE,
      villageCode: "THON_2",
      assignee: { orgCode: "HOI_NONG_DAN" },
      creator: { orgCode: "HOI_NONG_DAN" },
    };

    const communeTask = {
      id: "commune-1",
      assigneeId: staffUser.id,
      creatorId: execUser.id,
      approverId: execUser.id,
      taskLayer: AccountLayer.COMMUNE_AGENCY,
      villageCode: null,
      assignee: { orgCode: "MTTQ" },
      creator: { orgCode: "MTTQ" },
    };

    it("canViewTask cho phép cùng thôn hoặc cùng khối, chặn khác thôn + khác khối và chặn COMMUNE_AGENCY", () => {
      // Cùng thôn (THON_1), khác khối (HOI_PHU_NU vs HOI_NONG_DAN) -> TRUE
      expect(canViewTask(repThon1NongDan, taskThon1PhuNu)).toBe(true);
      // Khác thôn (THON_2 vs THON_1), cùng khối (HOI_NONG_DAN) -> TRUE
      expect(canViewTask(repThon1NongDan, taskThon2NongDan)).toBe(true);
      // Khác thôn (THON_2 vs THON_1) VÀ khác khối (HOI_PHU_NU vs HOI_NONG_DAN) -> FALSE
      expect(canViewTask(repThon1NongDan, taskThon2PhuNu)).toBe(false);
      // Công việc cơ quan xã -> FALSE
      expect(canViewTask(repThon1NongDan, communeTask)).toBe(false);
      // STAFF cơ quan xã có quyền canViewAll -> TRUE (được xem/thả tim/bình luận)
      expect(
        canViewTask(
          {
            id: "staff-viewer-2",
            role: Role.STAFF,
            accountLayer: AccountLayer.COMMUNE_AGENCY,
            orgCode: "MTTQ",
            permissions: {
              scope: "ALL",
              canApprove: false,
              canExportReport: false,
              canAssignAll: false,
              canViewAll: true,
            },
          },
          communeTask
        )
      ).toBe(true);
      // STAFF thường không có canViewAll -> FALSE với việc người khác
      expect(
        canViewTask(
          {
            id: "staff-normal-2",
            role: Role.STAFF,
            accountLayer: AccountLayer.COMMUNE_AGENCY,
            orgCode: "MTTQ",
          },
          communeTask
        )
      ).toBe(false);
    });

    it("GET /api/grassroots/tasks áp dụng bộ lọc Prisma 2 trục cho VILLAGE_REP", async () => {
      setSessionUser(repThon1NongDan);
      mockTaskFindMany.mockResolvedValue([]);

      const res = await getGrassrootsTasksHandler(
        new NextRequest("http://localhost/api/grassroots/tasks")
      );
      expect(res.status).toBe(200);
      expect(mockTaskFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            AND: expect.arrayContaining([
              { taskLayer: AccountLayer.GRASSROOTS_VILLAGE },
              {
                OR: [
                  { villageCode: "THON_1" },
                  {
                    OR: [
                      { grassrootsOrgCode: "HOI_NONG_DAN" },
                      { assignee: { orgCode: "HOI_NONG_DAN" } },
                      { creator: { orgCode: "HOI_NONG_DAN" } },
                    ],
                  },
                ],
              },
            ]),
          },
        })
      );
    });

    it("VILLAGE_REP bị chặn 403 khi xem/bình luận/thả tim/mention trên công việc khác thôn + khác khối", async () => {
      setSessionUser(repThon1NongDan);
      mockTaskFindUnique.mockResolvedValue(taskThon2PhuNu);

      const resGetComments = await getCommentsHandler(
        new NextRequest("http://localhost/api/tasks/gr-t2-pn/comments"),
        makeCtx("gr-t2-pn")
      );
      expect(resGetComments.status).toBe(403);

      const resPostComment = await postCommentHandler(
        new NextRequest("http://localhost/api/tasks/gr-t2-pn/comments", {
          method: "POST",
          body: JSON.stringify({ content: "Xin chào" }),
        }),
        makeCtx("gr-t2-pn")
      );
      expect(resPostComment.status).toBe(403);

      const resReaction = await toggleReactionHandler(
        new NextRequest("http://localhost/api/tasks/gr-t2-pn/reactions", {
          method: "POST",
        }),
        makeCtx("gr-t2-pn")
      );
      expect(resReaction.status).toBe(403);

      const resMentionable = await getMentionableHandler(
        new NextRequest(
          "http://localhost/api/users/mentionable?taskId=gr-t2-pn"
        )
      );
      expect(resMentionable.status).toBe(403);
    });
  });

  describe("3. Phân cấp quản trị: EXECUTIVE (05 khối) vs DEPUTY (đúng orgCode đoàn thể)", () => {
    it("canManageGrassrootsUser: EXECUTIVE quản cả 05 khối; DEPUTY chỉ quản đúng orgCode đoàn thể mình", () => {
      const all5Orgs = [
        "BAN_CTMT",
        "HOI_NONG_DAN",
        "HOI_PHU_NU",
        "DOAN_THANH_NIEN",
        "HOI_CCB",
      ];
      for (const org of all5Orgs) {
        expect(canManageGrassrootsUser(execUser, org)).toBe(true);
      }

      expect(canManageGrassrootsUser(deputyNongDan, "HOI_NONG_DAN")).toBe(true);
      expect(canManageGrassrootsUser(deputyNongDan, "BAN_CTMT")).toBe(false);
      expect(canManageGrassrootsUser(deputyNongDan, "HOI_PHU_NU")).toBe(false);
      expect(canManageGrassrootsUser(deputyNongDan, "DOAN_THANH_NIEN")).toBe(false);
      expect(canManageGrassrootsUser(deputyNongDan, "HOI_CCB")).toBe(false);

      expect(canManageGrassrootsUser(staffUser, "HOI_NONG_DAN")).toBe(false);
      expect(canManageGrassrootsUser(guestUser, "HOI_NONG_DAN")).toBe(false);
      expect(canManageGrassrootsUser(repThon1NongDan, "HOI_NONG_DAN")).toBe(false);
    });

    it("EXECUTIVE tạo tài khoản BAN_CTMT thành công (201); DEPUTY bị chặn 403 khi tạo/sửa BAN_CTMT hoặc đoàn thể khác", async () => {
      // EXECUTIVE creates BAN_CTMT account -> 201
      setSessionUser(execUser);
      mockUserFindFirst.mockResolvedValue(null);
      mockUserCreate.mockResolvedValue({
        id: "new-ctmt-1",
        email: "ctmt.thon1@easupso.com",
        name: "Trưởng ban CTMT Thôn 1",
        position: "Trưởng Ban Công tác Mặt trận",
        role: Role.VILLAGE_REP,
        orgCode: "BAN_CTMT",
        accountLayer: AccountLayer.GRASSROOTS_VILLAGE,
        villageCode: "THON_1",
        villageName: "Thôn 1",
        isActive: true,
        mustChangePassword: true,
        deletedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const resExecCreate = await createGrassrootsUserHandler(
        new NextRequest("http://localhost/api/grassroots/users", {
          method: "POST",
          body: JSON.stringify({
            name: "Trưởng ban CTMT Thôn 1",
            email: "ctmt.thon1@easupso.com",
            orgCode: "BAN_CTMT",
            villageCode: "THON_1",
          }),
        })
      );
      expect(resExecCreate.status).toBe(201);

      // DEPUTY (HOI_NONG_DAN) tries to create BAN_CTMT -> 403
      setSessionUser(deputyNongDan);
      const resDepBanCtmt = await createGrassrootsUserHandler(
        new NextRequest("http://localhost/api/grassroots/users", {
          method: "POST",
          body: JSON.stringify({
            name: "Trưởng ban CTMT Thôn 2",
            email: "ctmt.thon2@easupso.com",
            orgCode: "BAN_CTMT",
            villageCode: "THON_2",
          }),
        })
      );
      expect(resDepBanCtmt.status).toBe(403);

      // DEPUTY (HOI_NONG_DAN) tries to create HOI_PHU_NU -> 403
      const resDepPhuNu = await createGrassrootsUserHandler(
        new NextRequest("http://localhost/api/grassroots/users", {
          method: "POST",
          body: JSON.stringify({
            name: "Chi hội trưởng PN Thôn 3",
            email: "pn.thon3@easupso.com",
            orgCode: "HOI_PHU_NU",
            villageCode: "THON_3",
          }),
        })
      );
      expect(resDepPhuNu.status).toBe(403);

      // DEPUTY (HOI_NONG_DAN) tries to PATCH a HOI_PHU_NU user -> 403
      mockUserFindFirst.mockResolvedValue({
        id: repThon1PhuNu.id,
        email: repThon1PhuNu.email,
        orgCode: "HOI_PHU_NU",
        villageCode: "THON_1",
        isActive: true,
      });
      const resDepPatchPhuNu = await patchGrassrootsUserHandler(
        new NextRequest("http://localhost/api/grassroots/users/rep-t1-pn", {
          method: "PATCH",
          body: JSON.stringify({ name: "Đổi tên trái phép" }),
        }),
        makeCtx(repThon1PhuNu.id)
      );
      expect(resDepPatchPhuNu.status).toBe(403);

      // DEPUTY (HOI_NONG_DAN) creates HOI_NONG_DAN -> 201
      mockUserFindFirst.mockResolvedValue(null);
      mockUserCreate.mockResolvedValue({
        id: "new-nd-3",
        email: "nd.thon3@easupso.com",
        name: "Chi hội trưởng ND Thôn 3",
        position: "Chi hội trưởng Nông dân",
        role: Role.VILLAGE_REP,
        orgCode: "HOI_NONG_DAN",
        accountLayer: AccountLayer.GRASSROOTS_VILLAGE,
        villageCode: "THON_3",
        villageName: "Thôn 3",
        isActive: true,
        mustChangePassword: true,
        deletedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      const resDepOwnOrg = await createGrassrootsUserHandler(
        new NextRequest("http://localhost/api/grassroots/users", {
          method: "POST",
          body: JSON.stringify({
            name: "Chi hội trưởng ND Thôn 3",
            email: "nd.thon3@easupso.com",
            orgCode: "HOI_NONG_DAN",
            villageCode: "THON_3",
          }),
        })
      );
      expect(resDepOwnOrg.status).toBe(201);

      // VILLAGE_REP bị chặn 403 khi gọi GET /api/grassroots/users
      setSessionUser(repThon1NongDan);
      const resRepGet = await getGrassrootsUsersHandler(
        new NextRequest("http://localhost/api/grassroots/users")
      );
      expect(resRepGet.status).toBe(403);
    });

    it("DEPUTY chỉ duyệt được báo cáo cơ sở thuộc orgCode mình, bị chặn 403 khi duyệt đoàn thể khác", async () => {
      setSessionUser(deputyNongDan);
      mockTaskFindFirst.mockResolvedValue({
        id: "gr-t1-pn",
        taskLayer: AccountLayer.GRASSROOTS_VILLAGE,
        creator: { id: repThon1PhuNu.id, name: repThon1PhuNu.name, orgCode: "HOI_PHU_NU" },
        assignee: { id: repThon1PhuNu.id, orgCode: "HOI_PHU_NU" },
      });

      const resForbidden = await reviewGrassrootsTaskHandler(
        new NextRequest("http://localhost/api/grassroots/tasks/gr-t1-pn/review", {
          method: "PATCH",
          body: JSON.stringify({ grassrootsStatus: GrassrootsReportStatus.APPROVED }),
        }),
        makeCtx("gr-t1-pn")
      );
      expect(resForbidden.status).toBe(403);

      // Same orgCode (HOI_NONG_DAN) -> 200
      mockTaskFindFirst.mockResolvedValue({
        id: "gr-t1-nd",
        code: "CS-2026-0099",
        title: "Báo cáo ND Thôn 1",
        taskLayer: AccountLayer.GRASSROOTS_VILLAGE,
        creator: { id: repThon1NongDan.id, name: repThon1NongDan.name, orgCode: "HOI_NONG_DAN" },
        assignee: { id: repThon1NongDan.id, orgCode: "HOI_NONG_DAN" },
      });
      mockTaskUpdate.mockResolvedValue({
        id: "gr-t1-nd",
        grassrootsStatus: GrassrootsReportStatus.APPROVED,
        status: TaskStatus.COMPLETED,
        creator: repThon1NongDan,
        assignee: repThon1NongDan,
        reviewer: deputyNongDan,
      });

      const resOk = await reviewGrassrootsTaskHandler(
        new NextRequest("http://localhost/api/grassroots/tasks/gr-t1-nd/review", {
          method: "PATCH",
          body: JSON.stringify({
            grassrootsStatus: GrassrootsReportStatus.APPROVED,
            reviewNote: "Đã duyệt báo cáo",
          }),
        }),
        makeCtx("gr-t1-nd")
      );
      expect(resOk.status).toBe(200);
    });
  });

  describe("4. Social Collaboration, Notifications, Grassroots No-T+1 Lock & Agency KPI Isolation", () => {
    it("filterMentionableUsers lọc đúng phạm vi 2 trục, không rò rỉ cán bộ cơ quan xã ra VILLAGE_REP", () => {
      const taskThon1NongDan = {
        id: "gr-t1-nd",
        assigneeId: repThon1NongDan.id,
        creatorId: repThon1NongDan.id,
        taskLayer: AccountLayer.GRASSROOTS_VILLAGE,
        villageCode: "THON_1",
        assignee: { orgCode: "HOI_NONG_DAN" },
        creator: { orgCode: "HOI_NONG_DAN" },
      };

      const allUsers = [
        execUser,
        deputyNongDan,
        staffUser,
        guestUser,
        repThon1NongDan,
        repThon1PhuNu,
        repThon2NongDan,
        repThon2PhuNu,
      ];

      const mentionable = filterMentionableUsers(
        repThon1NongDan,
        taskThon1NongDan,
        allUsers
      );
      const ids = mentionable.map((u) => u.id);

      // Chỉ thấy repThon1PhuNu (cùng thôn) và repThon2NongDan (cùng khối)
      expect(ids).toContain(repThon1PhuNu.id);
      expect(ids).toContain(repThon2NongDan.id);
      // Tuyệt đối không rò rỉ cán bộ xã, GUEST, bản thân, hay thôn khác + khối khác
      expect(ids).not.toContain(execUser.id);
      expect(ids).not.toContain(deputyNongDan.id);
      expect(ids).not.toContain(staffUser.id);
      expect(ids).not.toContain(guestUser.id);
      expect(ids).not.toContain(repThon2PhuNu.id);
      expect(ids).not.toContain(repThon1NongDan.id);
    });

    it("POST /api/tasks/[id]/comments lọc mention hợp lệ và sinh Notification(MENTION)", async () => {
      setSessionUser(repThon1NongDan);
      mockTaskFindUnique.mockResolvedValue({
        id: "gr-t1-nd",
        code: "CS-2026-0010",
        title: "Báo cáo sản xuất Thôn 1",
        assigneeId: repThon1NongDan.id,
        creatorId: repThon1NongDan.id,
        approverId: null,
        taskLayer: AccountLayer.GRASSROOTS_VILLAGE,
        villageCode: "THON_1",
        assignee: { orgCode: "HOI_NONG_DAN" },
        creator: { orgCode: "HOI_NONG_DAN" },
      });

      mockUserFindMany.mockResolvedValue([
        execUser,
        repThon1PhuNu,
        repThon2NongDan,
        repThon2PhuNu,
      ]);

      mockCommentCreate.mockResolvedValue({
        id: "cmt-1",
        taskId: "gr-t1-nd",
        authorId: repThon1NongDan.id,
        content: "Nhờ @Chi hội trưởng PN Thôn 1 phối hợp",
        mentionedUserIds: [repThon1PhuNu.id],
        author: repThon1NongDan,
        createdAt: new Date(),
      });

      mockCommentFindMany.mockResolvedValue([]);
      mockReactionFindMany.mockResolvedValue([]);

      const res = await postCommentHandler(
        new NextRequest("http://localhost/api/tasks/gr-t1-nd/comments", {
          method: "POST",
          body: JSON.stringify({
            content: "Nhờ @Chi hội trưởng PN Thôn 1 phối hợp",
            // Cố tình gửi kèm ID ngoài phạm vi (execUser, repThon2PhuNu)
            mentionedUserIds: [repThon1PhuNu.id, execUser.id, repThon2PhuNu.id],
          }),
        }),
        makeCtx("gr-t1-nd")
      );

      expect(res.status).toBe(201);
      expect(mockCommentCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            mentionedUserIds: [repThon1PhuNu.id],
          }),
        })
      );
      expect(mockNotificationCreateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: [
            expect.objectContaining({
              recipientId: repThon1PhuNu.id,
              actorId: repThon1NongDan.id,
              type: NotificationType.MENTION,
              taskId: "gr-t1-nd",
              commentId: "cmt-1",
            }),
          ],
        })
      );
    });

    it("POST /api/tasks/[id]/reactions toggle đúng { liked, count }", async () => {
      setSessionUser(repThon1NongDan);
      mockTaskFindUnique.mockResolvedValue({
        id: "gr-t1-nd",
        assigneeId: repThon1NongDan.id,
        creatorId: repThon1NongDan.id,
        approverId: null,
        taskLayer: AccountLayer.GRASSROOTS_VILLAGE,
        villageCode: "THON_1",
        assignee: { orgCode: "HOI_NONG_DAN" },
        creator: { orgCode: "HOI_NONG_DAN" },
      });

      // Chưa thả tim -> liked: true, count: 1
      mockReactionFindUnique.mockResolvedValueOnce(null);
      mockReactionCreate.mockResolvedValueOnce({ id: "react-1" });
      mockReactionFindMany.mockResolvedValueOnce([
        {
          user: {
            id: repThon1NongDan.id,
            name: repThon1NongDan.name,
            position: repThon1NongDan.position,
          },
        },
      ]);

      const resLike = await toggleReactionHandler(
        new NextRequest("http://localhost/api/tasks/gr-t1-nd/reactions", {
          method: "POST",
        }),
        makeCtx("gr-t1-nd")
      );
      expect(resLike.status).toBe(200);
      expect(await resLike.json()).toEqual({
        liked: true,
        count: 1,
        users: [
          {
            id: repThon1NongDan.id,
            name: repThon1NongDan.name,
            position: repThon1NongDan.position,
          },
        ],
      });

      // Đã thả tim -> liked: false, count: 0
      mockReactionFindUnique.mockResolvedValueOnce({ id: "react-1" });
      mockReactionDelete.mockResolvedValueOnce({ id: "react-1" });
      mockReactionFindMany.mockResolvedValueOnce([]);

      const resUnlike = await toggleReactionHandler(
        new NextRequest("http://localhost/api/tasks/gr-t1-nd/reactions", {
          method: "POST",
        }),
        makeCtx("gr-t1-nd")
      );
      expect(resUnlike.status).toBe(200);
      expect(await resUnlike.json()).toEqual({
        liked: false,
        count: 0,
        users: [],
      });
    });

    it("POST /api/tasks tạo việc mới giao cho cán bộ khác sinh Notification(NEW_TASK)", async () => {
      mockAuth.mockResolvedValue({ user: { id: execUser.id } });
      mockUserFindUnique.mockImplementation(
        async ({ where }: { where: { id?: string } }) => {
          if (where.id === execUser.id) {
            return { ...execUser, isActive: true, deletedAt: null };
          }
          if (where.id === staffUser.id) {
            return { id: staffUser.id, isActive: true, orgCode: staffUser.orgCode };
          }
          return null;
        }
      );
      mockSystemSettingFindUnique.mockResolvedValue(null);
      mockTaskCreate.mockResolvedValue({
        id: "commune-new-1",
        code: "CV-2026-8888-123",
        title: "Chuẩn bị hội nghị MTTQ",
        assigneeId: staffUser.id,
        creatorId: execUser.id,
        scheduledDate: new Date("2026-12-31T00:00:00.000Z"),
        dueAt: new Date("2026-12-31T10:00:00.000Z"),
        resultLockAt: new Date("2027-01-01T16:59:59.999Z"),
        status: TaskStatus.SCHEDULED,
        assignee: staffUser,
        creator: execUser,
      });

      const res = await createCommuneTaskHandler(
        new NextRequest("http://localhost/api/tasks", {
          method: "POST",
          body: JSON.stringify({
            title: "Chuẩn bị hội nghị MTTQ",
            assigneeId: staffUser.id,
            scheduledDate: "2099-01-15",
            startAt: "2099-01-15T08:00:00+07:00",
            dueAt: "2099-01-15T17:00:00+07:00",
          }),
        })
      );

      expect(res.status).toBe(201);
      expect(mockNotificationCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            recipientId: staffUser.id,
            actorId: execUser.id,
            type: NotificationType.NEW_TASK,
            taskId: "commune-new-1",
          }),
        })
      );
    });

    it("Báo cáo cơ sở không bị khóa T+1 (cho phép ngày quá khứ & resultLockAt = +30 ngày) và không làm sai lệch KPI 10 cán bộ cơ quan", async () => {
      // 1. Grassroots report allows past scheduledDate and sets flexible +30 day resultLockAt
      setSessionUser(repThon1NongDan);
      mockUserFindMany.mockResolvedValue([{ id: execUser.id }, { id: deputyNongDan.id }]);
      mockTaskCreate.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
        id: "gr-past-1",
        ...data,
        creator: repThon1NongDan,
        assignee: repThon1NongDan,
      }));

      const resGrassroots = await createGrassrootsTaskHandler(
        new NextRequest("http://localhost/api/grassroots/tasks", {
          method: "POST",
          body: JSON.stringify({
            title: "Báo cáo tổng kết tháng trước tại Thôn 1",
            scheduledDate: "2020-01-15",
            reportSummary: "Đã hoàn thành tuyên truyền tại thôn",
          }),
        })
      );

      expect(resGrassroots.status).toBe(201);
      const createCall = mockTaskCreate.mock.calls[0][0] as {
        data: { dueAt: Date; resultLockAt: Date; taskLayer: AccountLayer };
      };
      expect(createCall.data.taskLayer).toBe(AccountLayer.GRASSROOTS_VILLAGE);
      const diffDays =
        (createCall.data.resultLockAt.getTime() - createCall.data.dueAt.getTime()) /
        (24 * 60 * 60 * 1000);
      expect(diffDays).toBeGreaterThanOrEqual(29);

      // 2. Dashboard KPI strictly filters taskLayer: COMMUNE_AGENCY & accountLayer: COMMUNE_AGENCY
      setSessionUser(execUser);
      mockTaskFindMany.mockResolvedValue([]);
      mockUserFindMany.mockResolvedValue([]);

      const resDash = await getDashboardHandler(
        new NextRequest("http://localhost/api/dashboard")
      );
      expect(resDash.status).toBe(200);
      expect(mockTaskFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            AND: expect.arrayContaining([
              { taskLayer: AccountLayer.COMMUNE_AGENCY },
            ]),
          },
        })
      );
      expect(mockUserFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            accountLayer: AccountLayer.COMMUNE_AGENCY,
          }),
        })
      );
    });
  });
});
