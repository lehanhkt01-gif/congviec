import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { formatInTimeZone } from "date-fns-tz";
import { GrassrootsReportStatus } from "@prisma/client";
import {
  EA_SUP_VILLAGES,
  GRASSROOTS_ORGS,
  GRASSROOTS_ORG_MAP,
  getGrassrootsOrgLabel,
  getVillageName,
  type GrassrootsOrgCode,
} from "@/lib/constants/villages";
import { VN_TIMEZONE } from "@/lib/time-guard";

export type GrassrootsExportMode = "village" | "org";

export interface GrassrootsDocxTaskItem {
  id: string;
  code: string;
  title: string;
  description: string | null;
  reportSummary: string | null;
  orgCode: string;
  villageCode: string | null;
  villageName: string | null;
  grassrootsStatus: GrassrootsReportStatus | null;
  authorName: string;
  createdAt: Date;
}

export interface GrassrootsDocxInput {
  mode: GrassrootsExportMode;
  villageCode?: string;
  orgCode?: GrassrootsOrgCode;
  statusFilter?: string;
  signerName?: string;
  generatedAt?: Date;
  tasks: GrassrootsDocxTaskItem[];
}

const FONT_NAME = "Times New Roman";
const SIZE_13PT = 26;
const SIZE_12PT = 24;
const BLACK = "000000";

function bwText(
  text: string,
  options: { bold?: boolean; italic?: boolean; size?: number } = {}
): TextRun {
  return new TextRun({
    text,
    font: FONT_NAME,
    size: options.size ?? SIZE_13PT,
    color: BLACK,
    bold: options.bold ?? false,
    italics: options.italic ?? false,
  });
}

function bwParagraph(
  text: string,
  options: {
    bold?: boolean;
    italic?: boolean;
    size?: number;
    alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
    spacingAfter?: number;
    spacingBefore?: number;
  } = {}
): Paragraph {
  return new Paragraph({
    alignment: options.alignment ?? AlignmentType.LEFT,
    spacing: {
      before: options.spacingBefore ?? 0,
      after: options.spacingAfter ?? 80,
      line: 276,
    },
    children: [
      bwText(text, {
        bold: options.bold,
        italic: options.italic,
        size: options.size,
      }),
    ],
  });
}

const NO_BORDERS = {
  top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
};

const SOLID_BLACK_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 6, color: BLACK },
  bottom: { style: BorderStyle.SINGLE, size: 6, color: BLACK },
  left: { style: BorderStyle.SINGLE, size: 6, color: BLACK },
  right: { style: BorderStyle.SINGLE, size: 6, color: BLACK },
};

function formatGrassrootsStatusVi(
  status: GrassrootsReportStatus | null
): string {
  switch (status) {
    case GrassrootsReportStatus.APPROVED:
      return "Đạt";
    case GrassrootsReportStatus.RECEIVED:
      return "Đã tiếp nhận";
    case GrassrootsReportStatus.NEEDS_INFO:
      return "Cần bổ sung";
    case GrassrootsReportStatus.SUBMITTED:
    default:
      return "Mới gửi";
  }
}

function getOrgHeaderAndSigner(orgCode: GrassrootsOrgCode): {
  agencyUpper: string;
  signerOrgLine: string;
  signerRoleLine: string;
} {
  switch (orgCode) {
    case "HOI_PHU_NU":
      return {
        agencyUpper: "HỘI LIÊN HIỆP PHỤ NỮ",
        signerOrgLine: "TM. BAN CHẤP HÀNH HỘI LHPN XÃ",
        signerRoleLine: "CHỦ TỊCH",
      };
    case "HOI_NONG_DAN":
      return {
        agencyUpper: "HỘI NÔNG DÂN",
        signerOrgLine: "TM. BAN CHẤP HÀNH HỘI NÔNG DÂN XÃ",
        signerRoleLine: "CHỦ TỊCH",
      };
    case "DOAN_THANH_NIEN":
      return {
        agencyUpper: "ĐOÀN TNCS HỒ CHÍ MINH",
        signerOrgLine: "TM. BAN CHẤP HÀNH ĐOÀN XÃ",
        signerRoleLine: "BÍ THƯ",
      };
    case "HOI_CCB":
      return {
        agencyUpper: "HỘI CỰU CHIẾN BINH",
        signerOrgLine: "TM. BAN CHẤP HÀNH HỘI CCB XÃ",
        signerRoleLine: "CHỦ TỊCH",
      };
    case "BAN_CTMT":
    default:
      return {
        agencyUpper: "ỦY BAN MTTQ VIỆT NAM",
        signerOrgLine: "TM. ỦY BAN MTTQ VIỆT NAM XÃ",
        signerRoleLine: "CHỦ TỊCH",
      };
  }
}

/**
 * Generates a Nghị định 30/2020/NĐ-CP compliant .docx report for grassroots activities:
 * - Pure black & white (#000000), Times New Roman 13pt
 * - Dash (-) and plus (+) list prefixes only (no circular bullets)
 * - "XÃ EA SÚP" on its own separate line
 * - Village mode: covers all 5 grassroots orgs in that village, signed by Trưởng Ban CTMT
 * - Org mode: covers all 20 villages for that org, signed by Chủ tịch/Bí thư of that org
 */
export async function generateGrassrootsReportDocx(
  input: GrassrootsDocxInput
): Promise<Buffer> {
  const now = input.generatedAt ?? new Date();
  const day = formatInTimeZone(now, VN_TIMEZONE, "dd");
  const month = formatInTimeZone(now, VN_TIMEZONE, "MM");
  const year = formatInTimeZone(now, VN_TIMEZONE, "yyyy");

  const villageName =
    input.mode === "village"
      ? getVillageName(input.villageCode) ?? input.villageCode ?? "THÔN/BUÔN"
      : "";

  const orgCode: GrassrootsOrgCode = input.orgCode ?? "BAN_CTMT";
  const orgLabel =
    getGrassrootsOrgLabel(orgCode) ?? GRASSROOTS_ORG_MAP[orgCode].label;
  const orgMeta = getOrgHeaderAndSigner(orgCode);

  const leftHeaderLines: Paragraph[] =
    input.mode === "village"
      ? [
          bwParagraph("BAN CÔNG TÁC MẶT TRẬN", {
            bold: true,
            size: SIZE_12PT,
            alignment: AlignmentType.CENTER,
            spacingAfter: 20,
          }),
          bwParagraph(villageName.toUpperCase(), {
            bold: true,
            size: SIZE_12PT,
            alignment: AlignmentType.CENTER,
            spacingAfter: 20,
          }),
          bwParagraph("XÃ EA SÚP", {
            bold: true,
            size: SIZE_12PT,
            alignment: AlignmentType.CENTER,
            spacingAfter: 20,
          }),
          bwParagraph("-------", {
            alignment: AlignmentType.CENTER,
            spacingAfter: 40,
          }),
        ]
      : [
          bwParagraph(orgMeta.agencyUpper, {
            bold: true,
            size: SIZE_12PT,
            alignment: AlignmentType.CENTER,
            spacingAfter: 20,
          }),
          bwParagraph("XÃ EA SÚP", {
            bold: true,
            size: SIZE_12PT,
            alignment: AlignmentType.CENTER,
            spacingAfter: 20,
          }),
          bwParagraph("-------", {
            alignment: AlignmentType.CENTER,
            spacingAfter: 40,
          }),
        ];

  const headerTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 44, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            children: leftHeaderLines,
          }),
          new TableCell({
            width: { size: 56, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            children: [
              bwParagraph("CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM", {
                bold: true,
                size: SIZE_12PT,
                alignment: AlignmentType.CENTER,
                spacingAfter: 20,
              }),
              bwParagraph("Độc lập - Tự do - Hạnh phúc", {
                bold: true,
                size: SIZE_12PT,
                alignment: AlignmentType.CENTER,
                spacingAfter: 20,
              }),
              bwParagraph("---------------", {
                alignment: AlignmentType.CENTER,
                spacingAfter: 40,
              }),
              bwParagraph(
                `Ea Súp, ngày ${day} tháng ${month} năm ${year}`,
                {
                  italic: true,
                  size: SIZE_12PT,
                  alignment: AlignmentType.RIGHT,
                  spacingAfter: 40,
                }
              ),
            ],
          }),
        ],
      }),
    ],
  });

  const reportSubtitle =
    input.mode === "village"
      ? `KẾT QUẢ HOẠT ĐỘNG CÁC TỔ CHỨC CƠ SỞ TẠI ${villageName.toUpperCase()} (ĐỦ 05 KHỐI)`
      : `KẾT QUẢ HOẠT ĐỘNG ${orgLabel.toUpperCase()} TẠI 20 THÔN, BUÔN XÃ EA SÚP`;

  // Summary Table
  const summaryRows: TableRow[] =
    input.mode === "village"
      ? [
          new TableRow({
            children: [
              "STT",
              "Tổ chức / Khối cơ sở",
              "Tổng việc",
              "Mới gửi",
              "Đã tiếp nhận",
              "Đạt",
            ].map(
              (h) =>
                new TableCell({
                  borders: SOLID_BLACK_BORDERS,
                  children: [
                    bwParagraph(h, {
                      bold: true,
                      size: SIZE_12PT,
                      alignment: AlignmentType.CENTER,
                      spacingAfter: 40,
                    }),
                  ],
                })
            ),
          }),
          ...GRASSROOTS_ORGS.map((org, idx) => {
            const orgTasks = input.tasks.filter((t) => t.orgCode === org.code);
            const submitted = orgTasks.filter(
              (t) =>
                t.grassrootsStatus === GrassrootsReportStatus.SUBMITTED ||
                t.grassrootsStatus === null
            ).length;
            const received = orgTasks.filter(
              (t) => t.grassrootsStatus === GrassrootsReportStatus.RECEIVED
            ).length;
            const approved = orgTasks.filter(
              (t) => t.grassrootsStatus === GrassrootsReportStatus.APPROVED
            ).length;

            return new TableRow({
              children: [
                String(idx + 1),
                org.label,
                String(orgTasks.length),
                String(submitted),
                String(received),
                String(approved),
              ].map(
                (val, colIdx) =>
                  new TableCell({
                    borders: SOLID_BLACK_BORDERS,
                    children: [
                      bwParagraph(val, {
                        size: SIZE_12PT,
                        alignment:
                          colIdx === 1
                            ? AlignmentType.LEFT
                            : AlignmentType.CENTER,
                        spacingAfter: 40,
                      }),
                    ],
                  })
              ),
            });
          }),
        ]
      : [
          new TableRow({
            children: [
              "STT",
              "Thôn / Buôn",
              "Tổng việc",
              "Mới gửi",
              "Đã tiếp nhận",
              "Đạt",
            ].map(
              (h) =>
                new TableCell({
                  borders: SOLID_BLACK_BORDERS,
                  children: [
                    bwParagraph(h, {
                      bold: true,
                      size: SIZE_12PT,
                      alignment: AlignmentType.CENTER,
                      spacingAfter: 40,
                    }),
                  ],
                })
            ),
          }),
          ...EA_SUP_VILLAGES.map((v, idx) => {
            const vTasks = input.tasks.filter((t) => t.villageCode === v.code);
            const submitted = vTasks.filter(
              (t) =>
                t.grassrootsStatus === GrassrootsReportStatus.SUBMITTED ||
                t.grassrootsStatus === null
            ).length;
            const received = vTasks.filter(
              (t) => t.grassrootsStatus === GrassrootsReportStatus.RECEIVED
            ).length;
            const approved = vTasks.filter(
              (t) => t.grassrootsStatus === GrassrootsReportStatus.APPROVED
            ).length;

            return new TableRow({
              children: [
                String(idx + 1),
                v.name,
                String(vTasks.length),
                String(submitted),
                String(received),
                String(approved),
              ].map(
                (val, colIdx) =>
                  new TableCell({
                    borders: SOLID_BLACK_BORDERS,
                    children: [
                      bwParagraph(val, {
                        size: SIZE_12PT,
                        alignment:
                          colIdx === 1
                            ? AlignmentType.LEFT
                            : AlignmentType.CENTER,
                        spacingAfter: 40,
                      }),
                    ],
                  })
              ),
            });
          }),
        ];

  const summaryTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: summaryRows,
  });

  // Detailed list using ONLY '-' and '+' (strictly no circular bullets)
  const detailParagraphs: Paragraph[] = [];

  if (input.mode === "village") {
    for (const org of GRASSROOTS_ORGS) {
      const orgTasks = input.tasks.filter((t) => t.orgCode === org.code);
      detailParagraphs.push(
        bwParagraph(`- ${org.label} (${orgTasks.length} công việc/báo cáo):`, {
          bold: true,
          spacingAfter: 40,
        })
      );
      if (orgTasks.length === 0) {
        detailParagraphs.push(
          bwParagraph("+ Chưa có báo cáo phát sinh.", { spacingAfter: 60 })
        );
      } else {
        for (const t of orgTasks) {
          const dateStr = formatInTimeZone(
            t.createdAt,
            VN_TIMEZONE,
            "dd/MM/yyyy"
          );
          const statusStr = formatGrassrootsStatusVi(t.grassrootsStatus);
          detailParagraphs.push(
            bwParagraph(
              `+ [${t.code}] ${t.title} (${t.authorName} - ${dateStr} - ${statusStr})`,
              { spacingAfter: 40 }
            )
          );
          if (t.reportSummary || t.description) {
            detailParagraphs.push(
              bwParagraph(
                `+ Nội dung/Kết quả: ${t.reportSummary || t.description}`,
                { spacingAfter: 60 }
              )
            );
          }
        }
      }
    }
  } else {
    for (const t of input.tasks) {
      const vLabel =
        t.villageName || getVillageName(t.villageCode) || "Thôn/Buôn";
      const dateStr = formatInTimeZone(t.createdAt, VN_TIMEZONE, "dd/MM/yyyy");
      const statusStr = formatGrassrootsStatusVi(t.grassrootsStatus);
      detailParagraphs.push(
        bwParagraph(
          `- [${t.code}] (${vLabel}) ${t.title} - ${t.authorName} (${dateStr})`,
          { spacingAfter: 40 }
        )
      );
      detailParagraphs.push(
        bwParagraph(`+ Trạng thái: ${statusStr}`, { spacingAfter: 40 })
      );
      if (t.reportSummary || t.description) {
        detailParagraphs.push(
          bwParagraph(
            `+ Nội dung/Kết quả: ${t.reportSummary || t.description}`,
            { spacingAfter: 60 }
          )
        );
      }
    }
    if (detailParagraphs.length === 0) {
      detailParagraphs.push(
        bwParagraph(
          `- Chưa có hoạt động/báo cáo nào của ${GRASSROOTS_ORG_MAP[orgCode].label} trong phạm vi lọc.`,
          { spacingAfter: 80 }
        )
      );
    }
  }

  const signerTitleLine1 =
    input.mode === "village"
      ? "TM. BAN CÔNG TÁC MẶT TRẬN"
      : orgMeta.signerOrgLine;
  const signerTitleLine2 =
    input.mode === "village" ? "TRƯỞNG BAN" : orgMeta.signerRoleLine;

  const signatureTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 48, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            children: [
              bwParagraph("Nơi nhận:", {
                bold: true,
                italic: true,
                size: SIZE_12PT,
                spacingAfter: 20,
              }),
              bwParagraph("- Ủy ban MTTQ Việt Nam xã Ea Súp;", {
                size: SIZE_12PT,
                spacingAfter: 20,
              }),
              bwParagraph("- Lưu hồ sơ cơ sở.", {
                size: SIZE_12PT,
                spacingAfter: 20,
              }),
            ],
          }),
          new TableCell({
            width: { size: 52, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            children: [
              bwParagraph(signerTitleLine1, {
                bold: true,
                size: SIZE_12PT,
                alignment: AlignmentType.CENTER,
                spacingAfter: 20,
              }),
              bwParagraph(signerTitleLine2, {
                bold: true,
                size: SIZE_12PT,
                alignment: AlignmentType.CENTER,
                spacingAfter: 360,
              }),
              bwParagraph(input.signerName ?? "", {
                bold: true,
                alignment: AlignmentType.CENTER,
                spacingAfter: 40,
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1134,
              bottom: 1134,
              left: 1701,
              right: 850,
            },
          },
        },
        children: [
          headerTable,
          bwParagraph("", { spacingAfter: 120 }),
          bwParagraph("BÁO CÁO", {
            bold: true,
            alignment: AlignmentType.CENTER,
            spacingAfter: 40,
          }),
          bwParagraph(reportSubtitle, {
            bold: true,
            alignment: AlignmentType.CENTER,
            spacingAfter: 140,
          }),
          bwParagraph("I. TỔNG HỢP SỐ LIỆU HOẠT ĐỘNG CƠ SỞ", {
            bold: true,
            spacingBefore: 80,
            spacingAfter: 80,
          }),
          summaryTable,
          bwParagraph("", { spacingAfter: 100 }),
          bwParagraph("II. CHI TIẾT CÔNG VIỆC VÀ BÁO CÁO", {
            bold: true,
            spacingBefore: 80,
            spacingAfter: 80,
          }),
          ...detailParagraphs,
          bwParagraph("", { spacingAfter: 160 }),
          signatureTable,
        ],
      },
    ],
  });

  const buffer = await Packer.toBuffer(doc);
  return Buffer.from(buffer);
}
