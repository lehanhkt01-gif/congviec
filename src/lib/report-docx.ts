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
import { Complexity, HourType, TaskStatus } from "@prisma/client";
import { calculateTaskKpi, UserKpiSummary } from "@/lib/kpi-engine";
import { formatTaskStatusLabel, VN_TIMEZONE } from "@/lib/time-guard";

export interface DocxReportTaskItem {
  id: string;
  code: string;
  title: string;
  assigneeName: string;
  assigneeId: string;
  scheduledDate: Date;
  dueAt: Date;
  status: TaskStatus;
  complexity: Complexity;
  hourType: HourType;
  estimatedMinutes: number;
  actualMinutes: number | null;
  overdueMinutes: number;
  kpiPenaltyPercent: number;
  resultSummary: string | null;
}

export interface DocxReportInput {
  periodLabel: string;
  generatedAt?: Date;
  agencyCode?: string;
  signerTitle?: string;
  signerName?: string;
  tasks: DocxReportTaskItem[];
  userSummaries: Array<
    UserKpiSummary & {
      name: string;
      position: string;
    }
  >;
}

const FONT_NAME = "Times New Roman";
const SIZE_13PT = 26; // 13pt in half-points
const SIZE_12PT = 24; // 12pt in half-points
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
      line: 276, // 1.15 line spacing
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

/**
 * Generates a .docx report strictly following Nghị định 30/2020/NĐ-CP:
 * - Pure black & white (#000000)
 * - Times New Roman 13pt
 * - Dash (-) and plus (+) list prefixes only (no circular bullets)
 * - "XÃ EA SÚP" on its own separate line
 */
export async function generateReportDocx(
  input: DocxReportInput
): Promise<Buffer> {
  const now = input.generatedAt ?? new Date();
  const day = formatInTimeZone(now, VN_TIMEZONE, "dd");
  const month = formatInTimeZone(now, VN_TIMEZONE, "MM");
  const year = formatInTimeZone(now, VN_TIMEZONE, "yyyy");

  const totalTasks = input.tasks.length;
  const completedOnTime = input.tasks.filter(
    (t) => t.status === TaskStatus.COMPLETED
  ).length;
  const completedOverdue = input.tasks.filter(
    (t) => t.status === TaskStatus.COMPLETED_OVERDUE
  ).length;
  const incompleteOverdue = input.tasks.filter(
    (t) => t.status === TaskStatus.INCOMPLETE_OVERDUE
  ).length;

  // Header table per Nghị định 30/2020/NĐ-CP
  const headerTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 42, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            children: [
              bwParagraph("ỦY BAN MTTQ VIỆT NAM", {
                alignment: AlignmentType.CENTER,
                size: SIZE_12PT,
                spacingAfter: 20,
              }),
              bwParagraph("XÃ EA SÚP", {
                bold: true,
                alignment: AlignmentType.CENTER,
                size: SIZE_12PT,
                spacingAfter: 40,
              }),
              bwParagraph(`Số:     /BC-MTTQ`, {
                alignment: AlignmentType.CENTER,
                size: SIZE_13PT,
                spacingAfter: 20,
              }),
            ],
          }),
          new TableCell({
            width: { size: 58, type: WidthType.PERCENTAGE },
            borders: NO_BORDERS,
            children: [
              bwParagraph("CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM", {
                bold: true,
                alignment: AlignmentType.CENTER,
                size: SIZE_12PT,
                spacingAfter: 20,
              }),
              bwParagraph("Độc lập - Tự do - Hạnh phúc", {
                bold: true,
                alignment: AlignmentType.CENTER,
                size: SIZE_13PT,
                spacingAfter: 40,
              }),
              bwParagraph(`Ea Súp, ngày ${day} tháng ${month} năm ${year}`, {
                italic: true,
                alignment: AlignmentType.CENTER,
                size: SIZE_13PT,
                spacingAfter: 20,
              }),
            ],
          }),
        ],
      }),
    ],
  });

  // Summary table per user
  const summaryRows = [
    new TableRow({
      tableHeader: true,
      children: [
        "STT",
        "Họ và tên",
        "Tổng việc",
        "Đúng hạn",
        "Quá hạn",
        "Không HT",
        "Điểm KPI",
      ].map(
        (header) =>
          new TableCell({
            borders: SOLID_BLACK_BORDERS,
            children: [
              bwParagraph(header, {
                bold: true,
                size: SIZE_12PT,
                alignment: AlignmentType.CENTER,
                spacingAfter: 40,
              }),
            ],
          })
      ),
    }),
    ...input.userSummaries.map(
      (u, idx) =>
        new TableRow({
          children: [
            String(idx + 1),
            `${u.name} (${u.position})`,
            String(u.totalTasks),
            String(u.completedOnTime),
            String(u.completedOverdue),
            String(u.incompleteOverdue),
            `${u.kpiScore}%`,
          ].map(
            (val, colIdx) =>
              new TableCell({
                borders: SOLID_BLACK_BORDERS,
                children: [
                  bwParagraph(val, {
                    size: SIZE_12PT,
                    alignment:
                      colIdx === 1 ? AlignmentType.LEFT : AlignmentType.CENTER,
                    spacingAfter: 40,
                  }),
                ],
              })
          ),
        })
    ),
  ];

  // Task detail list using ONLY '-' and '+' (strictly no circular bullets)
  const taskParagraphs: Paragraph[] = [];
  for (const task of input.tasks) {
    const statusLabel = formatTaskStatusLabel(task.status, task.overdueMinutes);
    const kpi = calculateTaskKpi(task);
    const dueStr = formatInTimeZone(task.dueAt, VN_TIMEZONE, "dd/MM/yyyy HH:mm");

    taskParagraphs.push(
      bwParagraph(
        `- [${task.code}] ${task.title} (${task.assigneeName} - Hạn: ${dueStr})`,
        { spacingAfter: 40 }
      )
    );
    taskParagraphs.push(
      bwParagraph(
        `+ Trạng thái: ${statusLabel}; Loại giờ: ${task.hourType === HourType.PRODUCT ? "Sản phẩm" : "Hội họp"}; Điểm KPI: ${kpi.earnedPoints}/${kpi.maxPoints}`,
        { spacingAfter: 60 }
      )
    );
    if (task.resultSummary) {
      taskParagraphs.push(
        bwParagraph(`+ Kết quả thực hiện: ${task.resultSummary}`, {
          spacingAfter: 80,
        })
      );
    }
  }

  if (taskParagraphs.length === 0) {
    taskParagraphs.push(
      bwParagraph("- Không có nhiệm vụ phát sinh trong kỳ báo cáo.", {
        spacingAfter: 80,
      })
    );
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1134, // 2cm
              bottom: 1134, // 2cm
              left: 1701, // 3cm
              right: 850, // 1.5cm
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
          bwParagraph(
            `KẾT QUẢ THỰC HIỆN NHIỆM VỤ VÀ ĐÁNH GIÁ KPI (${input.periodLabel.toUpperCase()})`,
            {
              bold: true,
              alignment: AlignmentType.CENTER,
              spacingAfter: 160,
            }
          ),
          bwParagraph("I. TỔNG HỢP CHUNG CƠ QUAN", {
            bold: true,
            spacingAfter: 80,
          }),
          bwParagraph(
            `- Mã định danh cơ quan: ${input.agencyCode ?? "A15.131.04"} (Ủy ban MTTQ Việt Nam xã Ea Súp).`,
            { spacingAfter: 60 }
          ),
          bwParagraph(`- Tổng số nhiệm vụ trong kỳ: ${totalTasks} nhiệm vụ.`, {
            spacingAfter: 60,
          }),
          bwParagraph(
            `+ Hoàn thành đúng hạn: ${completedOnTime} nhiệm vụ.`,
            { spacingAfter: 40 }
          ),
          bwParagraph(
            `+ Hoàn thành (Quá hạn): ${completedOverdue} nhiệm vụ.`,
            { spacingAfter: 40 }
          ),
          bwParagraph(
            `+ Không hoàn thành (Quá hạn): ${incompleteOverdue} nhiệm vụ.`,
            { spacingAfter: 120 }
          ),
          bwParagraph(
            "II. BẢNG TỔNG HỢP KPI THEO HƯỚNG DẪN 05-HD/TU & NĐ 335/2025/NĐ-CP",
            {
              bold: true,
              spacingAfter: 80,
            }
          ),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: summaryRows,
          }),
          bwParagraph("", { spacingAfter: 120 }),
          bwParagraph("III. CHI TIẾT KẾT QUẢ THỰC HIỆN NHIỆM VỤ", {
            bold: true,
            spacingAfter: 80,
          }),
          ...taskParagraphs,
          bwParagraph("", { spacingAfter: 160 }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    borders: NO_BORDERS,
                    children: [
                      bwParagraph("Nơi nhận:", { bold: true, size: SIZE_12PT }),
                      bwParagraph("- Thường trực Đảng ủy xã;", { size: SIZE_12PT }),
                      bwParagraph("- Ủy ban MTTQ Việt Nam tỉnh;", { size: SIZE_12PT }),
                      bwParagraph("- Lưu: VT.", { size: SIZE_12PT }),
                    ],
                  }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    borders: NO_BORDERS,
                    children: [
                      bwParagraph(input.signerTitle ?? "TM. BAN THƯỜNG TRỰC", {
                        bold: true,
                        alignment: AlignmentType.CENTER,
                        size: SIZE_13PT,
                      }),
                      bwParagraph("CHỦ TỊCH", {
                        bold: true,
                        alignment: AlignmentType.CENTER,
                        size: SIZE_13PT,
                        spacingAfter: 600,
                      }),
                      bwParagraph(input.signerName ?? "Nguyễn Văn Minh", {
                        bold: true,
                        alignment: AlignmentType.CENTER,
                        size: SIZE_13PT,
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      },
    ],
  });

  return Buffer.from(await Packer.toBuffer(doc));
}
