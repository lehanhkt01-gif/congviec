import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import ExcelJS from "exceljs";
import { AccountLayer, Role } from "@prisma/client";
import { prisma } from "@/lib/auth";
import {
  canManageGrassrootsUser,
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
import { getClientIp, requireGuardUser } from "@/app/api/grassroots/_lib";

interface ImportErrorRow {
  row: number;
  email: string;
  error: string;
}

function cellToString(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value).trim();
  }
  if (typeof value === "object") {
    if ("text" in value && typeof value.text === "string") {
      return value.text.trim();
    }
    if ("richText" in value && Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text).join("").trim();
    }
    if ("result" in value && value.result !== undefined) {
      return String(value.result).trim();
    }
  }
  return "";
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireGuardUser();

    if (
      isGrassrootsAccount(actor) ||
      (actor.role !== Role.EXECUTIVE && actor.role !== Role.DEPUTY)
    ) {
      throw new RbacError(
        403,
        "Chỉ Thủ trưởng hoặc Phó Thủ trưởng mới có quyền nhập danh sách tài khoản cơ sở."
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Vui lòng đính kèm tệp Excel (.xlsx) ở trường file." },
        { status: 400 }
      );
    }

    const buffer = await file.arrayBuffer();
    const workbook = new ExcelJS.Workbook();
    try {
      await workbook.xlsx.load(buffer);
    } catch {
      return NextResponse.json(
        { error: "Tệp Excel không hợp lệ hoặc bị hỏng." },
        { status: 400 }
      );
    }

    const worksheet = workbook.worksheets[0];
    if (!worksheet) {
      return NextResponse.json(
        { error: "Tệp Excel không có trang tính nào." },
        { status: 400 }
      );
    }

    const headerRow = worksheet.getRow(1);
    const colIndexMap = new Map<string, number>();
    headerRow.eachCell((cell, colNumber) => {
      const label = cellToString(cell.value).toLowerCase();
      if (label) colIndexMap.set(label, colNumber);
    });

    const getCol = (names: string[], fallbackIndex: number): number => {
      for (const n of names) {
        const idx = colIndexMap.get(n.toLowerCase());
        if (idx) return idx;
      }
      return fallbackIndex;
    };

    const nameCol = getCol(["họ và tên", "ho va ten", "name"], 1);
    const emailCol = getCol(["email"], 2);
    const phoneCol = getCol(["số điện thoại", "so dien thoai", "phone"], 3);
    const villageCol = getCol(["mã thôn/buôn", "ma thon/buon", "villagecode"], 4);
    const orgCol = getCol(["mã khối", "ma khoi", "orgcode"], 5);
    const positionCol = getCol(["chức danh", "chuc danh", "position"], 6);
    const passwordCol = getCol(["mật khẩu", "mat khau", "password"], 7);

    let created = 0;
    let updated = 0;
    let skipped = 0;
    const errors: ImportErrorRow[] = [];

    const defaultPasswordHash = await bcrypt.hash("EaSup@2026", 10);

    for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber++) {
      const row = worksheet.getRow(rowNumber);
      const name = cellToString(row.getCell(nameCol).value);
      const email = cellToString(row.getCell(emailCol).value).toLowerCase();
      const phone = cellToString(row.getCell(phoneCol).value) || null;
      const villageCode = cellToString(row.getCell(villageCol).value).toUpperCase();
      const orgCode = cellToString(row.getCell(orgCol).value).toUpperCase();
      const rawPosition = cellToString(row.getCell(positionCol).value);
      const rawPassword = cellToString(row.getCell(passwordCol).value);

      // Skip completely empty trailing rows
      if (!name && !email && !villageCode && !orgCode) {
        continue;
      }

      if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errors.push({
          row: rowNumber,
          email,
          error: "Thiếu họ tên hoặc email không hợp lệ.",
        });
        skipped++;
        continue;
      }

      if (!isValidVillageCode(villageCode)) {
        errors.push({
          row: rowNumber,
          email,
          error: `Mã thôn/buôn "${villageCode || "(trống)"}" không hợp lệ.`,
        });
        skipped++;
        continue;
      }

      if (!isValidGrassrootsOrgCode(orgCode)) {
        errors.push({
          row: rowNumber,
          email,
          error: `Mã khối "${orgCode || "(trống)"}" không hợp lệ.`,
        });
        skipped++;
        continue;
      }

      if (!canManageGrassrootsUser(actor, orgCode)) {
        errors.push({
          row: rowNumber,
          email,
          error: `Bạn không có quyền quản lý tài khoản thuộc khối ${orgCode}.`,
        });
        skipped++;
        continue;
      }

      const village = VILLAGE_MAP[villageCode];
      const org = GRASSROOTS_ORG_MAP[orgCode];
      const position = rawPosition || `${org.repTitle} ${village.name}`;

      const existing = await prisma.user.findUnique({
        where: { email },
        select: { id: true, accountLayer: true },
      });

      if (existing) {
        if (existing.accountLayer === AccountLayer.COMMUNE_AGENCY) {
          errors.push({
            row: rowNumber,
            email,
            error: "Email thuộc tài khoản cơ quan xã, không thể ghi đè.",
          });
          skipped++;
          continue;
        }

        await prisma.user.update({
          where: { id: existing.id },
          data: {
            name,
            phone,
            orgCode,
            villageCode,
            villageName: village.name,
            position,
            isActive: true,
            deletedAt: null,
            ...(rawPassword
              ? {
                  passwordHash: await bcrypt.hash(rawPassword, 10),
                  mustChangePassword: true,
                }
              : {}),
          },
        });
        updated++;
      } else {
        const passwordHash = rawPassword
          ? await bcrypt.hash(rawPassword, 10)
          : defaultPasswordHash;

        await prisma.user.create({
          data: {
            email,
            name,
            phone,
            orgCode,
            accountLayer: AccountLayer.GRASSROOTS_VILLAGE,
            role: Role.VILLAGE_REP,
            villageCode,
            villageName: village.name,
            position,
            passwordHash,
            mustChangePassword: true,
            isActive: true,
          },
        });
        created++;
      }
    }

    await prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: "IMPORT_GRASSROOTS_USERS",
        entityType: "User",
        entityId: "BATCH",
        details: {
          created,
          updated,
          skipped,
          errorCount: errors.length,
        },
        ipAddress: getClientIp(req),
      },
    });

    return NextResponse.json({ created, updated, skipped, errors });
  } catch (error) {
    return handleApiError(error);
  }
}
