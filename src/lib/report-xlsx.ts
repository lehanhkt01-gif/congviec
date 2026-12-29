import ExcelJS from "exceljs";
import { formatInTimeZone } from "date-fns-tz";
import { HourType } from "@prisma/client";
import { calculateTaskKpi } from "@/lib/kpi-engine";
import { DocxReportInput } from "@/lib/report-docx";
import { formatTaskStatusLabel, VN_TIMEZONE } from "@/lib/time-guard";

/**
 * Generates an .xlsx workbook linking KPI metrics per Hướng dẫn 05-HD/TU
 * and Nghị định 335/2025/NĐ-CP.
 */
export async function generateReportXlsx(
  input: DocxReportInput
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Ủy ban MTTQ Việt Nam xã Ea Súp (A15.131.04)";
  workbook.created = input.generatedAt ?? new Date();

  // Sheet 1: Tổng hợp KPI (05-HD/TU)
  const summarySheet = workbook.addWorksheet("Tổng hợp KPI (05-HD-TU)");
  summarySheet.addRow([
    "ỦY BAN MTTQ VIỆT NAM XÃ EA SÚP",
    "",
    "",
    "",
    `Mã cơ quan: ${input.agencyCode ?? "A15.131.04"}`,
  ]);
  summarySheet.addRow([`Kỳ báo cáo: ${input.periodLabel}`]);
  summarySheet.addRow([]);

  const summaryHeader = summarySheet.addRow([
    "STT",
    "Họ và tên",
    "Chức vụ",
    "Tổng nhiệm vụ",
    "Hoàn thành đúng hạn",
    "Hoàn thành (Quá hạn)",
    "Không hoàn thành (Quá hạn)",
    "Giờ sản phẩm (phút)",
    "Giờ hội họp (phút)",
    "Tổng điểm đạt",
    "Tổng điểm tối đa",
    "Điểm KPI (%)",
    "Xếp loại (05-HD/TU & NĐ 335)",
  ]);
  summaryHeader.font = { bold: true };

  input.userSummaries.forEach((u, index) => {
    summarySheet.addRow([
      index + 1,
      u.name,
      u.position,
      u.totalTasks,
      u.completedOnTime,
      u.completedOverdue,
      u.incompleteOverdue,
      u.productMinutes,
      u.meetingMinutes,
      u.earnedPoints,
      u.maxPoints,
      u.kpiScore,
      u.classification,
    ]);
  });

  summarySheet.columns.forEach((col) => {
    col.width = 20;
  });

  // Sheet 2: Chi tiết nhiệm vụ (NĐ 335/2025/NĐ-CP)
  const detailSheet = workbook.addWorksheet("Chi tiết nhiệm vụ (NĐ 335)");
  const detailHeader = detailSheet.addRow([
    "Mã nhiệm vụ",
    "Tên nhiệm vụ",
    "Cán bộ thực hiện",
    "Ngày thực hiện (UTC+7)",
    "Hạn xử lý (UTC+7)",
    "Trạng thái",
    "Quá hạn (phút)",
    "Độ phức tạp",
    "Loại giờ",
    "Định mức (phút)",
    "Thực tế (phút)",
    "Giảm trừ (%)",
    "Điểm đạt",
    "Điểm tối đa",
    "Tóm tắt kết quả",
  ]);
  detailHeader.font = { bold: true };

  for (const task of input.tasks) {
    const kpi = calculateTaskKpi(task);
    detailSheet.addRow([
      task.code,
      task.title,
      task.assigneeName,
      formatInTimeZone(task.scheduledDate, VN_TIMEZONE, "dd/MM/yyyy"),
      formatInTimeZone(task.dueAt, VN_TIMEZONE, "dd/MM/yyyy HH:mm"),
      formatTaskStatusLabel(task.status, task.overdueMinutes),
      task.overdueMinutes,
      task.complexity,
      task.hourType === HourType.PRODUCT ? "Sản phẩm" : "Hội họp",
      task.estimatedMinutes,
      task.actualMinutes ?? task.estimatedMinutes,
      kpi.effectivePenaltyPercent,
      kpi.earnedPoints,
      kpi.maxPoints,
      task.resultSummary ?? "",
    ]);
  }

  detailSheet.columns.forEach((col) => {
    col.width = 22;
  });

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
