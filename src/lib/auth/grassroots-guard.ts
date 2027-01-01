import { AccountLayer, Role } from "@prisma/client";
import { prisma } from "@/lib/auth";
import {
  GRASSROOTS_ORG_MAP,
  GrassrootsOrgCode,
  isValidGrassrootsOrgCode,
} from "@/lib/constants/villages";
import { RbacError } from "@/lib/rbac";

export interface GuardUser {
  id: string;
  role: Role;
  accountLayer?: AccountLayer | null;
  orgCode?: string | null;
  villageCode?: string | null;
  permissions?: {
    scope?: "ORG" | "ALL";
    canViewAll?: boolean;
    [key: string]: unknown;
  } | null;
}

export interface GuardTask {
  id?: string;
  assigneeId: string;
  creatorId: string;
  approverId?: string | null;
  taskLayer?: AccountLayer | null;
  villageCode?: string | null;
  grassrootsOrgCode?: string | null;
  orgCode?: string | null;
  assigneeOrgCode?: string | null;
  assignee?: { orgCode?: string | null } | null;
  creator?: { orgCode?: string | null } | null;
}

export interface MentionableUser {
  id: string;
  name: string;
  email: string;
  position: string;
  role: Role;
  accountLayer?: AccountLayer | null;
  orgCode: string;
  villageCode?: string | null;
  villageName?: string | null;
  isActive?: boolean;
  deletedAt?: Date | null;
}

const DEPUTY_MANAGED_GRASSROOTS_ORGS: ReadonlySet<GrassrootsOrgCode> = new Set([
  "HOI_NONG_DAN",
  "HOI_PHU_NU",
  "DOAN_THANH_NIEN",
  "HOI_CCB",
]);

export function isGrassrootsAccount(
  user: Pick<GuardUser, "role" | "accountLayer">
): boolean {
  return (
    user.role === Role.VILLAGE_REP ||
    user.accountLayer === AccountLayer.GRASSROOTS_VILLAGE
  );
}

function resolveTaskOrgCode(task: GuardTask): string | null {
  return (
    task.grassrootsOrgCode ??
    task.orgCode ??
    task.assigneeOrgCode ??
    task.assignee?.orgCode ??
    task.creator?.orgCode ??
    null
  );
}

/**
 * Zero-Trust guard: Chặn tuyệt đối (403) mọi tài khoản tầng cơ sở (VILLAGE_REP / GRASSROOTS_VILLAGE)
 * khi truy cập API hoặc tài nguyên nội bộ tầng cơ quan xã (COMMUNE_AGENCY).
 */
export function assertCommuneAgencyAccess(
  user: Pick<GuardUser, "role" | "accountLayer">
): void {
  if (isGrassrootsAccount(user)) {
    throw new RbacError(
      403,
      "Tài khoản cơ sở thôn/buôn không có quyền truy cập dữ liệu nội bộ cơ quan xã."
    );
  }
}

/**
 * Zero-Trust anti-IDOR: Kiểm tra quyền xem công việc/báo cáo giữa 2 tầng.
 * - VILLAGE_REP: chỉ xem được nhiệm vụ GRASSROOTS_VILLAGE có cùng villageCode HOẶC cùng orgCode.
 *   Tuyệt đối chặn COMMUNE_AGENCY và khối khác ở thôn khác.
 * - COMMUNE_AGENCY: EXECUTIVE, DEPUTY, GUEST xem được toàn bộ; STAFF chỉ xem việc được giao/tạo/duyệt.
 */
export function canViewTask(user: GuardUser, task: GuardTask): boolean {
  if (isGrassrootsAccount(user)) {
    const taskLayer = task.taskLayer ?? AccountLayer.COMMUNE_AGENCY;
    if (taskLayer !== AccountLayer.GRASSROOTS_VILLAGE) {
      return false;
    }

    const sameVillage =
      Boolean(user.villageCode) &&
      Boolean(task.villageCode) &&
      user.villageCode === task.villageCode;

    const taskOrgCode = resolveTaskOrgCode(task);
    const sameOrg =
      Boolean(user.orgCode) &&
      Boolean(taskOrgCode) &&
      user.orgCode === taskOrgCode;

    return sameVillage || sameOrg;
  }

  if (
    user.role === Role.EXECUTIVE ||
    user.role === Role.DEPUTY ||
    user.role === Role.GUEST ||
    (user.role === Role.STAFF && Boolean(user.permissions?.canViewAll))
  ) {
    return true;
  }

  if (
    user.role === Role.STAFF &&
    task.taskLayer === AccountLayer.GRASSROOTS_VILLAGE
  ) {
    return true;
  }

  return (
    task.assigneeId === user.id ||
    task.creatorId === user.id ||
    task.approverId === user.id
  );
}

/**
 * Zero-Trust RBAC: Kiểm tra quyền quản lý tài khoản cơ sở (100 tài khoản tại 20 thôn/buôn x 5 khối).
 * - EXECUTIVE: quản lý toàn bộ 05 khối (BAN_CTMT, HOI_NONG_DAN, HOI_PHU_NU, DOAN_THANH_NIEN, HOI_CCB).
 * - DEPUTY: chỉ quản lý đúng orgCode đoàn thể mình phụ trách (chặn BAN_CTMT và đoàn thể khác).
 * - Các vai trò khác (STAFF, GUEST, VILLAGE_REP): từ chối.
 */
export function canManageGrassrootsUser(
  actor: Pick<GuardUser, "role" | "accountLayer" | "orgCode">,
  targetOrgCode: string
): boolean {
  if (isGrassrootsAccount(actor)) {
    return false;
  }

  if (!isValidGrassrootsOrgCode(targetOrgCode)) {
    return false;
  }

  if (actor.role === Role.EXECUTIVE) {
    return targetOrgCode in GRASSROOTS_ORG_MAP;
  }

  if (actor.role === Role.DEPUTY) {
    if (
      !actor.orgCode ||
      !isValidGrassrootsOrgCode(actor.orgCode) ||
      !DEPUTY_MANAGED_GRASSROOTS_ORGS.has(actor.orgCode)
    ) {
      return false;
    }
    return actor.orgCode === targetOrgCode;
  }

  return false;
}

/**
 * Ném RbacError(403) nếu actor không có quyền quản lý tài khoản cơ sở thuộc targetOrgCode.
 */
export function assertCanManageGrassrootsUser(
  actor: Pick<GuardUser, "role" | "accountLayer" | "orgCode">,
  targetOrgCode: string
): void {
  if (!canManageGrassrootsUser(actor, targetOrgCode)) {
    throw new RbacError(
      403,
      "Bạn không có quyền quản lý tài khoản cơ sở của khối này."
    );
  }
}

/**
 * Lọc cứng danh sách người được @nhắc tên theo đúng phạm vi công việc,
 * tuyệt đối không rò rỉ danh sách cán bộ cơ quan xã ra tài khoản cơ sở.
 */
export function filterMentionableUsers<T extends MentionableUser>(
  actor: GuardUser,
  task: GuardTask,
  allUsers: readonly T[]
): T[] {
  if (actor.role === Role.GUEST) {
    return [];
  }

  if (!canViewTask(actor, task)) {
    return [];
  }

  const activeUsers = allUsers.filter(
    (u) =>
      u.id !== actor.id &&
      u.isActive !== false &&
      !u.deletedAt &&
      u.role !== Role.GUEST
  );

  if (isGrassrootsAccount(actor)) {
    return activeUsers.filter((u) => {
      if (!isGrassrootsAccount(u)) {
        return false;
      }
      const sameVillage =
        Boolean(actor.villageCode) &&
        Boolean(u.villageCode) &&
        actor.villageCode === u.villageCode;
      const sameOrg =
        Boolean(actor.orgCode) &&
        Boolean(u.orgCode) &&
        actor.orgCode === u.orgCode;
      return sameVillage || sameOrg;
    });
  }

  const taskLayer = task.taskLayer ?? AccountLayer.COMMUNE_AGENCY;
  const taskOrgCode = resolveTaskOrgCode(task);

  return activeUsers.filter((u) => {
    if (!isGrassrootsAccount(u)) {
      return true;
    }

    if (taskLayer !== AccountLayer.GRASSROOTS_VILLAGE) {
      return false;
    }

    const matchesTaskVillage =
      Boolean(task.villageCode) &&
      Boolean(u.villageCode) &&
      task.villageCode === u.villageCode;
    const matchesTaskOrg =
      Boolean(taskOrgCode) &&
      Boolean(u.orgCode) &&
      taskOrgCode === u.orgCode;

    return matchesTaskVillage || matchesTaskOrg;
  });
}

/**
 * Trả về danh sách người dùng hợp lệ để @mention trong phạm vi một công việc/báo cáo.
 * Nếu không truyền `allUsers`, tự động truy vấn các tài khoản đang hoạt động từ CSDL.
 */
export async function getMentionableUsers(
  actor: GuardUser,
  task: GuardTask,
  allUsers?: readonly MentionableUser[]
): Promise<MentionableUser[]> {
  if (actor.role === Role.GUEST || !canViewTask(actor, task)) {
    return [];
  }

  const candidates =
    allUsers ??
    (await prisma.user.findMany({
      where: {
        isActive: true,
        deletedAt: null,
        role: { not: Role.GUEST },
      },
      select: {
        id: true,
        name: true,
        email: true,
        position: true,
        role: true,
        accountLayer: true,
        orgCode: true,
        villageCode: true,
        villageName: true,
        isActive: true,
        deletedAt: true,
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }));

  return filterMentionableUsers(actor, task, candidates);
}
