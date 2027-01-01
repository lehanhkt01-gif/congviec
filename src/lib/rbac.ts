import { Prisma, Role, TaskStatus } from "@prisma/client";
import { auth, prisma } from "@/lib/auth";

export interface DeputyPermissions {
  scope: "ORG" | "ALL";
  canApprove: boolean;
  canExportReport: boolean;
  canAssignAll: boolean;
  canManageStaffTasks?: boolean;
  canViewAll?: boolean;
}

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  position: string;
  orgCode?: string;
  villageCode?: string | null;
  villageName?: string | null;
  avatarUrl?: string | null;
  vtvlCode?: string | null;
  weeklyHoursQuota?: number;
  mustChangePassword?: boolean;
  permissions?: DeputyPermissions | null;
}

export class RbacError extends Error {
  readonly statusCode: 401 | 403;

  constructor(statusCode: 401 | 403, message: string) {
    super(message);
    this.name = "RbacError";
    this.statusCode = statusCode;
  }
}

/**
 * Verifies the server-side session and confirms the user is active in PostgreSQL.
 * Throws RbacError(401) if unauthenticated or deactivated.
 */
export async function requireSession(): Promise<SessionUser> {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    throw new RbacError(401, "Yêu cầu đăng nhập để tiếp tục.");
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      position: true,
      orgCode: true,
      villageCode: true,
      villageName: true,
      avatarUrl: true,
      vtvlCode: true,
      weeklyHoursQuota: true,
      isActive: true,
      mustChangePassword: true,
      permissions: true,
      deletedAt: true,
    },
  });

  if (!dbUser || !dbUser.isActive || dbUser.deletedAt) {
    throw new RbacError(401, "Tài khoản không tồn tại hoặc đã bị khóa.");
  }

  return {
    id: dbUser.id,
    email: dbUser.email,
    name: dbUser.name,
    role: dbUser.role,
    position: dbUser.position,
    orgCode: dbUser.orgCode,
    villageCode: dbUser.villageCode,
    villageName: dbUser.villageName,
    avatarUrl: dbUser.avatarUrl,
    vtvlCode: dbUser.vtvlCode,
    weeklyHoursQuota: dbUser.weeklyHoursQuota,
    mustChangePassword: dbUser.mustChangePassword,
    permissions: (dbUser.permissions as DeputyPermissions | null) ?? null,
  };
}

/**
 * Enforces Zero-Trust RBAC by checking allowed roles on the server.
 * GUEST is read-only 100% and must never be passed into mutating role checks.
 */
export async function requireRole(allowedRoles: Role[]): Promise<SessionUser> {
  const user = await requireSession();

  if (!allowedRoles.includes(user.role)) {
    throw new RbacError(
      403,
      "Bạn không có quyền thực hiện thao tác này."
    );
  }

  return user;
}

/**
 * Returns true if the user is a read-only GUEST.
 */
export function isGuest(user: Pick<SessionUser, "role">): boolean {
  return user.role === Role.GUEST;
}

/**
 * Only EXECUTIVE (Thủ trưởng cơ quan) may manage users (create/update/deactivate/permissions).
 */
export function canManageUsers(user: Pick<SessionUser, "role">): boolean {
  return user.role === Role.EXECUTIVE;
}

/**
 * Anti-IDOR check for reading a single task.
 * EXECUTIVE, DEPUTY, and GUEST (read-only) can view all agency tasks;
 * STAFF can only view tasks they are assigned to, created, or approve,
 * unless explicitly granted `permissions.canViewAll`.
 */
export function canViewTask(
  user: Pick<SessionUser, "id" | "role" | "permissions">,
  task: {
    assigneeId: string;
    creatorId: string;
    approverId?: string | null;
  }
): boolean {
  if (
    user.role === Role.EXECUTIVE ||
    user.role === Role.DEPUTY ||
    user.role === Role.GUEST ||
    (user.role === Role.STAFF && Boolean(user.permissions?.canViewAll))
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
 * Checks whether the user may edit or delete original task metadata.
 * Enforces GUEST read-only 100%, respects hard definition lock, and checks DEPUTY permissions.
 */
export function canEditTaskDefinition(
  user: Pick<SessionUser, "id" | "role" | "orgCode" | "permissions">,
  task: {
    assigneeId: string;
    creatorId: string;
    isDefinitionLocked?: boolean;
    assigneeOrgCode?: string | null;
    within24h?: boolean;
  }
): boolean {
  if (user.role === Role.GUEST) {
    return false;
  }

  if (user.role === Role.EXECUTIVE) {
    return true;
  }

  if (
    (user.role === Role.DEPUTY || user.role === Role.STAFF) &&
    user.permissions?.canManageStaffTasks
  ) {
    const perms = user.permissions;
    if (
      perms.scope === "ORG" &&
      task.assigneeOrgCode &&
      user.orgCode &&
      task.assigneeOrgCode !== user.orgCode
    ) {
      return false;
    }
    return true;
  }

  // Within 24h of creation, creator can always edit/delete their own created task
  if (task.within24h && task.creatorId === user.id) {
    return true;
  }

  if (task.isDefinitionLocked) {
    return false;
  }

  if (user.role === Role.DEPUTY) {
    return task.creatorId === user.id || task.assigneeId === user.id;
  }

  return task.creatorId === user.id && task.assigneeId === user.id;
}

/**
 * Checks whether the user may create/assign a task to a target assignee.
 */
export function canAssignTaskToUser(
  user: Pick<SessionUser, "id" | "role" | "orgCode" | "permissions">,
  targetUser: { id: string; orgCode?: string | null }
): boolean {
  if (user.role === Role.GUEST) {
    return false;
  }
  if (user.role === Role.EXECUTIVE) {
    return true;
  }
  if (targetUser.id === user.id) {
    return true;
  }
  if (user.role === Role.DEPUTY || user.role === Role.STAFF) {
    const perms = user.permissions;
    if (!perms?.canAssignAll && !perms?.canManageStaffTasks) {
      return false;
    }
    if (
      perms.scope === "ORG" &&
      targetUser.orgCode &&
      user.orgCode &&
      targetUser.orgCode !== user.orgCode
    ) {
      return false;
    }
    return true;
  }
  return false;
}

/**
 * Checks whether the user may submit task execution results and evidence.
 * Enforces GUEST read-only 100% and respects hard result lock.
 */
export function canSubmitResult(
  user: Pick<SessionUser, "id" | "role">,
  task: {
    assigneeId: string;
    isResultLocked?: boolean;
    status?: TaskStatus;
  }
): boolean {
  if (user.role === Role.GUEST || task.isResultLocked) {
    return false;
  }

  if (task.status === TaskStatus.INCOMPLETE_OVERDUE) {
    return false;
  }

  return task.assigneeId === user.id;
}

/**
 * Checks whether the user may approve, return, or evaluate a task.
 * Only EXECUTIVE and DEPUTY may approve; GUEST and STAFF are forbidden.
 */
export function canApproveTask(
  user: Pick<SessionUser, "id" | "role" | "permissions">,
  task: {
    assigneeId: string;
    approverId?: string | null;
  }
): boolean {
  if (user.role === Role.GUEST) {
    return false;
  }

  if (user.role === Role.STAFF) {
    // STAFF can never self-approve their own task; only approve others' tasks if explicitly granted canApprove
    if (task.assigneeId === user.id) {
      return false;
    }
    return Boolean(user.permissions?.canApprove);
  }

  if (user.role === Role.EXECUTIVE) {
    return true;
  }

  // DEPUTY can approve tasks assigned to others or explicitly assigned to them as approver
  return task.assigneeId !== user.id || task.approverId === user.id;
}

/**
 * Builds a Prisma TaskWhereInput scope for DB queries to prevent IDOR.
 */
export function buildTaskWhereScope(
  user: Pick<SessionUser, "id" | "role" | "permissions">
): Prisma.TaskWhereInput {
  if (
    user.role === Role.EXECUTIVE ||
    user.role === Role.DEPUTY ||
    user.role === Role.GUEST ||
    (user.role === Role.STAFF && Boolean(user.permissions?.canViewAll))
  ) {
    return {};
  }

  return {
    OR: [
      { assigneeId: user.id },
      { creatorId: user.id },
      { approverId: user.id },
    ],
  };
}
