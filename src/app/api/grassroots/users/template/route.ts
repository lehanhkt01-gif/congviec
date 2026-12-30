import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { Role } from "@prisma/client";
import { isGrassrootsAccount } from "@/lib/auth/grassroots-guard";
import { EA_SUP_VILLAGES, GRASSROOTS_ORGS } from "@/lib/constants/villages";
import { RbacError } from "@/lib/rbac";
import { handleApiError } from "@/app/api/_lib/response";
import { requireGuardUser } from "@/app/api/grassroots/_lib";

export async function GET() {
  try {
    const actor = await requireGuardUser();

    if (
      isGrassrootsAccount(actor) ||
      (actor.role !== Role.EXECUTIVE && actor.role !== Role.DEPUTY)
    ) {
      throw new RbacError(
        403,
        "Chỉ Thủ trưởng hoặc Phó Thủ trưởng mới có quyền tải mẫu nhập tài khoản cơ sở."
      );
    }

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Ủy ban MTTQ Việt Nam xã Ea Súp (A15.131.04)";
    workbook.created = new Date();

    const sheet = workbook.addWorksheet("Tai_khoan_co_so");
    const headerRow = sheet.addRow([
      "Họ và tên",
      "Email",
      "Số điện thoại",
      "Mã thôn/buôn",
      "Mã khối",
      "Chức danh",
      "Mật khẩu",
    ]);
    headerRow.font = { bold: true };

    const sampleOrgCode =
      actor.role === Role.DEPUTY && actor.orgCode ? actor.orgCode : "BAN_CTMT";
    const sampleOrg =
      GRASSROOTS_ORGS.find((o) => o.code === sampleOrgCode) ??
      GRASSROOTS_ORGS[0];

    sheet.addRow([
      "Nguyễn Văn Mẫu",
      `${sampleOrg.code.toLowerCase()}.thon1@easupso.com`,
      "0912345678",
      "THON_1",
      sampleOrg.code,
      `${sampleOrg.repTitle} Thôn 1`,
      "EaSup@2026",
    ]);

    sheet.columns = [
      { width: 26 },
      { width: 32 },
      { width: 16 },
      { width: 18 },
      { width: 20 },
      { width: 34 },
      { width: 16 },
    ];

    // Sheet 2: Danh mục mã thôn/buôn và mã khối hợp lệ
    const refSheet = workbook.addWorksheet("Ma_tham_chieu");
    const refHeader = refSheet.addRow([
      "Mã thôn/buôn",
      "Tên thôn/buôn",
      "",
      "Mã khối",
      "Tên khối cơ sở",
    ]);
    refHeader.font = { bold: true };

    const maxRows = Math.max(EA_SUP_VILLAGES.length, GRASSROOTS_ORGS.length);
    for (let i = 0; i < maxRows; i++) {
      const v = EA_SUP_VILLAGES[i];
      const o = GRASSROOTS_ORGS[i];
      refSheet.addRow([
        v?.code ?? "",
        v?.name ?? "",
        "",
        o?.code ?? "",
        o?.label ?? "",
      ]);
    }
    refSheet.columns = [
      { width: 20 },
      { width: 22 },
      { width: 4 },
      { width: 20 },
      { width: 30 },
    ];

    const arrayBuffer = await workbook.xlsx.writeBuffer();

    return new NextResponse(new Uint8Array(arrayBuffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="mau-tai-khoan-co-so-easup.xlsx"`,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
