"use client";

import React, { useEffect, useState } from "react";
import { Camera, Send } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import {
  EvidenceUploader,
  type UploadedEvidence,
} from "@/components/tasks/EvidenceUploader";
import {
  EA_SUP_VILLAGES,
  GRASSROOTS_ORGS,
  getGrassrootsOrgLabel,
  getVillageName,
} from "@/lib/constants/villages";
import {
  getTodayVietnamDateInput,
  type GrassrootsSessionUser,
} from "./grassroots-types";

export interface GrassrootsTaskModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
  currentUser: GrassrootsSessionUser | null;
}

export function GrassrootsTaskModal({
  open,
  onClose,
  onCreated,
  currentUser,
}: GrassrootsTaskModalProps) {
  const isVillageRep = (currentUser?.role as string | undefined) === "VILLAGE_REP";
  const isBanCtmtRep = isVillageRep && currentUser?.orgCode === "BAN_CTMT";

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [reportSummary, setReportSummary] = useState("");
  const [scheduledDate, setScheduledDate] = useState(getTodayVietnamDateInput);
  const [villageCode, setVillageCode] = useState(
    currentUser?.villageCode || "THON_1"
  );
  const [orgCode, setOrgCode] = useState(currentUser?.orgCode || "BAN_CTMT");
  const [attachments, setAttachments] = useState<UploadedEvidence[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTitle("");
    setDescription("");
    setReportSummary("");
    setScheduledDate(getTodayVietnamDateInput());
    setVillageCode(currentUser?.villageCode || "THON_1");
    setOrgCode(
      currentUser?.orgCode &&
        GRASSROOTS_ORGS.some((o) => o.code === currentUser.orgCode)
        ? currentUser.orgCode
        : "BAN_CTMT"
    );
    setAttachments([]);
    setError(null);
  }, [open, currentUser]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Vui lòng nhập tiêu đề công việc / báo cáo.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/grassroots/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || title.trim(),
          reportSummary: reportSummary.trim() || undefined,
          scheduledDate,
          villageCode: isVillageRep
            ? currentUser?.villageCode ?? villageCode
            : villageCode,
          orgCode: isVillageRep
            ? isBanCtmtRep
              ? orgCode
              : currentUser?.orgCode ?? orgCode
            : orgCode,
          reportAttachments: attachments.map((a) => ({
            fileName: a.fileName,
            fileUrl: a.fileUrl,
            size: a.size,
            isImage: a.isImage,
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error ?? "Không thể gửi báo cáo cơ sở.");
      }

      onCreated();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Lỗi kết nối khi gửi báo cáo."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const fixedVillageLabel =
    currentUser?.villageName ||
    getVillageName(currentUser?.villageCode) ||
    "Thôn/Buôn";
  const fixedOrgLabel =
    getGrassrootsOrgLabel(currentUser?.orgCode) || "Khối cơ sở";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Đăng ký việc / Gửi báo cáo cơ sở"
      subtitle={
        isVillageRep
          ? `${fixedVillageLabel} · ${fixedOrgLabel}`
          : "Ghi nhận hoạt động tại 20 thôn, buôn xã Ea Súp"
      }
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {isVillageRep ? (
          isBanCtmtRep ? (
            <div className="space-y-2.5 rounded-lg border border-stone-200 bg-surface-warm p-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-bold text-stone-900">
                  {fixedVillageLabel}
                </span>
                <span className="text-stone-400">·</span>
                <span className="font-semibold text-accent">
                  Ban CTMT giao / báo cáo cho đoàn thể tại thôn
                </span>
              </div>
              <div>
                <label
                  htmlFor="gr-rep-org"
                  className="mb-1 block text-xs font-bold text-stone-800"
                >
                  Chọn Tổ chức / Đoàn thể thực hiện tại {fixedVillageLabel}
                </label>
                <select
                  id="gr-rep-org"
                  value={orgCode}
                  onChange={(e) => setOrgCode(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-sm text-stone-900 focus:border-accent focus:outline-none sm:min-h-[40px]"
                >
                  {GRASSROOTS_ORGS.map((o) => (
                    <option key={o.code} value={o.code}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-stone-200 bg-surface-warm px-3 py-2 text-xs">
              <span className="font-bold text-stone-900">
                {fixedVillageLabel}
              </span>
              <span className="text-stone-400">·</span>
              <span className="font-semibold text-accent">{fixedOrgLabel}</span>
            </div>
          )
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-800">
                Thôn / Buôn
              </label>
              <select
                value={villageCode}
                onChange={(e) => setVillageCode(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-xs font-semibold text-stone-900 focus:border-accent focus:outline-none"
              >
                {EA_SUP_VILLAGES.map((v) => (
                  <option key={v.code} value={v.code}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-800">
                Khối đoàn thể
              </label>
              <select
                value={orgCode}
                onChange={(e) => setOrgCode(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-xs font-semibold text-stone-900 focus:border-accent focus:outline-none"
              >
                {GRASSROOTS_ORGS.map((o) => (
                  <option key={o.code} value={o.code}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <div>
          <label
            htmlFor="gr-title"
            className="mb-1 block text-xs font-bold text-stone-800"
          >
            Tên công việc / Nội dung báo cáo{" "}
            <span className="text-accent">*</span>
          </label>
          <input
            id="gr-title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="VD: Ra quân vệ sinh đường làng ngõ xóm, họp chi hội..."
            className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-xs text-stone-900 placeholder:text-stone-400 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="gr-date"
              className="mb-1 block text-xs font-bold text-stone-800"
            >
              Ngày thực hiện
            </label>
            <input
              id="gr-date"
              type="date"
              value={scheduledDate}
              onChange={(e) => setScheduledDate(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-xs font-semibold text-stone-900 focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="gr-desc"
            className="mb-1 block text-xs font-bold text-stone-800"
          >
            Mô tả chi tiết
          </label>
          <textarea
            id="gr-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Nội dung triển khai, số lượng hội viên/người dân tham gia..."
            className="w-full rounded-lg border border-stone-300 bg-surface-card px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
        </div>

        <div>
          <label
            htmlFor="gr-summary"
            className="mb-1 block text-xs font-bold text-stone-800"
          >
            Kết quả thực hiện (nếu đã hoàn thành)
          </label>
          <textarea
            id="gr-summary"
            rows={2}
            value={reportSummary}
            onChange={(e) => setReportSummary(e.target.value)}
            placeholder="Tóm tắt kết quả đạt được tại thôn/buôn..."
            className="w-full rounded-lg border border-stone-300 bg-surface-card px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
        </div>

        <div className="rounded-xl border border-stone-200 bg-surface-warm p-3">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-stone-800">
            <Camera className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>Đính kèm ảnh chụp thực tế / tài liệu</span>
          </div>
          <EvidenceUploader
            items={attachments}
            onChange={setAttachments}
            disabled={submitting}
          />
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-accent/25 bg-accent-soft px-3 py-2 text-xs font-semibold text-accent"
          >
            {error}
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-2 border-t border-stone-200 pt-3 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={submitting}
            className="min-h-[44px] w-full sm:w-auto"
          >
            Hủy
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={submitting}
            icon={<Send className="h-4 w-4" />}
            className="min-h-[44px] w-full sm:w-auto"
          >
            Gửi báo cáo cơ sở
          </Button>
        </div>
      </form>
    </Modal>
  );
}
