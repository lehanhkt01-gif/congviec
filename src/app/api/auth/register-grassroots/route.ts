import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { AccountLayer, Role } from "@prisma/client";
import { prisma } from "@/lib/auth";
import {
  GRASSROOTS_ORG_MAP,
  getVillageName,
  isValidGrassrootsOrgCode,
  isValidVillageCode,
} from "@/lib/constants/villages";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Dữ liệu đăng ký không hợp lệ." },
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
    const villageCode =
      typeof body.villageCode === "string" ? body.villageCode.trim() : "";
    const orgCode =
      typeof body.orgCode === "string" ? body.orgCode.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const confirmPassword =
      typeof body.confirmPassword === "string" ? body.confirmPassword : "";

    if (!name || !email) {
      return NextResponse.json(
        { error: "Vui lòng nhập đầy đủ họ tên và email đăng nhập." },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Email đăng nhập không đúng định dạng." },
        { status: 400 }
      );
    }

    if (!isValidVillageCode(villageCode)) {
      return NextResponse.json(
        { error: "Vui lòng chọn đúng thôn/buôn thuộc xã Ea Súp." },
        { status: 400 }
      );
    }

    if (!isValidGrassrootsOrgCode(orgCode)) {
      return NextResponse.json(
        { error: "Vui lòng chọn đúng khối cơ sở." },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "Mật khẩu phải có ít nhất 6 ký tự." },
        { status: 400 }
      );
    }

    if (password !== confirmPassword) {
      return NextResponse.json(
        { error: "Mật khẩu nhập lại không khớp." },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: "Email này đã được đăng ký trong hệ thống." },
        { status: 409 }
      );
    }

    const villageName = getVillageName(villageCode) ?? villageCode;
    const defaultPosition = GRASSROOTS_ORG_MAP[orgCode].repTitle;
    const position =
      typeof body.position === "string" && body.position.trim()
        ? body.position.trim()
        : defaultPosition;

    const passwordHash = await bcrypt.hash(password, 10);

    const created = await prisma.user.create({
      data: {
        email,
        name,
        phone,
        role: Role.VILLAGE_REP,
        accountLayer: AccountLayer.GRASSROOTS_VILLAGE,
        orgCode,
        villageCode,
        villageName,
        position,
        passwordHash,
        isActive: true,
        mustChangePassword: false,
      },
      select: {
        id: true,
        email: true,
        name: true,
        position: true,
        orgCode: true,
        villageCode: true,
        villageName: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        action: "GRASSROOTS_SELF_REGISTER",
        entityType: "USER",
        entityId: created.id,
        actorId: created.id,
        details: {
          email: created.email,
          orgCode: created.orgCode,
          villageCode: created.villageCode,
          villageName: created.villageName,
        },
      },
    });

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/auth/register-grassroots]", error);
    return NextResponse.json(
      { error: "Không thể đăng ký tài khoản. Vui lòng thử lại sau." },
      { status: 500 }
    );
  }
}
