import type { DeputyPermissions, OrgCode, Role } from "@/components/types";
import type { BadgeTone } from "@/components/ui/Badge";

export const ORG_OPTIONS: { value: OrgCode; label: string; shortLabel: string }[] = [
  {
    value: "MTTQ",
    label: "Cơ quan Ủy ban MTTQ Việt Nam xã",
    shortLabel: "MTTQ",
  },
  {
    value: "HOI_NONG_DAN",
    label: "Hội Nông dân xã",
    shortLabel: "Hội Nông dân",
  },
  {
    value: "HOI_PHU_NU",
    label: "Hội Liên hiệp Phụ nữ xã",
    shortLabel: "Hội Phụ nữ",
  },
  {
    value: "DOAN_THANH_NIEN",
    label: "Đoàn TNCS Hồ Chí Minh xã",
    shortLabel: "Đoàn Thanh niên",
  },
  {
    value: "HOI_CCB",
    label: "Hội Cựu chiến binh xã",
    shortLabel: "Hội CCB",
  },
  {
    value: "VAN_PHONG_KE_TOAN",
    label: "Văn phòng - Kế toán cơ quan",
    shortLabel: "VP - Kế toán",
  },
];

export const DEFAULT_DEPUTY_PERMISSIONS: DeputyPermissions = {
  scope: "ORG",
  canApprove: true,
  canExportReport: true,
  canAssignAll: false,
  canManageStaffTasks: false,
  canViewAll: false,
};

export function getOrgLabel(orgCode?: string | null): string {
  if (!orgCode) return "MTTQ";
  const found = ORG_OPTIONS.find((item) => item.value === orgCode);
  return found ? found.shortLabel : orgCode;
}

export function getOrgFullLabel(orgCode?: string | null): string {
  if (!orgCode) return "Cơ quan Ủy ban MTTQ Việt Nam xã";
  const found = ORG_OPTIONS.find((item) => item.value === orgCode);
  return found ? found.label : orgCode;
}

export function getRoleBadgeTone(role: Role): BadgeTone {
  switch (role) {
    case "EXECUTIVE":
      return "solid-accent";
    case "DEPUTY":
      return "ink";
    case "STAFF":
      return "neutral";
    case "GUEST":
      return "accent";
    default:
      return "neutral";
  }
}

export function summarizeDeputyPermissions(
  permissions?: DeputyPermissions | null
): string[] {
  const perms = permissions ?? DEFAULT_DEPUTY_PERMISSIONS;
  const tags: string[] = [
    perms.scope === "ALL" ? "Phạm vi: Toàn cơ quan" : "Phạm vi: Theo khối",
  ];
  if (perms.canApprove) tags.push("Duyệt việc");
  if (perms.canExportReport) tags.push("Xuất báo cáo");
  if (perms.canAssignAll) tags.push("Giao việc toàn CQ");
  if (perms.canManageStaffTasks) tags.push("Sửa/thêm/bớt việc CB");
  if (perms.canViewAll) tags.push("Xem toàn HT");
  return tags;
}
