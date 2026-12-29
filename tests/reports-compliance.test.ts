import { describe, expect, it } from "vitest";
import { inflateRawSync } from "zlib";
import ExcelJS from "exceljs";
import { Complexity, HourType, TaskStatus } from "@prisma/client";
import { calculateUserKpiSummary } from "@/lib/kpi-engine";
import { DocxReportInput, generateReportDocx } from "@/lib/report-docx";
import { generateReportXlsx } from "@/lib/report-xlsx";

/**
 * Minimal pure-Node ZIP entry extractor to inspect word/document.xml inside .docx
 * without relying on external unzip binaries.
 */
function extractZipEntry(zipBuffer: Buffer, targetFileName: string): string {
  let offset = 0;
  while (offset + 30 <= zipBuffer.length) {
    const signature = zipBuffer.readUInt32LE(offset);
    if (signature !== 0x04034b50) {
      break;
    }

    const compressionMethod = zipBuffer.readUInt16LE(offset + 8);
    const compressedSize = zipBuffer.readUInt32LE(offset + 18);
    const fileNameLength = zipBuffer.readUInt16LE(offset + 26);
    const extraFieldLength = zipBuffer.readUInt16LE(offset + 28);

    const nameStart = offset + 30;
    const nameEnd = nameStart + fileNameLength;
    const fileName = zipBuffer.toString("utf8", nameStart, nameEnd);
    const dataStart = nameEnd + extraFieldLength;
    const dataEnd = dataStart + compressedSize;

    if (fileName === targetFileName) {
      const payload = zipBuffer.subarray(dataStart, dataEnd);
      if (compressionMethod === 0) {
        return payload.toString("utf8");
      }
      if (compressionMethod === 8) {
        return inflateRawSync(payload).toString("utf8");
      }
      throw new Error(`Unsupported ZIP compression method: ${compressionMethod}`);
    }

    offset = dataEnd;
  }

  throw new Error(`Entry ${targetFileName} not found in ZIP archive`);
}

function buildSampleReportInput(): DocxReportInput {
  const tasks = [
    {
      id: "t1",
      code: "CV-2026-001",
      title: "Tổng hợp báo cáo Mặt trận tháng 12",
      assigneeName: "Nguyễn Văn A",
      assigneeId: "u1",
      scheduledDate: new Date("2026-12-29T01:00:00.000Z"),
      dueAt: new Date("2026-12-29T10:00:00.000Z"),
      status: TaskStatus.COMPLETED,
      complexity: Complexity.HARD,
      hourType: HourType.PRODUCT,
      estimatedMinutes: 180,
      actualMinutes: 170,
      overdueMinutes: 0,
      kpiPenaltyPercent: 0,
      resultSummary: "Đã hoàn thành và phát hành báo cáo đúng tiến độ.",
    },
    {
      id: "t2",
      code: "CV-2026-002",
      title: "Họp giao ban khối dân vận",
      assigneeName: "Nguyễn Văn A",
      assigneeId: "u1",
      scheduledDate: new Date("2026-12-29T01:00:00.000Z"),
      dueAt: new Date("2026-12-29T10:00:00.000Z"),
      status: TaskStatus.COMPLETED_OVERDUE,
      complexity: Complexity.NORMAL,
      hourType: HourType.MEETING,
      estimatedMinutes: 90,
      actualMinutes: 120,
      overdueMinutes: 95,
      kpiPenaltyPercent: 25,
      resultSummary: "Hoàn thành biên bản họp (trễ hạn 01g 35p).",
    },
  ];

  const summary = calculateUserKpiSummary("u1", tasks);

  return {
    periodLabel: "Tháng 12/2026",
    generatedAt: new Date("2026-12-29T04:00:00.000Z"),
    agencyCode: "A15.131.04",
    tasks,
    userSummaries: [
      {
        ...summary,
        name: "Nguyễn Văn A",
        position: "Chuyên viên",
      },
    ],
  };
}

describe("(f) Reports Compliance — .docx (NĐ 30/2020) & .xlsx (05-HD/TU & NĐ 335/2025)", () => {
  it("generates .docx strictly compliant with NĐ 30/2020/NĐ-CP", async () => {
    const buffer = await generateReportDocx(buildSampleReportInput());

    // Valid ZIP/DOCX magic bytes "PK"
    expect(buffer.subarray(0, 2).toString("ascii")).toBe("PK");

    const documentXml = extractZipEntry(buffer, "word/document.xml");

    // 1. No circular bullet character (•) anywhere
    expect(documentXml).not.toContain("•");
    expect(documentXml).not.toContain("\u2022");
    expect(documentXml).not.toContain("<w:numPr>");

    // 2. Uses '-' and '+' list prefixes
    expect(documentXml).toContain("- [CV-2026-001]");
    expect(documentXml).toContain("+ Trạng thái:");

    // 3. Font Times New Roman & 13pt (sz="26") & pure black (#000000)
    expect(documentXml).toContain("Times New Roman");
    expect(documentXml).toContain('w:sz w:val="26"');
    expect(documentXml).toContain('w:color w:val="000000"');
    expect(documentXml).not.toMatch(/w:color w:val="(?!000000)[0-9A-Fa-f]{6}"/);

    // 4. "XÃ EA SÚP" on its own separate paragraph (<w:p>)
    expect(documentXml).toMatch(
      /<w:p\b[^>]*>(?:(?!<\/w:p>).)*<w:t[^>]*>ỦY BAN MTTQ VIỆT NAM<\/w:t>(?:(?!<\/w:p>).)*<\/w:p>/
    );
    expect(documentXml).toMatch(
      /<w:p\b[^>]*>(?:(?!<\/w:p>).)*<w:t[^>]*>XÃ EA SÚP<\/w:t>(?:(?!<\/w:p>).)*<\/w:p>/
    );
  });

  it("generates valid .xlsx workbook linking 05-HD/TU & NĐ 335/2025/NĐ-CP", async () => {
    const buffer = await generateReportXlsx(buildSampleReportInput());
    expect(buffer.subarray(0, 2).toString("ascii")).toBe("PK");

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);

    const summarySheet = workbook.getWorksheet("Tổng hợp KPI (05-HD-TU)");
    const detailSheet = workbook.getWorksheet("Chi tiết nhiệm vụ (NĐ 335)");

    expect(summarySheet).toBeDefined();
    expect(detailSheet).toBeDefined();
    expect(summarySheet!.rowCount).toBeGreaterThanOrEqual(5);
    expect(detailSheet!.rowCount).toBe(3); // 1 header + 2 tasks
  });
});
