import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { AccountLayer, Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/auth";
import {
  assertCanManageGrassrootsUser,
  isGrassrootsAccount,
} from "@/lib/auth/grassroots-guard";
import {
  GRASSROOTS_ORG_MAP,
  isValidGrassrootsOrgCode,
  isValidVillageCode,
  VILLAGE_MAP,
} from "@/lib/constants/villages";
import { RbacError } from "@/lib/rbac";
import { handleApiError } from "@/app/api/_lib/response";
import {
  getClientIp,
  GRASSROOTS_USER_SELECT,
  requireGuardUser,
} from "@/app/api/grassroots/_lib";

export async function GET(req: NextRequest) {
  try {
    const actor = await requireGuardUser();

    if (isGrassrootsAccount(actor) || actor.role === Role.GUEST) {
      throw new RbacError(
        403,
        "Bạn không có quyền xem danh sách quản trị tài khoản cơ sở."
      );
    }

    const { searchParams } = new URL(req.url);
    const orgCodeParam = searchParams.get("orgCode")?.trim() || "";
    const villageCodeParam = searchParams.get("villageCode")?.trim() || "";
    const search = searchParams.get("search")?.trim() || "";

    const filters: Prisma.UserWhereInput[] = [
      { accountLayer: AccountLayer.GRASSROOTS_VILLAGE },
    ];

    if (actor.role === Role.EXECUTIVE) {
      if (orgCodeParam && isValidGrassrootsOrgCode(orgCodeParam)) {
        filters.push({ orgCode: orgCodeParam });
      }
    } else if (actor.role === Role.DEPUTY) {
      if (!actor.orgCode || !isValidGrassrootsOrgCode(actor.orgCode)) {
        return NextResponse.json({ users: [] });
      }
      filters.push({ orgCode: actor.orgCode });
    } else {
      // STAFF: read-only active grassroots directory
      filters.push({ isActive: true, deletedAt: null });
      if (orgCodeParam && isValidGrassrootsOrgCode(orgCodeParam)) {
        filters.push({ orgCode: orgCodeParam });
      }
    }

    if (villageCodeParam && isValidVillageCode(villageCodeParam)) {
      filters.push({ villageCode: villageCodeParam });
    }

    if (search) {
      filters.push({
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { email: { contains: search, mode: "insensitive" } },
          { villageName: { contains: search, mode: "insensitive" } },
          { phone: { contains: search, mode: "insensitive" } },
        ],
      });
    }

    const users = await prisma.user.findMany({
      where: { AND: filters },
      select: GRASSROOTS_USER_SELECT,
      orderBy: [
        { isActive: "desc" },
        { villageCode: "asc" },
        { orgCode: "asc" },
        { name: "asc" },
      ],
    });

    return NextResponse.json({ users });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireGuardUser();

    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "Dữ liệu JSON không hợp lệ." },
        { status: 400 }
      );
    }

    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const phone =
      typeof body.phone === "string" && body.phone.trim()
        ? body.phone.trim()
        : null;
    const orgCode =
      typeof body.orgCode === "string" ? body.orgCode.trim().toUpperCase() : "";
    const villageCode =
      typeof body.villageCode === "string"
        ? body.villageCode.trim().toUpperCase()
        : "";

    if (!name) {
      return NextResponse.json(
        { error: "Họ và tên là bắt buộc." },
        { status: 400 }
      );
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Email không hợp lệ hoặc bị bỏ trống." },
        { status: 400 }
      );
    }

    if (!isValidGrassrootsOrgCode(orgCode)) {
      return NextResponse.json(
        { error: "Mã khối cơ sở (orgCode) không hợp lệ." },
        { status: 400 }
      );
    }

    if (!isValidVillageCode(villageCode)) {
      return NextResponse.json(
        { error: "Mã thôn/buôn (villageCode) không hợp lệ." },
        { status: 400 }
      );
    }

    assertCanManageGrassrootsUser(actor, orgCode);

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: "Email đã tồn tại trong hệ thống." },
        { status: 409 }
      );
    }

    const village = VILLAGE_MAP[villageCode];
    const org = GRASSROOTS_ORG_MAP[orgCode];
    const position =
      typeof body.position === "string" && body.position.trim()
        ? body.position.trim()
        : `${org.repTitle} ${village.name}`;

    const rawPassword =
      typeof body.password === "string" && body.password.trim().length > 0
        ? body.password.trim()
        : "EaSup@2026";
    const passwordHash = await bcrypt.hash(rawPassword, 10);

    const created = await prisma.user.create({
      data: {
        email,
        name,
        position,
        role: Role.VILLAGE_REP,
        orgCode,
        accountLayer: AccountLayer.GRASSROOTS_VILLAGE,
        villageCode,
        villageName: village.name,
        phone,
        passwordHash,
        mustChangePassword: true,
        isActive: true,
      },
      select: GRASSROOTS_USER_SELECT,
    });

    await prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: "CREATE_GRASSROOTS_USER",
        entityType: "User",
        entityId: created.id,
        details: {
          email: created.email,
          name: created.name,
          orgCode: created.orgCode,
          villageCode: created.villageCode,
          position: created.position,
        },
        ipAddress: getClientIp(req),
      },
    });

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
