"use client";

import React, { useMemo, useState } from "react";
import { Calendar, Heart, Inbox, MessageCircle, Building2, MapPin } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import {
  GRASSROOTS_STATUS_META,
  type GrassrootsReportStatus,
} from "@/components/grassroots/grassroots-types";
import {
  GRASSROOTS_ORGS,
  getGrassrootsOrgLabel,
  getVillageName,
  type GrassrootsOrgCode,
  type VillageCode,
} from "@/lib/constants/villages";
import { formatVietnamDate } from "@/components/utils/time";

export type PublicOrgStatus = "GOOD" | "ACTIVE" | "EMPTY";
export type PublicRating = "TICH_CUC" | "DANG_TRIEN_KHAI" | "CAN_DON_DOC";

export interface PublicVillageOrgMetric {
  total: number;
  approved: number;
  status: PublicOrgStatus;
}

export interface PublicVillageMetric {
  villageCode: VillageCode;
  villageName: string;
  shortName: string;
  totalTasks: number;
  approvedCount: number;
  receivedCount: number;
  submittedCount: number;
  needsInfoCount: number;
  qualityRate: number;
  activeOrgsCount: number;
  rating: PublicRating;
  orgs: Record<GrassrootsOrgCode, PublicVillageOrgMetric>;
}

export interface PublicOrgMetric {
  orgCode: GrassrootsOrgCode;
  label: string;
  shortLabel: string;
  activeVillagesCount: number;
  totalTasks: number;
  approvedCount: number;
  receivedCount: number;
  submittedCount: number;
  needsInfoCount: number;
  qualityRate: number;
  rating: PublicRating;
  activeVillageCodes: VillageCode[];
  emptyVillageCodes: VillageCode[];
}

export interface PublicActivityItem {
  id: string;
  title: string;
  villageCode: string | null;
  villageName: string | null;
  orgCode: string | null;
  grassrootsStatus: GrassrootsReportStatus | string | null;
  scheduledDate: string;
  createdAt: string;
  heartCount: number;
  commentCount: number;
  reportSummary: string | null;
}

export interface VillageDetailDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  items: PublicActivityItem[];
  initialVillageCode?: string | null;
  initialOrgCode?: string | null;
}

const STATUS_FILTER_OPTIONS: Array<{
  value: "ALL" | GrassrootsReportStatus;
  label: string;
}> = [
  { value: "ALL", label: "Tất cả" },
  { value: "APPROVED", label: "Đạt" },
  { value: "RECEIVED", label: "Đã tiếp nhận" },
  { value: "SUBMITTED", label: "Mới gửi" },
  { value: "NEEDS_INFO", label: "Cần bổ sung" },
];

function getStatusBadge(status: string | null | undefined) {
  if (status && status in GRASSROOTS_STATUS_META) {
    const meta = GRASSROOTS_STATUS_META[status as GrassrootsReportStatus];
    return (
      <span
        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold leading-tight ${meta.badgeClass}`}
      >
        {meta.label}
      </span>
    );
  }
  return <Badge tone="neutral">Đã ghi nhận</Badge>;
}

export function VillageDetailDrawer({
  open,
  onClose,
  title,
  subtitle,
  items,
  initialVillageCode = null,
  initialOrgCode = null,
}: VillageDetailDrawerProps) {
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | GrassrootsReportStatus
  >("ALL");
  const [orgFilter, setOrgFilter] = useState<string>("ALL");

  // Reset local filters whenever drawer target changes
  React.useEffect(() => {
    if (open) {
      setStatusFilter("ALL");
      setOrgFilter(initialOrgCode ?? "ALL");
    }
  }, [open, initialVillageCode, initialOrgCode]);

  const scopedItems = useMemo(() => {
    return items.filter((item) => {
      if (initialVillageCode && item.villageCode !== initialVillageCode) {
        return false;
      }
      if (orgFilter !== "ALL" && item.orgCode !== orgFilter) {
        return false;
      }
      if (statusFilter !== "ALL" && item.grassrootsStatus !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [items, initialVillageCode, orgFilter, statusFilter]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        {/* Quick filters inside drawer */}
        <div className="space-y-2.5 border-b border-stone-200 pb-3">
          {!initialOrgCode ? (
            <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap pb-1">
              <button
                type="button"
                onClick={() => setOrgFilter("ALL")}
                className={`min-h-[36px] shrink-0 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  orgFilter === "ALL"
                    ? "border-accent bg-accent text-white"
                    : "border-stone-200 bg-surface-warm text-stone-700 hover:bg-surface-muted"
                }`}
              >
                Tất cả tổ chức
              </button>
              {GRASSROOTS_ORGS.map((org) => (
                <button
                  key={org.code}
                  type="button"
                  onClick={() => setOrgFilter(org.code)}
                  className={`min-h-[36px] shrink-0 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    orgFilter === org.code
                      ? "border-accent bg-accent text-white"
                      : "border-stone-200 bg-surface-warm text-stone-700 hover:bg-surface-muted"
                  }`}
                >
                  {org.shortLabel}
                </button>
              ))}
            </div>
          ) : null}

          <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap pb-1">
            {STATUS_FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
                className={`min-h-[36px] shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  statusFilter === opt.value
                    ? "border-stone-900 bg-stone-900 text-white"
                    : "border-stone-200 bg-surface-card text-stone-700 hover:bg-surface-muted"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Count summary */}
        <div className="flex items-center justify-between text-xs text-stone-600">
          <span>
            Hiển thị{" "}
            <strong className="font-bold text-stone-900">
              {scopedItems.length}
            </strong>{" "}
            hoạt động công khai
          </span>
          <span className="text-[11px] text-stone-500">
            Đã ẩn thông tin cá nhân
          </span>
        </div>

        {/* Activity list */}
        {scopedItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-stone-300 bg-surface-warm px-4 py-8 text-center">
            <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-surface-muted text-stone-500">
              <Inbox className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold text-stone-900">
              Chưa có hoạt động phù hợp
            </p>
            <p className="mt-1 max-w-xs text-xs text-stone-600">
              Không có báo cáo công khai nào khớp bộ lọc trong kỳ đang xem.
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {scopedItems.map((item) => {
              const villageLabel =
                item.villageName ??
                getVillageName(item.villageCode) ??
                "Cơ sở";
              const orgLabel =
                getGrassrootsOrgLabel(item.orgCode) ?? "Đoàn thể cơ sở";

              return (
                <li
                  key={item.id}
                  className="rounded-xl border border-stone-200 bg-surface-warm p-3.5 transition-colors hover:border-stone-300"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="text-sm font-bold leading-snug text-stone-900">
                      {item.title}
                    </h3>
                    {getStatusBadge(item.grassrootsStatus)}
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600">
                    <span className="inline-flex items-center gap-1">
                      <MapPin
                        className="h-3.5 w-3.5 shrink-0 text-accent"
                        aria-hidden="true"
                      />
                      <span className="font-medium text-stone-800">
                        {villageLabel}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Building2
                        className="h-3.5 w-3.5 shrink-0 text-stone-500"
                        aria-hidden="true"
                      />
                      <span>{orgLabel}</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar
                        className="h-3.5 w-3.5 shrink-0 text-stone-500"
                        aria-hidden="true"
                      />
                      <span>{formatVietnamDate(item.scheduledDate)}</span>
                    </span>
                  </div>

                  {item.reportSummary ? (
                    <p className="mt-2 rounded-lg border border-stone-200/80 bg-surface-card px-3 py-2 text-xs leading-relaxed text-stone-700">
                      {item.reportSummary}
                    </p>
                  ) : null}

                  <div className="mt-2.5 flex items-center gap-4 text-xs text-stone-500">
                    <span className="inline-flex items-center gap-1">
                      <Heart
                        className="h-3.5 w-3.5 text-accent"
                        aria-hidden="true"
                      />
                      <span>{item.heartCount}</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MessageCircle
                        className="h-3.5 w-3.5 text-stone-500"
                        aria-hidden="true"
                      />
                      <span>{item.commentCount}</span>
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Modal>
  );
}
