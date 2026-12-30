import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { AccountLayer, Role } from "@prisma/client";

const mockAuth = vi.fn();
const mockUserFindUnique = vi.fn();
const mockUserFindMany = vi.fn();
const mockUserCount = vi.fn();
const mockUserCreate = vi.fn();
const mockUserUpdate = vi.fn();
const mockUserDelete = vi.fn();
const mockTaskFindMany = vi.fn();
const mockTaskCount = vi.fn();
const mockAuditCount = vi.fn();
const mockAuditCreate = vi.fn();

vi.mock("@/lib/auth", () => ({
  auth: () => mockAuth(),
  prisma: {
    user: {
      findUnique: (...args: unknown[]) => mockUserFindUnique(...args),
      findMany: (...args: unknown[]) => mockUserFindMany(...args),
      count: (...args: unknown[]) => mockUserCount(...args),
      create: (...args: unknown[]) => mockUserCreate(...args),
      update: (...args: unknown[]) => mockUserUpdate(...args),
      delete: (...args: unknown[]) => mockUserDelete(...args),
    },
    task: {
      findMany: (...args: unknown[]) => mockTaskFindMany(...args),
      count: (...args: unknown[]) => mockTaskCount(...args),
    },
    auditLog: {
      count: (...args: unknown[]) => mockAuditCount(...args),
      create: (...args: unknown[]) => mockAuditCreate(...args),
    },
  },
}));

import { GET as getUsersHandler, POST as createUserHandler } from "@/app/api/users/route";
import {
  PATCH as patchUserHandler,
  DELETE as deleteUserHandler,
} from "@/app/api/users/[id]/route";
import { GET as getDashboardHandler } from "@/app/api/dashboard/route";

type TestUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  position: string;
  orgCode?: string;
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

function setSessionUser(user: TestUser) {
  mockAuth.mockResolvedValue({ user: { id: user.id } });
  mockUserFindUnique.mockImplementation(
    async ({ where }: { where: { id?: string; email?: string } }) => {
      if (where.id && where.id === user.id) {
        return {
          ...user,
          orgCode: user.orgCode ?? "MTTQ",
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

describe("Staff Management RBAC, Safety Guards, Dashboard Filter & Seed Integrity", () => {
  const execUser: TestUser = {
    id: "user-exec-1",
    email: "lehanhkt01@gmail.com",
    name: "Lê Hồng Hạnh",
    role: Role.EXECUTIVE,
    position: "Chủ tịch Ủy ban MTTQ Việt Nam xã",
    orgCode: "MTTQ",
    vtvlCode: "A15.131.04.LD.01",
  };

  const deputyUser: TestUser = {
    id: "user-dep-1",
    email: "nguyenthimien3@gmail.com",
    name: "Nguyễn Thị Miên",
    role: Role.DEPUTY,
    position: "Phó Chủ tịch Thường trực UBMTTQ xã",
    orgCode: "HOI_NONG_DAN",
  };

  const staffUser: TestUser = {
    id: "user-staff-1",
    email: "quachtuandctdv@gmail.com",
    name: "Quách Minh Tuấn",
    role: Role.STAFF,
    position: "Chuyên viên Cơ quan Ủy ban MTTQ Việt Nam xã",
    orgCode: "MTTQ",
  };

  const guestUser: TestUser = {
    id: "user-guest-1",
    email: "khach.danguy@easupso.com",
    name: "Thường trực Đảng ủy / Đoàn kiểm tra",
    role: Role.GUEST,
    position: "Thường trực Đảng ủy / Đoàn kiểm tra (chỉ xem)",
    orgCode: "MTTQ",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockAuditCreate.mockResolvedValue({ id: "audit-1" });
  });

  describe("1. EXECUTIVE lifecycle: POST / PATCH / Reset Password / Soft-Delete vs Hard-Delete", () => {
    it("EXECUTIVE creates a new staff account (POST /api/users -> 201)", async () => {
      setSessionUser(execUser);

      const createdRecord = {
        id: "user-new-staff",
        email: "canbo.moi@easupso.com",
        name: "Cán bộ Mới",
        position: "Chuyên viên",
        role: Role.STAFF,
        vtvlCode: "A15.131.04.CM.09",
        orgCode: "MTTQ",
        weeklyHoursQuota: 40,
        isActive: true,
        mustChangePassword: true,
        permissions: null,
        deletedAt: null,
        createdAt: new Date(),
      };
      mockUserCreate.mockResolvedValue(createdRecord);

      const req = new NextRequest("http://localhost/api/users", {
        method: "POST",
        body: JSON.stringify({
          email: "canbo.moi@easupso.com",
          name: "Cán bộ Mới",
          position: "Chuyên viên",
          role: Role.STAFF,
          orgCode: "MTTQ",
          vtvlCode: "A15.131.04.CM.09",
          weeklyHoursQuota: 40,
        }),
      });

      const res = await createUserHandler(req);
      expect(res.status).toBe(201);
      const data = await res.json();
      expect(data.user.email).toBe("canbo.moi@easupso.com");
      expect(data.user.mustChangePassword).toBe(true);
      expect(mockUserCreate).toHaveBeenCalledTimes(1);
      expect(mockAuditCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            actorId: execUser.id,
            action: "CREATE_USER",
            entityId: "user-new-staff",
          }),
        })
      );
    });

    it("EXECUTIVE updates info, DEPUTY permissions & resets password with mustChangePassword: true (PATCH /api/users/[id] -> 200)", async () => {
      mockAuth.mockResolvedValue({ user: { id: execUser.id } });
      mockUserFindUnique.mockImplementation(
        async ({ where }: { where: { id?: string } }) => {
          if (where.id === execUser.id) {
            return { ...execUser, isActive: true, deletedAt: null };
          }
          if (where.id === deputyUser.id) {
            return {
              id: deputyUser.id,
              role: Role.DEPUTY,
              isActive: true,
              deletedAt: null,
            };
          }
          return null;
        }
      );

      const updatedPermissions = {
        scope: "ALL",
        canApprove: true,
        canExportReport: true,
        canAssignAll: true,
      };
      mockUserUpdate.mockResolvedValue({
        id: deputyUser.id,
        email: deputyUser.email,
        name: "Nguyễn Thị Miên (Đã cập nhật)",
        position: deputyUser.position,
        role: Role.DEPUTY,
        vtvlCode: "A15.131.04.LD.04",
        orgCode: "HOI_NONG_DAN",
        weeklyHoursQuota: 40,
        isActive: true,
        mustChangePassword: true,
        permissions: updatedPermissions,
        deletedAt: null,
        createdAt: new Date(),
      });

      const req = new NextRequest(`http://localhost/api/users/${deputyUser.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: "Nguyễn Thị Miên (Đã cập nhật)",
          role: Role.DEPUTY,
          permissions: updatedPermissions,
          resetPassword: true,
        }),
      });

      const res = await patchUserHandler(req, makeCtx(deputyUser.id));
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.user.mustChangePassword).toBe(true);
      expect(data.user.permissions).toEqual(updatedPermissions);

      const updateCallArg = mockUserUpdate.mock.calls[0]?.[0] as {
        data: Record<string, unknown>;
      };
      expect(updateCallArg.data.mustChangePassword).toBe(true);
      expect(typeof updateCallArg.data.passwordHash).toBe("string");
      expect(updateCallArg.data.permissions).toEqual(updatedPermissions);
    });

    it("EXECUTIVE soft-deletes user (isActive = false, deletedAt != null) when Task or AuditLog exists", async () => {
      mockAuth.mockResolvedValue({ user: { id: execUser.id } });
      mockUserFindUnique.mockImplementation(
        async ({ where }: { where: { id?: string } }) => {
          if (where.id === execUser.id) {
            return { ...execUser, isActive: true, deletedAt: null };
          }
          if (where.id === staffUser.id) {
            return {
              id: staffUser.id,
              email: staffUser.email,
              name: staffUser.name,
              role: Role.STAFF,
            };
          }
          return null;
        }
      );

      mockTaskCount.mockResolvedValue(3);
      mockAuditCount.mockResolvedValue(0);
      const deletedAt = new Date();
      mockUserUpdate.mockResolvedValue({
        id: staffUser.id,
        email: staffUser.email,
        name: staffUser.name,
        position: staffUser.position,
        role: staffUser.role,
        isActive: false,
        deletedAt,
      });

      const req = new NextRequest(`http://localhost/api/users/${staffUser.id}`, {
        method: "DELETE",
      });
      const res = await deleteUserHandler(req, makeCtx(staffUser.id));
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.mode).toBe("SOFT_DELETED");
      expect(data.user.isActive).toBe(false);
      expect(data.user.deletedAt).not.toBeNull();
      expect(mockUserUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: staffUser.id },
          data: expect.objectContaining({
            isActive: false,
            deletedAt: expect.any(Date),
          }),
        })
      );
      expect(mockUserDelete).not.toHaveBeenCalled();
    });

    it("EXECUTIVE hard-deletes user when no Task or AuditLog exists", async () => {
      mockAuth.mockResolvedValue({ user: { id: execUser.id } });
      mockUserFindUnique.mockImplementation(
        async ({ where }: { where: { id?: string } }) => {
          if (where.id === execUser.id) {
            return { ...execUser, isActive: true, deletedAt: null };
          }
          if (where.id === "user-empty-1") {
            return {
              id: "user-empty-1",
              email: "empty@easupso.com",
              name: "Chưa phát sinh",
              role: Role.STAFF,
            };
          }
          return null;
        }
      );

      mockTaskCount.mockResolvedValue(0);
      mockAuditCount.mockResolvedValue(0);
      mockUserDelete.mockResolvedValue({ id: "user-empty-1" });

      const req = new NextRequest("http://localhost/api/users/user-empty-1", {
        method: "DELETE",
      });
      const res = await deleteUserHandler(req, makeCtx("user-empty-1"));
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.mode).toBe("HARD_DELETED");
      expect(mockUserDelete).toHaveBeenCalledWith({
        where: { id: "user-empty-1" },
      });
      expect(mockUserUpdate).not.toHaveBeenCalled();
    });
  });

  describe("2. Safety Guard: Prevent last active EXECUTIVE self-demotion or self-lock", () => {
    it("Blocks last active EXECUTIVE from self-demoting via PATCH (403)", async () => {
      setSessionUser(execUser);
      mockUserCount.mockResolvedValue(0);

      const req = new NextRequest(`http://localhost/api/users/${execUser.id}`, {
        method: "PATCH",
        body: JSON.stringify({ role: Role.STAFF }),
      });

      const res = await patchUserHandler(req, makeCtx(execUser.id));
      expect(res.status).toBe(403);
      expect(mockUserUpdate).not.toHaveBeenCalled();
    });

    it("Blocks last active EXECUTIVE from self-deactivating via PATCH (403)", async () => {
      setSessionUser(execUser);
      mockUserCount.mockResolvedValue(0);

      const req = new NextRequest(`http://localhost/api/users/${execUser.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: false }),
      });

      const res = await patchUserHandler(req, makeCtx(execUser.id));
      expect(res.status).toBe(403);
      expect(mockUserUpdate).not.toHaveBeenCalled();
    });

    it("Blocks last active EXECUTIVE from self-deleting via DELETE (403)", async () => {
      setSessionUser(execUser);
      mockUserCount.mockResolvedValue(0);

      const req = new NextRequest(`http://localhost/api/users/${execUser.id}`, {
        method: "DELETE",
      });

      const res = await deleteUserHandler(req, makeCtx(execUser.id));
      expect(res.status).toBe(403);
      expect(mockUserDelete).not.toHaveBeenCalled();
      expect(mockUserUpdate).not.toHaveBeenCalled();
    });
  });

  describe("3. Zero-Trust RBAC: DEPUTY, STAFF, GUEST blocked (403) on user mutations & GUEST blocked on GET /api/users", () => {
    it.each([
      ["DEPUTY", deputyUser],
      ["STAFF", staffUser],
      ["GUEST", guestUser],
    ])("%s is blocked with 403 Forbidden on POST, PATCH, DELETE /api/users", async (_label, actor) => {
      setSessionUser(actor);

      const postReq = new NextRequest("http://localhost/api/users", {
        method: "POST",
        body: JSON.stringify({
          email: "test@easupso.com",
          name: "Test",
          position: "Chuyên viên",
          role: Role.STAFF,
          orgCode: "MTTQ",
        }),
      });
      expect((await createUserHandler(postReq)).status).toBe(403);

      const patchReq = new NextRequest(`http://localhost/api/users/${staffUser.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: "Sửa trái phép" }),
      });
      expect((await patchUserHandler(patchReq, makeCtx(staffUser.id))).status).toBe(403);

      const deleteReq = new NextRequest(`http://localhost/api/users/${staffUser.id}`, {
        method: "DELETE",
      });
      expect((await deleteUserHandler(deleteReq, makeCtx(staffUser.id))).status).toBe(403);
    });

    it("GUEST calling GET /api/users is blocked with 403 Forbidden", async () => {
      setSessionUser(guestUser);
      const res = await getUsersHandler();
      expect(res.status).toBe(403);
      expect(mockUserFindMany).not.toHaveBeenCalled();
    });
  });

  describe("4. GET /api/dashboard excludes GUEST and isActive = false accounts", () => {
    it("Passes strict where filter (isActive: true, deletedAt: null, role: { not: GUEST }) and excludes them from staffProgress & workloadHeatmap", async () => {
      setSessionUser(execUser);
      mockTaskFindMany.mockResolvedValue([]);
      mockUserFindMany.mockImplementation(
        async (args?: { where?: Record<string, unknown> }) => {
          const allDbUsers = [
            {
              id: execUser.id,
              name: execUser.name,
              position: execUser.position,
              role: Role.EXECUTIVE,
              weeklyHoursQuota: 40,
              isActive: true,
              deletedAt: null,
            },
            {
              id: staffUser.id,
              name: staffUser.name,
              position: staffUser.position,
              role: Role.STAFF,
              weeklyHoursQuota: 40,
              isActive: true,
              deletedAt: null,
            },
            {
              id: guestUser.id,
              name: guestUser.name,
              position: guestUser.position,
              role: Role.GUEST,
              weeklyHoursQuota: 40,
              isActive: true,
              deletedAt: null,
            },
            {
              id: "user-inactive-1",
              name: "Cán bộ Đã Khóa",
              position: "Chuyên viên",
              role: Role.STAFF,
              weeklyHoursQuota: 40,
              isActive: false,
              deletedAt: new Date(),
            },
          ];

          const where = args?.where ?? {};
          return allDbUsers.filter((u) => {
            if (where.isActive === true && !u.isActive) return false;
            if (where.deletedAt === null && u.deletedAt !== null) return false;
            const roleFilter = where.role as { not?: Role } | undefined;
            if (roleFilter?.not && u.role === roleFilter.not) return false;
            return true;
          });
        }
      );

      const req = new NextRequest("http://localhost/api/dashboard?mode=agency");
      const res = await getDashboardHandler(req);
      expect(res.status).toBe(200);

      expect(mockUserFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            isActive: true,
            deletedAt: null,
            accountLayer: AccountLayer.COMMUNE_AGENCY,
            role: { not: Role.GUEST },
          },
        })
      );

      const data = await res.json();
      const staffIds = (data.staffProgress as Array<{ userId: string }>).map(
        (s) => s.userId
      );
      const heatmapIds = (data.workloadHeatmap as Array<{ userId: string }>).map(
        (w) => w.userId
      );

      expect(staffIds).toContain(execUser.id);
      expect(staffIds).toContain(staffUser.id);
      expect(staffIds).not.toContain(guestUser.id);
      expect(staffIds).not.toContain("user-inactive-1");

      expect(heatmapIds).not.toContain(guestUser.id);
      expect(heatmapIds).not.toContain("user-inactive-1");
    });
  });

  describe("5. Seed & Demo Store integrity: 10 real officials + 01 GUEST, no legacy sample names", () => {
    const expectedRealOfficials = [
      { email: "lehanhkt01@gmail.com", name: "Lê Hồng Hạnh", role: "EXECUTIVE" },
      { email: "nguyenthimien3@gmail.com", name: "Nguyễn Thị Miên", role: "DEPUTY" },
      { email: "bunmisiu@gmail.com", name: "H' Bun Mi Siu", role: "DEPUTY" },
      { email: "dangvantinht@gmail.com", name: "Đặng Văn Tình", role: "DEPUTY" },
      { email: "trunghieuktkt@gmail.com", name: "Đặng Trung Hiếu", role: "DEPUTY" },
      { email: "quachtuandctdv@gmail.com", name: "Quách Minh Tuấn", role: "STAFF" },
      { email: "huuchien22383@gmail.com", name: "Hà Văn Chiến", role: "STAFF" },
      { email: "ngohongxuan81@gmail.com", name: "Ngô Thị Hồng Xuân", role: "STAFF" },
      { email: "cuong0989249086@gmail.com", name: "Lê Xuân Cường", role: "STAFF" },
      { email: "violetvatoi@gmail.com", name: "Thân Thị Hiền", role: "STAFF" },
    ];
    const expectedGuest = {
      email: "khach.danguy@easupso.com",
      role: "GUEST",
    };
    const forbiddenLegacyNames = [
      "Nguyễn Văn Minh",
      "Trần Thị Lan",
      "Lê Quốc Bảo",
      "Phạm Văn Hùng",
    ];

    it.each(["prisma/seed.ts", "prisma/demo-store.ts"])(
      "%s contains all 10 real officials + 01 GUEST and zero legacy sample names",
      (relativePath) => {
        const fullPath = path.resolve(process.cwd(), relativePath);
        const content = fs.readFileSync(fullPath, "utf-8");

        for (const official of expectedRealOfficials) {
          expect(content).toContain(official.email);
          expect(content).toContain(official.name);
          expect(content).toContain(`Role.${official.role}`);
        }

        expect(content).toContain(expectedGuest.email);
        expect(content).toContain(`Role.${expectedGuest.role}`);

        for (const legacyName of forbiddenLegacyNames) {
          expect(content).not.toContain(legacyName);
        }
      }
    );
  });
});
