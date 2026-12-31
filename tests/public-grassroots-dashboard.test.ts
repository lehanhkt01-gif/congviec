import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { AccountLayer, GrassrootsReportStatus } from "@prisma/client";

const { mockTaskFindMany, mockTaskCount, mockAuth } = vi.hoisted(() => ({
  mockTaskFindMany: vi.fn(),
  mockTaskCount: vi.fn(),
  mockAuth: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  auth: (...args: unknown[]) => mockAuth(...args),
  prisma: {
    task: {
      findMany: (...args: unknown[]) => mockTaskFindMany(...args),
      count: (...args: unknown[]) => mockTaskCount(...args),
    },
  },
}));

import {
  DELETE,
  GET,
  PATCH,
  POST,
  PUT,
} from "@/app/api/public/grassroots-dashboard/route";
import { getPublicGrassrootsDashboard } from "@/lib/grassroots/public-dashboard";
import { EA_SUP_VILLAGES, GRASSROOTS_ORGS } from "@/lib/constants/villages";

function makeRawTask(overrides: {
  id: string;
  title?: string;
  villageCode: string;
  villageName?: string | null;
  orgCode: string;
  grassrootsStatus?: GrassrootsReportStatus;
  scheduledDate?: Date;
  createdAt?: Date;
  reportSummary?: string | null;
  heartCount?: number;
  commentCount?: number;
}) {
  const now = new Date("2026-12-31T02:00:00.000Z");
  return {
    id: overrides.id,
    title: overrides.title ?? `Hoạt động ${overrides.id}`,
    villageCode: overrides.villageCode,
    villageName: overrides.villageName ?? null,
    grassrootsStatus:
      overrides.grassrootsStatus ?? GrassrootsReportStatus.SUBMITTED,
    scheduledDate: overrides.scheduledDate ?? now,
    createdAt: overrides.createdAt ?? now,
    reportSummary: overrides.reportSummary ?? "Báo cáo hoạt động cơ sở.",
    assignee: { orgCode: overrides.orgCode },
    creator: { orgCode: overrides.orgCode },
    _count: {
      reactions: overrides.heartCount ?? 0,
      comments: overrides.commentCount ?? 0,
    },
  };
}

describe("Public Grassroots Dashboard API & Zero-Leak", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue(null);
    mockTaskFindMany.mockResolvedValue([]);
    mockTaskCount.mockResolvedValue(0);
  });

  it("allows unauthenticated GET with Cache-Control header and returns 20 villages & 5 orgs for all 6 periods", async () => {
    const periods = ["day", "week", "month", "quarter", "year", "custom"] as const;

    for (const period of periods) {
      const url =
        period === "custom"
          ? "http://localhost:3000/api/public/grassroots-dashboard?period=custom&from=2026-12-01&to=2026-12-31"
          : `http://localhost:3000/api/public/grassroots-dashboard?period=${period}`;

      const req = new NextRequest(url, { method: "GET" });
      const res = await GET(req);

      expect(res.status).toBe(200);
      expect(res.headers.get("Cache-Control")).toBe(
        "public, s-maxage=30, stale-while-revalidate=60"
      );

      const body = await res.json();
      expect(body.period).toBe(period);
      expect(body.summary.totalVillages).toBe(20);
      expect(body.byVillage).toHaveLength(20);
      expect(body.byOrg).toHaveLength(5);

      const returnedVillages = body.byVillage.map(
        (v: { villageCode: string }) => v.villageCode
      );
      expect(returnedVillages).toEqual(EA_SUP_VILLAGES.map((v) => v.code));

      const returnedOrgs = body.byOrg.map((o: { orgCode: string }) => o.orgCode);
      expect(returnedOrgs).toEqual(GRASSROOTS_ORGS.map((o) => o.code));
    }

    expect(mockAuth).not.toHaveBeenCalled();
  });

  it("returns 405 Method Not Allowed for POST, PUT, PATCH, DELETE", async () => {
    const postRes = await POST();
    const putRes = await PUT();
    const patchRes = await PATCH();
    const deleteRes = await DELETE();

    for (const res of [postRes, putRes, patchRes, deleteRes]) {
      expect(res.status).toBe(405);
      const json = await res.json();
      expect(json).toEqual({ error: "Method Not Allowed" });
    }
  });

  it("enforces Zero-Leak: queries only GRASSROOTS_VILLAGE layer, selects no PII/vtvlCode/agency data, and payload is clean", async () => {
    const longSummary = "A".repeat(250);
    mockTaskFindMany.mockResolvedValue([
      makeRawTask({
        id: "task-gl-1",
        villageCode: "THON_1",
        orgCode: "BAN_CTMT",
        grassrootsStatus: GrassrootsReportStatus.APPROVED,
        reportSummary: longSummary,
        heartCount: 4,
        commentCount: 2,
      }),
    ]);
    mockTaskCount.mockResolvedValue(2);

    const req = new NextRequest(
      "http://localhost:3000/api/public/grassroots-dashboard?period=month",
      { method: "GET" }
    );
    const res = await GET(req);
    expect(res.status).toBe(200);

    // Verify Prisma where & select strictly exclude COMMUNE_AGENCY and PII fields
    expect(mockTaskFindMany).toHaveBeenCalledTimes(1);
    const findManyArg = mockTaskFindMany.mock.calls[0][0] as {
      where: { AND: Array<Record<string, unknown>> };
      select: Record<string, unknown>;
    };

    expect(findManyArg.where.AND).toContainEqual({
      taskLayer: AccountLayer.GRASSROOTS_VILLAGE,
    });
    expect(JSON.stringify(findManyArg.where)).not.toContain("COMMUNE_AGENCY");

    const selectStr = JSON.stringify(findManyArg.select);
    expect(selectStr).not.toContain("email");
    expect(selectStr).not.toContain("phone");
    expect(selectStr).not.toContain("passwordHash");
    expect(selectStr).not.toContain("vtvlCode");
    expect(selectStr).not.toContain('"name"');

    const payload = await res.json();
    const payloadStr = JSON.stringify(payload);
    expect(payloadStr).not.toContain("COMMUNE_AGENCY");
    expect(payloadStr).not.toContain("email");
    expect(payloadStr).not.toContain("phone");
    expect(payloadStr).not.toContain("passwordHash");
    expect(payloadStr).not.toContain("vtvlCode");
    expect(payloadStr).not.toContain("lehanhkt01@gmail.com");
    expect(payloadStr).not.toContain("khach.danguy@easupso.com");

    expect(payload.items[0].reportSummary).toHaveLength(220);
    expect(payload.items[0].reportSummary.endsWith("...")).toBe(true);
    expect(payload.summary.deltaPercentVsPrevPeriod).toBe(-50);
  });

  it("computes qualityRate, X/20 village coverage, and TICH_CUC / DANG_TRIEN_KHAI / CAN_DON_DOC ratings accurately", async () => {
    // THON_1: 3 tasks, 3 APPROVED -> qualityRate 100%, 1 org -> TICH_CUC (qualityRate >= 70)
    // THON_2: 3 tasks, 0 APPROVED, 3 distinct orgs -> qualityRate 0%, activeOrgsCount 3 -> TICH_CUC (activeOrgsCount >= 3)
    // THON_3: 2 tasks, 1 APPROVED, 1 org -> qualityRate 50%, activeOrgsCount 1 -> DANG_TRIEN_KHAI
    // THON_4..BUON_C: 0 tasks -> CAN_DON_DOC
    mockTaskFindMany.mockResolvedValue([
      makeRawTask({
        id: "t1",
        villageCode: "THON_1",
        orgCode: "BAN_CTMT",
        grassrootsStatus: GrassrootsReportStatus.APPROVED,
      }),
      makeRawTask({
        id: "t2",
        villageCode: "THON_1",
        orgCode: "BAN_CTMT",
        grassrootsStatus: GrassrootsReportStatus.APPROVED,
      }),
      makeRawTask({
        id: "t3",
        villageCode: "THON_1",
        orgCode: "BAN_CTMT",
        grassrootsStatus: GrassrootsReportStatus.APPROVED,
      }),
      makeRawTask({
        id: "t4",
        villageCode: "THON_2",
        orgCode: "HOI_NONG_DAN",
        grassrootsStatus: GrassrootsReportStatus.RECEIVED,
      }),
      makeRawTask({
        id: "t5",
        villageCode: "THON_2",
        orgCode: "HOI_PHU_NU",
        grassrootsStatus: GrassrootsReportStatus.SUBMITTED,
      }),
      makeRawTask({
        id: "t6",
        villageCode: "THON_2",
        orgCode: "DOAN_THANH_NIEN",
        grassrootsStatus: GrassrootsReportStatus.NEEDS_INFO,
      }),
      makeRawTask({
        id: "t7",
        villageCode: "THON_3",
        orgCode: "HOI_CCB",
        grassrootsStatus: GrassrootsReportStatus.APPROVED,
      }),
      makeRawTask({
        id: "t8",
        villageCode: "THON_3",
        orgCode: "HOI_CCB",
        grassrootsStatus: GrassrootsReportStatus.SUBMITTED,
      }),
    ]);
    mockTaskCount.mockResolvedValue(0);

    const data = await getPublicGrassrootsDashboard(
      { period: "month" },
      new Date("2026-12-31T02:00:00.000Z")
    );

    // Overall: 8 tasks, 4 APPROVED -> qualityRate 50%, coverage 3/20
    expect(data.summary.totalTasks).toBe(8);
    expect(data.summary.coveredVillagesCount).toBe(3);
    expect(data.summary.totalVillages).toBe(20);
    expect(data.summary.qualityRate).toBe(50);
    expect(data.summary.deltaPercentVsPrevPeriod).toBeNull();
    expect(data.summary.byStatus).toEqual({
      APPROVED: 4,
      RECEIVED: 1,
      SUBMITTED: 2,
      NEEDS_INFO: 1,
    });

    const thon1 = data.byVillage.find((v) => v.villageCode === "THON_1")!;
    expect(thon1.totalTasks).toBe(3);
    expect(thon1.qualityRate).toBe(100);
    expect(thon1.activeOrgsCount).toBe(1);
    expect(thon1.rating).toBe("TICH_CUC");
    expect(thon1.orgs.BAN_CTMT.status).toBe("GOOD");
    expect(thon1.orgs.HOI_CCB.status).toBe("EMPTY");

    const thon2 = data.byVillage.find((v) => v.villageCode === "THON_2")!;
    expect(thon2.totalTasks).toBe(3);
    expect(thon2.qualityRate).toBe(0);
    expect(thon2.activeOrgsCount).toBe(3);
    expect(thon2.rating).toBe("TICH_CUC");
    expect(thon2.orgs.HOI_NONG_DAN.status).toBe("ACTIVE");

    const thon3 = data.byVillage.find((v) => v.villageCode === "THON_3")!;
    expect(thon3.totalTasks).toBe(2);
    expect(thon3.qualityRate).toBe(50);
    expect(thon3.activeOrgsCount).toBe(1);
    expect(thon3.rating).toBe("DANG_TRIEN_KHAI");

    const thon4 = data.byVillage.find((v) => v.villageCode === "THON_4")!;
    expect(thon4.totalTasks).toBe(0);
    expect(thon4.qualityRate).toBe(0);
    expect(thon4.rating).toBe("CAN_DON_DOC");

    // Org ratings check
    const banCtmt = data.byOrg.find((o) => o.orgCode === "BAN_CTMT")!;
    expect(banCtmt.qualityRate).toBe(100);
    expect(banCtmt.activeVillagesCount).toBe(1);
    expect(banCtmt.rating).toBe("TICH_CUC");

    const hoiCcb = data.byOrg.find((o) => o.orgCode === "HOI_CCB")!;
    expect(hoiCcb.qualityRate).toBe(50);
    expect(hoiCcb.activeVillagesCount).toBe(1);
    expect(hoiCcb.rating).toBe("DANG_TRIEN_KHAI");
  });
});
