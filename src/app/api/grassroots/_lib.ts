import { NextRequest } from "next/server";
import { AccountLayer, Prisma } from "@prisma/client";
import { prisma } from "@/lib/auth";
import { GuardUser } from "@/lib/auth/grassroots-guard";
import { requireSession, SessionUser } from "@/lib/rbac";

export interface AuthenticatedGuardUser extends SessionUser, GuardUser {
  accountLayer: AccountLayer;
  orgCode: string;
  villageCode: string | null;
  villageName: string | null;
}

export const GRASSROOTS_USER_SELECT = {
  id: true,
  email: true,
  name: true,
  position: true,
  role: true,
  orgCode: true,
  accountLayer: true,
  villageCode: true,
  villageName: true,
  phone: true,
  isActive: true,
  mustChangePassword: true,
  deletedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

export async function requireGuardUser(): Promise<AuthenticatedGuardUser> {
  const sessionUser = await requireSession();
  const dbUser = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: {
      accountLayer: true,
      orgCode: true,
      villageCode: true,
      villageName: true,
    },
  });

  return {
    ...sessionUser,
    accountLayer: dbUser?.accountLayer ?? AccountLayer.COMMUNE_AGENCY,
    orgCode: dbUser?.orgCode ?? sessionUser.orgCode ?? "MTTQ",
    villageCode: dbUser?.villageCode ?? null,
    villageName: dbUser?.villageName ?? null,
  };
}

export function getClientIp(req: NextRequest): string | null {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || null;
  }
  return req.headers.get("x-real-ip");
}

export function buildGrassrootsTwoAxisWhere(
  user: Pick<GuardUser, "villageCode" | "orgCode">
): Prisma.TaskWhereInput {
  const branches: Prisma.TaskWhereInput[] = [];
  if (user.villageCode) {
    branches.push({ villageCode: user.villageCode });
  }
  if (user.orgCode) {
    branches.push({
      OR: [
        { grassrootsOrgCode: user.orgCode },
        { assignee: { orgCode: user.orgCode } },
        { creator: { orgCode: user.orgCode } },
      ],
    });
  }
  return branches.length > 0 ? { OR: branches } : { id: "__none__" };
}
