import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { AccountLayer, Prisma } from "@prisma/client";
import { prisma } from "@/lib/auth";
import { assertCanManageGrassrootsUser } from "@/lib/auth/grassroots-guard";
import {
  isValidGrassrootsOrgCode,
  isValidVillageCode,
  VILLAGE_MAP,
} from "@/lib/constants/villages";
import { handleApiError } from "@/app/api/_lib/response";
import {
  getClientIp,
  GRASSROOTS_USER_SELECT,
  requireGuardUser,
} from "@/app/api/grassroots/_lib";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const actor = await requireGuardUser();
    const { id } = await context.params;

    const target = await prisma.user.findFirst({
      where: {
        id,
        accountLayer: AccountLayer.GRASSROOTS_VILLAGE,
      },
      select: {
        id: true,
        email: true,
        orgCode: true,
        villageCode: true,
        isActive: true,
      },
    });

    if (!target) {
      return NextResponse.json(
        { error: "Không tìm thấy tài khoản cơ sở." },
        { status: 404 }
      );
    }

    assertCanManageGrassrootsUser(actor, target.orgCode);

    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "Dữ liệu JSON không hợp lệ." },
        { status: 400 }
      );
    }

    const updateData: Prisma.UserUpdateInput = {};

    if (typeof body.name === "string") {
      const name = body.name.trim();
      if (!name) {
        return NextResponse.json(
          { error: "Họ và tên không được để trống." },
          { status: 400 }
        );
      }
      updateData.name = name;
    }

    if (body.phone !== undefined) {
      updateData.phone =
        typeof body.phone === "string" && body.phone.trim()
          ? body.phone.trim()
          : null;
    }

    if (typeof body.position === "string" && body.position.trim()) {
      updateData.position = body.position.trim();
    }

    if (typeof body.orgCode === "string" && body.orgCode.trim()) {
      const nextOrg = body.orgCode.trim().toUpperCase();
      if (!isValidGrassrootsOrgCode(nextOrg)) {
        return NextResponse.json(
          { error: "Mã khối cơ sở (orgCode) không hợp lệ." },
          { status: 400 }
        );
      }
      assertCanManageGrassrootsUser(actor, nextOrg);
      updateData.orgCode = nextOrg;
    }

    if (typeof body.villageCode === "string" && body.villageCode.trim()) {
      const nextVillage = body.villageCode.trim().toUpperCase();
      if (!isValidVillageCode(nextVillage)) {
        return NextResponse.json(
          { error: "Mã thôn/buôn (villageCode) không hợp lệ." },
          { status: 400 }
        );
      }
      updateData.villageCode = nextVillage;
      updateData.villageName = VILLAGE_MAP[nextVillage].name;
    }

    if (typeof body.isActive === "boolean") {
      updateData.isActive = body.isActive;
      updateData.deletedAt = body.isActive ? null : new Date();
    }

    if (typeof body.password === "string" && body.password.trim().length > 0) {
      updateData.passwordHash = await bcrypt.hash(body.password.trim(), 10);
      updateData.mustChangePassword = true;
    }

    const updated = await prisma.user.update({
      where: { id: target.id },
      data: updateData,
      select: GRASSROOTS_USER_SELECT,
    });

    await prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: "UPDATE_GRASSROOTS_USER",
        entityType: "User",
        entityId: updated.id,
        details: {
          email: updated.email,
          orgCode: updated.orgCode,
          villageCode: updated.villageCode,
          isActive: updated.isActive,
        },
        ipAddress: getClientIp(req),
      },
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  try {
    const actor = await requireGuardUser();
    const { id } = await context.params;

    const target = await prisma.user.findFirst({
      where: {
        id,
        accountLayer: AccountLayer.GRASSROOTS_VILLAGE,
      },
      select: {
        id: true,
        email: true,
        orgCode: true,
        villageCode: true,
      },
    });

    if (!target) {
      return NextResponse.json(
        { error: "Không tìm thấy tài khoản cơ sở." },
        { status: 404 }
      );
    }

    assertCanManageGrassrootsUser(actor, target.orgCode);

    const deleted = await prisma.user.update({
      where: { id: target.id },
      data: {
        isActive: false,
        deletedAt: new Date(),
      },
      select: GRASSROOTS_USER_SELECT,
    });

    await prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: "DELETE_GRASSROOTS_USER",
        entityType: "User",
        entityId: deleted.id,
        details: {
          email: deleted.email,
          orgCode: deleted.orgCode,
          villageCode: deleted.villageCode,
        },
        ipAddress: getClientIp(req),
      },
    });

    return NextResponse.json({ user: deleted });
  } catch (error) {
    return handleApiError(error);
  }
}
