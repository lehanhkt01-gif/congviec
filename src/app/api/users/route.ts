import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { AccountLayer, Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/auth";
import { assertCommuneAgencyAccess } from "@/lib/auth/grassroots-guard";
import { RbacError, requireRole, requireSession } from "@/lib/rbac";
import { handleApiError } from "@/app/api/_lib/response";

const VALID_ROLES = new Set<Role>([
  Role.EXECUTIVE,
  Role.DEPUTY,
  Role.STAFF,
  Role.GUEST,
]);

const EXECUTIVE_USER_SELECT = {
  id: true,
  email: true,
  name: true,
  position: true,
  role: true,
  vtvlCode: true,
  orgCode: true,
  weeklyHoursQuota: true,
  sortOrder: true,
  isActive: true,
  mustChangePassword: true,
  permissions: true,
  deletedAt: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

function getClientIp(req: NextRequest): string | null {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || null;
  }
  return req.headers.get("x-real-ip");
}

export async function GET() {
  try {
    const sessionUser = await requireSession();
    assertCommuneAgencyAccess(sessionUser);

    if (sessionUser.role === Role.GUEST) {
      throw new RbacError(
        403,
        "Tài khoản Khách (GUEST) không có quyền truy cập danh sách cán bộ."
      );
    }

    if (sessionUser.role === Role.EXECUTIVE) {
      const users = await prisma.user.findMany({
        where: { accountLayer: AccountLayer.COMMUNE_AGENCY },
        select: EXECUTIVE_USER_SELECT,
        orderBy: [
          { isActive: "desc" },
          { sortOrder: "asc" },
          { role: "asc" },
          { name: "asc" },
        ],
      });
      return NextResponse.json({ users });
    }

    // DEPUTY / STAFF: reduced active staff directory, excluding GUEST
    const users = await prisma.user.findMany({
      where: {
        isActive: true,
        deletedAt: null,
        accountLayer: AccountLayer.COMMUNE_AGENCY,
        role: { not: Role.GUEST },
      },
      select: {
        id: true,
        name: true,
        position: true,
        role: true,
        orgCode: true,
        sortOrder: true,
      },
      orderBy: [{ sortOrder: "asc" }, { role: "asc" }, { name: "asc" }],
    });

    return NextResponse.json({ users });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireRole([Role.EXECUTIVE]);
    assertCommuneAgencyAccess(actor);

    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "Dữ liệu JSON không hợp lệ." },
        { status: 400 }
      );
    }

    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const position =
      typeof body.position === "string" ? body.position.trim() : "";
    const role = body.role as Role | undefined;
    const orgCode =
      typeof body.orgCode === "string" ? body.orgCode.trim() : "";

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Email không hợp lệ hoặc bị bỏ trống." },
        { status: 400 }
      );
    }

    if (!name || !position || !orgCode) {
      return NextResponse.json(
        { error: "Vui lòng nhập đầy đủ họ tên, chức danh và khối tổ chức." },
        { status: 400 }
      );
    }

    if (!role || !VALID_ROLES.has(role)) {
      return NextResponse.json(
        { error: "Vai trò không hợp lệ (EXECUTIVE, DEPUTY, STAFF, GUEST)." },
        { status: 400 }
      );
    }

    let vtvlCode: string | null = null;
    if (body.vtvlCode !== undefined && body.vtvlCode !== null) {
      if (typeof body.vtvlCode !== "string") {
        return NextResponse.json(
          { error: "Mã VTVL phải là chuỗi ký tự." },
          { status: 400 }
        );
      }
      vtvlCode = body.vtvlCode.trim() || null;
    }

    let weeklyHoursQuota = 40;
    if (body.weeklyHoursQuota !== undefined && body.weeklyHoursQuota !== null) {
      const parsedQuota = Number(body.weeklyHoursQuota);
      if (!Number.isFinite(parsedQuota) || parsedQuota <= 0 || parsedQuota > 168) {
        return NextResponse.json(
          { error: "Định mức giờ/tuần phải lớn hơn 0 và không vượt quá 168." },
          { status: 400 }
        );
      }
      weeklyHoursQuota = parsedQuota;
    }

    const rawPassword =
      typeof body.password === "string" && body.password.trim().length > 0
        ? body.password.trim()
        : "EaSup@2026";

    let permissions: Prisma.InputJsonValue | undefined;
    if (body.permissions !== undefined && body.permissions !== null) {
      if (typeof body.permissions !== "object" || Array.isArray(body.permissions)) {
        return NextResponse.json(
          { error: "Trường permissions phải là một đối tượng JSON." },
          { status: 400 }
        );
      }
      permissions = body.permissions as Prisma.InputJsonValue;
    }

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

    const passwordHash = await bcrypt.hash(rawPassword, 10);

    const created = await prisma.user.create({
      data: {
        email,
        name,
        position,
        role,
        orgCode,
        vtvlCode,
        weeklyHoursQuota,
        passwordHash,
        mustChangePassword: true,
        isActive: true,
        ...(permissions !== undefined ? { permissions } : {}),
      },
      select: EXECUTIVE_USER_SELECT,
    });

    await prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: "CREATE_USER",
        entityType: "User",
        entityId: created.id,
        details: {
          email: created.email,
          name: created.name,
          role: created.role,
          orgCode: created.orgCode,
          vtvlCode: created.vtvlCode,
        },
        ipAddress: getClientIp(req),
      },
    });

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
