import type { UserProfile } from "@/components/types";
import type { UploadedEvidence } from "@/components/tasks/EvidenceUploader";

export type GrassrootsReportStatus =
  | "SUBMITTED"
  | "RECEIVED"
  | "APPROVED"
  | "NEEDS_INFO";

export interface GrassrootsSessionUser extends UserProfile {
  accountLayer?: string | null;
  villageCode?: string | null;
  villageName?: string | null;
  phone?: string | null;
}

export interface GrassrootsTaskAuthor {
  id: string;
  name: string;
  position?: string | null;
  orgCode?: string | null;
  villageCode?: string | null;
  villageName?: string | null;
  phone?: string | null;
}

export interface GrassrootsTaskItem {
  id: string;
  code: string;
  title: string;
  description: string;
  scheduledDate: string;
  startAt: string;
  dueAt: string;
  taskLayer?: string | null;
  villageCode?: string | null;
  villageName?: string | null;
  orgCode?: string | null;
  hasDeadline?: boolean;
  grassrootsStatus?: GrassrootsReportStatus | null;
  reportSummary?: string | null;
  reportAttachments?: UploadedEvidence[] | null;
  reviewNote?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  assigneeId: string;
  creatorId: string;
  author?: GrassrootsTaskAuthor | null;
  assignee?: GrassrootsTaskAuthor | null;
  creator?: GrassrootsTaskAuthor | null;
  reviewer?: {
    id: string;
    name: string;
    position?: string | null;
  } | null;
  reactionCount?: number;
  likedByMe?: boolean;
  commentCount?: number;
}

export interface GrassrootsUserItem {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  position: string;
  role: string;
  accountLayer?: string | null;
  orgCode: string;
  villageCode?: string | null;
  villageName?: string | null;
  isActive: boolean;
  deletedAt?: string | null;
  createdAt?: string;
}

export interface GrassrootsImportResult {
  created: number;
  updated: number;
  skipped: number;
  errors: Array<{
    row?: number;
    email?: string;
    message?: string;
    error?: string;
  }>;
}

export const GRASSROOTS_STATUS_META: Record<
  GrassrootsReportStatus,
  {
    label: string;
    badgeClass: string;
  }
> = {
  SUBMITTED: {
    label: "Mới gửi",
    badgeClass: "border-blue-200 bg-blue-50 text-blue-800",
  },
  RECEIVED: {
    label: "Đã tiếp nhận",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
  },
  APPROVED: {
    label: "Đạt",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  NEEDS_INFO: {
    label: "Cần bổ sung",
    badgeClass: "border-accent/30 bg-accent-soft text-accent",
  },
};

export function getTodayVietnamDateInput(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}
