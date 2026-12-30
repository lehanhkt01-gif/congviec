export type VillageCode =
  | "THON_1"
  | "THON_2"
  | "THON_3"
  | "THON_4"
  | "THON_5"
  | "THON_6"
  | "THON_7"
  | "THON_8"
  | "THON_9"
  | "THON_10"
  | "THON_11"
  | "THON_12"
  | "THON_13"
  | "THON_THANG_LOI"
  | "THON_DOAN_KET"
  | "THON_HOA_BINH"
  | "THON_BINH_LOI"
  | "BUON_A"
  | "BUON_B"
  | "BUON_C";

export type GrassrootsOrgCode =
  | "BAN_CTMT"
  | "HOI_NONG_DAN"
  | "HOI_PHU_NU"
  | "DOAN_THANH_NIEN"
  | "HOI_CCB";

export interface VillageItem {
  code: VillageCode;
  name: string;
  shortName: string;
  type: "THON" | "BUON";
  order: number;
}

export interface GrassrootsOrgItem {
  code: GrassrootsOrgCode;
  label: string;
  shortLabel: string;
  repTitle: string;
  order: number;
}

/**
 * Danh sách chính thức 20 thôn, buôn thuộc xã Ea Súp.
 */
export const EA_SUP_VILLAGES: readonly VillageItem[] = [
  { code: "THON_1", name: "Thôn 1", shortName: "Thôn 1", type: "THON", order: 1 },
  { code: "THON_2", name: "Thôn 2", shortName: "Thôn 2", type: "THON", order: 2 },
  { code: "THON_3", name: "Thôn 3", shortName: "Thôn 3", type: "THON", order: 3 },
  { code: "THON_4", name: "Thôn 4", shortName: "Thôn 4", type: "THON", order: 4 },
  { code: "THON_5", name: "Thôn 5", shortName: "Thôn 5", type: "THON", order: 5 },
  { code: "THON_6", name: "Thôn 6", shortName: "Thôn 6", type: "THON", order: 6 },
  { code: "THON_7", name: "Thôn 7", shortName: "Thôn 7", type: "THON", order: 7 },
  { code: "THON_8", name: "Thôn 8", shortName: "Thôn 8", type: "THON", order: 8 },
  { code: "THON_9", name: "Thôn 9", shortName: "Thôn 9", type: "THON", order: 9 },
  { code: "THON_10", name: "Thôn 10", shortName: "Thôn 10", type: "THON", order: 10 },
  { code: "THON_11", name: "Thôn 11", shortName: "Thôn 11", type: "THON", order: 11 },
  { code: "THON_12", name: "Thôn 12", shortName: "Thôn 12", type: "THON", order: 12 },
  { code: "THON_13", name: "Thôn 13", shortName: "Thôn 13", type: "THON", order: 13 },
  { code: "THON_THANG_LOI", name: "Thôn Thắng Lợi", shortName: "Thắng Lợi", type: "THON", order: 14 },
  { code: "THON_DOAN_KET", name: "Thôn Đoàn Kết", shortName: "Đoàn Kết", type: "THON", order: 15 },
  { code: "THON_HOA_BINH", name: "Thôn Hòa Bình", shortName: "Hòa Bình", type: "THON", order: 16 },
  { code: "THON_BINH_LOI", name: "Thôn Bình Lợi", shortName: "Bình Lợi", type: "THON", order: 17 },
  { code: "BUON_A", name: "Buôn A", shortName: "Buôn A", type: "BUON", order: 18 },
  { code: "BUON_B", name: "Buôn B", shortName: "Buôn B", type: "BUON", order: 19 },
  { code: "BUON_C", name: "Buôn C", shortName: "Buôn C", type: "BUON", order: 20 },
] as const;

/**
 * 05 khối cơ sở tại 20 thôn, buôn xã Ea Súp.
 */
export const GRASSROOTS_ORGS: readonly GrassrootsOrgItem[] = [
  {
    code: "BAN_CTMT",
    label: "Ban Công tác Mặt trận",
    shortLabel: "Ban CTMT",
    repTitle: "Trưởng Ban Công tác Mặt trận",
    order: 1,
  },
  {
    code: "HOI_NONG_DAN",
    label: "Hội Nông dân",
    shortLabel: "Hội Nông dân",
    repTitle: "Chi hội trưởng Nông dân",
    order: 2,
  },
  {
    code: "HOI_PHU_NU",
    label: "Hội Liên hiệp Phụ nữ",
    shortLabel: "Hội Phụ nữ",
    repTitle: "Chi hội trưởng Phụ nữ",
    order: 3,
  },
  {
    code: "DOAN_THANH_NIEN",
    label: "Đoàn Thanh niên",
    shortLabel: "Đoàn TN",
    repTitle: "Bí thư Chi đoàn",
    order: 4,
  },
  {
    code: "HOI_CCB",
    label: "Hội Cựu chiến binh",
    shortLabel: "Hội CCB",
    repTitle: "Chi hội trưởng Cựu chiến binh",
    order: 5,
  },
] as const;

export const VILLAGE_MAP: Record<VillageCode, VillageItem> = EA_SUP_VILLAGES.reduce(
  (acc, item) => {
    acc[item.code] = item;
    return acc;
  },
  {} as Record<VillageCode, VillageItem>
);

export const GRASSROOTS_ORG_MAP: Record<GrassrootsOrgCode, GrassrootsOrgItem> =
  GRASSROOTS_ORGS.reduce((acc, item) => {
    acc[item.code] = item;
    return acc;
  }, {} as Record<GrassrootsOrgCode, GrassrootsOrgItem>);

export function isValidVillageCode(code: string | null | undefined): code is VillageCode {
  return typeof code === "string" && code in VILLAGE_MAP;
}

export function isValidGrassrootsOrgCode(
  code: string | null | undefined
): code is GrassrootsOrgCode {
  return typeof code === "string" && code in GRASSROOTS_ORG_MAP;
}

export function getVillageName(code: string | null | undefined): string | null {
  if (!isValidVillageCode(code)) return null;
  return VILLAGE_MAP[code].name;
}

export function getGrassrootsOrgLabel(code: string | null | undefined): string | null {
  if (!isValidGrassrootsOrgCode(code)) return null;
  return GRASSROOTS_ORG_MAP[code].label;
}
