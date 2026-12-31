import { NextRequest, NextResponse } from "next/server";
import {
  AccountLayer,
  GrassrootsReportStatus,
  Prisma,
  Role,
} from "@prisma/client";
import { prisma } from "@/lib/auth";
import { requireSession, RbacError } from "@/lib/rbac";
import { handleApiError } from "@/app/api/_lib/response";
import {
  isValidGrassrootsOrgCode,
  isValidVillageCode,
  type GrassrootsOrgCode,
} from "@/lib/constants/villages";
import { generateGrassrootsReportDocx } from "@/lib/report-grassroots-docx";

const VALID_STATUSES = new Set<string>([
  GrassrootsReportStatus.SUBMITTED,
  GrassrootsReportStatus.RECEIVED,
  GrassrootsReportStatus.APPROVED,
  GrassrootsReportStatus.NEEDS_INFO,
]);

export async function GET(req: NextRequest) {
  try {
    const user = await requireSession();
    if (user.role === Role.GUEST) {
      throw new RbacError(
        403,
        "Tài khoản Khách (GUEST) không có quyền xuất báo cáo."
      );
    }

    const { searchParams } = req.nextUrl;
    const modeParam = searchParams.get("mode") ?? "village";
    const mode = modeParam === "org" ? "org" : "village";
    const villageCodeParam = searchParams.get("villageCode")?.trim() ?? "";
    const orgCodeParam = searchParams.get("orgCode")?.trim() ?? "";
    const statusParam = searchParams.get("status")?.trim() ?? "ALL";

    let targetVillageCode: string | undefined;
    let targetOrgCode: GrassrootsOrgCode | undefined;

    if (mode === "village") {
      if (!isValidVillageCode(villageCodeParam)) {
        return NextResponse.json(
          { error: "Vui lòng chọn đúng thôn/buôn để xuất báo cáo." },
          { status: 400 }
        );
      }
      if (
        user.role === Role.VILLAGE_REP &&
        user.villageCode !== villageCodeParam
      ) {
        throw new RbacError(
          403,
          "Tài khoản cơ sở chỉ được xuất báo cáo theo thôn/buôn của mình."
        );
      }
      targetVillageCode = villageCodeParam;
    } else {
      if (!isValidGrassrootsOrgCode(orgCodeParam)) {
        return NextResponse.json(
          { error: "Vui lòng chọn đúng tổ chức cơ sở để xuất báo cáo." },
          { status: 400 }
        );
      }
      if (user.role === Role.VILLAGE_REP && user.orgCode !== orgCodeParam) {
        throw new RbacError(
          403,
          "Tài khoản cơ sở chỉ được xuất báo cáo theo khối đoàn thể của mình."
        );
      }
      if (
        user.role === Role.DEPUTY &&
        user.permissions?.scope !== "ALL" &&
        user.orgCode !== orgCodeParam
      ) {
        throw new RbacError(
          403,
          "Phó Thủ trưởng chỉ được xuất báo cáo thuộc khối đoàn thể mình phụ trách."
        );
      }
      targetOrgCode = orgCodeParam;
    }

    const where: Prisma.TaskWhereInput = {
      taskLayer: AccountLayer.GRASSROOTS_VILLAGE,
      ...(targetVillageCode ? { villageCode: targetVillageCode } : {}),
      ...(targetOrgCode
        ? {
            OR: [
              { grassrootsOrgCode: targetOrgCode },
              { assignee: { orgCode: targetOrgCode } },
              { creator: { orgCode: targetOrgCode } },
            ],
          }
        : {}),
      ...(statusParam !== "ALL" && VALID_STATUSES.has(statusParam)
        ? { grassrootsStatus: statusParam as GrassrootsReportStatus }
        : {}),
    };

    const tasks = await prisma.task.findMany({
      where,
      include: {
        creator: {
          select: { id: true, name: true, orgCode: true },
        },
        assignee: {
          select: { id: true, name: true, orgCode: true },
        },
      },
      orderBy: [{ createdAt: "desc" }],
    });

    // Resolve signer name from DB based on mode
    let signerName: string | undefined;
    if (mode === "village" && targetVillageCode) {
      const villageCtmtHead = await prisma.user.findFirst({
        where: {
          role: Role.VILLAGE_REP,
          accountLayer: AccountLayer.GRASSROOTS_VILLAGE,
          villageCode: targetVillageCode,
          orgCode: "BAN_CTMT",
          isActive: true,
          deletedAt: null,
        },
        select: { name: true },
      });
      signerName = villageCtmtHead?.name;
    } else if (mode === "org" && targetOrgCode) {
      if (targetOrgCode === "BAN_CTMT") {
        const execUser = await prisma.user.findFirst({
          where: {
            role: Role.EXECUTIVE,
            accountLayer: AccountLayer.COMMUNE_AGENCY,
            isActive: true,
            deletedAt: null,
          },
          select: { name: true },
        });
        signerName = execUser?.name;
      } else {
        const deputyUser = await prisma.user.findFirst({
          where: {
            role: Role.DEPUTY,
            accountLayer: AccountLayer.COMMUNE_AGENCY,
            orgCode: targetOrgCode,
            isActive: true,
            deletedAt: null,
          },
          select: { name: true },
        });
        signerName = deputyUser?.name;
      }
    }

    const buffer = await generateGrassrootsReportDocx({
      mode,
      villageCode: targetVillageCode,
      orgCode: targetOrgCode,
      statusFilter: statusParam,
      signerName,
      tasks: tasks.map((t) => ({
        id: t.id,
        code: t.code,
        title: t.title,
        description: t.description,
        reportSummary: t.reportSummary,
        orgCode:
          t.grassrootsOrgCode ??
          t.assignee?.orgCode ??
          t.creator?.orgCode ??
          "BAN_CTMT",
        villageCode: t.villageCode,
        villageName: t.villageName,
        grassrootsStatus: t.grassrootsStatus,
        authorName: t.creator?.name ?? t.assignee?.name ?? "Cán bộ cơ sở",
        createdAt: t.createdAt,
      })),
    });

    const fileTag =
      mode === "village" ? targetVillageCode : targetOrgCode ?? "ALL";
    const filename = `Bao_cao_Co_so_${fileTag}.docx`;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
