export type Role = "EXECUTIVE" | "DEPUTY" | "STAFF" | "GUEST";

export type Complexity = "EASY" | "NORMAL" | "HARD";

export type HourType = "PRODUCT" | "MEETING";

export type TaskStatus =
  | "SCHEDULED"
  | "IN_PROGRESS"
  | "PENDING_REVIEW"
  | "COMPLETED"
  | "COMPLETED_OVERDUE"
  | "INCOMPLETE_OVERDUE"
  | "RETURNED";

export type DashboardMode = "agency" | "personal";

export type ReportPeriod =
  | "day"
  | "week"
  | "month"
  | "prev_month"
  | "year"
  | "prev_year"
  | "all"
  | "custom"
  | "party_15"
  | "mttq_13"
  | "ccb_10";

export type OrgCode =
  | "MTTQ"
  | "HOI_NONG_DAN"
  | "HOI_PHU_NU"
  | "DOAN_THANH_NIEN"
  | "HOI_CCB"
  | "VAN_PHONG_KE_TOAN";

export interface DeputyPermissions {
  scope: "ORG" | "ALL";
  canApprove: boolean;
  canExportReport: boolean;
  canAssignAll: boolean;
  canManageStaffTasks?: boolean;
  canViewAll?: boolean;
}

export interface UserProfile {
  id: string;
  email?: string | null;
  name: string;
  position: string;
  role: Role;
  vtvlCode?: string | null;
  orgCode?: string;
  villageCode?: string | null;
  villageName?: string | null;
  avatarUrl?: string | null;
  weeklyHoursQuota?: number;
  sortOrder?: number;
  isActive?: boolean;
  deletedAt?: string | null;
  mustChangePassword?: boolean;
  permissions?: DeputyPermissions | null;
  createdAt?: string;
}

export type UserItem = UserProfile;

export interface CatalogItem {
  id: string;
  code: string;
  title: string;
  description: string;
  defaultComplexity: Complexity;
  defaultHourType: HourType;
  estimatedMinutes: number;
  isActive: boolean;
}

export interface TaskEvidenceItem {
  id: string;
  taskId: string;
  uploaderId: string;
  fileName: string;
  fileUrl: string;
  note?: string | null;
  createdAt: string;
}

export interface TaskItem {
  id: string;
  code: string;
  title: string;
  description: string;
  catalogId?: string | null;
  assigneeId: string;
  creatorId: string;
  approverId?: string | null;
  scheduledDate: string;
  startAt: string;
  dueAt: string;
  resultLockAt: string;
  completedAt?: string | null;
  submittedAt?: string | null;
  overdueMinutes: number;
  isDefinitionLocked: boolean;
  isResultLocked: boolean;
  complexity: Complexity;
  hourType: HourType;
  estimatedMinutes: number;
  actualMinutes?: number | null;
  status: TaskStatus;
  resultSummary?: string | null;
  kpiPenaltyPercent: number;
  reviewNote?: string | null;
  createdAt: string;
  updatedAt: string;
  assignee?: {
    id: string;
    name: string;
    position: string;
    role: Role;
  };
  creator?: {
    id: string;
    name: string;
    position: string;
  };
  approver?: {
    id: string;
    name: string;
    position: string;
  } | null;
  catalog?: {
    id: string;
    code: string;
    title: string;
  } | null;
  evidences?: TaskEvidenceItem[];
  groupKey?: string;
  coAssignees?: Array<{
    taskId: string;
    userId: string;
    name: string;
    status: TaskStatus;
  }>;
}

export interface KpiSummaryData {
  totalTasks: number;
  completedOnTime: number;
  overdueTasks: number;
  incompleteOverdue?: number;
  completedOverdue?: number;
  pendingReview?: number;
  onTimeRate: number;
  kpiScore: number;
  classification?: string;
}

export interface StaffProgressItem {
  userId: string;
  name: string;
  position: string;
  role: Role;
  totalTasks: number;
  completedTasks: number;
  onTimeTasks: number;
  overdueTasks: number;
  kpiScore: number;
  completionRate: number;
}

export interface WorkloadHeatmapItem {
  userId: string;
  name: string;
  position: string;
  totalHours: number;
  weeklyCapacityHours: number;
  utilizationPercent: number;
  dailyHours?: Record<string, number>;
}

export interface HourBreakdownData {
  productHours: number;
  meetingHours: number;
  totalHours: number;
  productPercent: number;
  meetingPercent: number;
}

export interface OverdueRadarItem {
  id: string;
  code: string;
  title: string;
  assigneeName: string;
  assigneeId: string;
  status: TaskStatus;
  dueAt: string;
  resultLockAt: string;
  overdueMinutes: number;
  urgency: "OVERDUE" | "LOCKING_SOON";
  minutesToLock?: number;
}

export interface DashboardResponse {
  mode: DashboardMode;
  period: ReportPeriod;
  range?: {
    from: string;
    to: string;
    label?: string;
  };
  kpiSummary: KpiSummaryData;
  staffProgress: StaffProgressItem[];
  workloadHeatmap: WorkloadHeatmapItem[];
  hourBreakdown: HourBreakdownData;
  overdueRadar: OverdueRadarItem[];
  futureTasks: TaskItem[];
  pendingReviewTasks?: TaskItem[];
  staffOptions?: Array<{ id: string; name: string }>;
}
