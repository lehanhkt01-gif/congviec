"use client";

import React, { useEffect, useRef, useState } from "react";
import { Camera, ChevronDown, Send } from "lucide-react";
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
  const isVillageRep =
    (currentUser?.role as string | undefined) === "VILLAGE_REP";
  const isBanCtmtRep = isVillageRep && currentUser?.orgCode === "BAN_CTMT";

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [reportSummary, setReportSummary] = useState("");
  const [scheduledDate, setScheduledDate] = useState(getTodayVietnamDateInput);
  const [noDeadline, setNoDeadline] = useState(false);

  // Single selectors for VILLAGE_REP
  const [villageCode, setVillageCode] = useState(
    currentUser?.villageCode || "THON_1"
  );
  const [orgCode, setOrgCode] = useState(currentUser?.orgCode || "BAN_CTMT");

  // Multi-selectors for Commune Agency Staff (EXECUTIVE / DEPUTY / STAFF)
  const [selectedVillages, setSelectedVillages] = useState<string[]>([
    "THON_1",
  ]);
  const [selectedOrgs, setSelectedOrgs] = useState<string[]>(["BAN_CTMT"]);
  const [villageMenuOpen, setVillageMenuOpen] = useState(false);
  const [orgMenuOpen, setOrgMenuOpen] = useState(false);

  const villageDropdownRef = useRef<HTMLDivElement | null>(null);
  const orgDropdownRef = useRef<HTMLDivElement | null>(null);

  const [attachments, setAttachments] = useState<UploadedEvidence[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTitle("");
    setDescription("");
    setReportSummary("");
    setScheduledDate(getTodayVietnamDateInput());
    setNoDeadline(false);
    setVillageMenuOpen(false);
    setOrgMenuOpen(false);

    const defaultOrg =
      currentUser?.orgCode &&
      GRASSROOTS_ORGS.some((o) => o.code === currentUser.orgCode)
        ? currentUser.orgCode
        : "BAN_CTMT";

    setVillageCode(currentUser?.villageCode || "THON_1");
    setOrgCode(defaultOrg);
    setSelectedVillages([EA_SUP_VILLAGES[0]?.code ?? "THON_1"]);
    setSelectedOrgs([defaultOrg]);
    setAttachments([]);
    setError(null);
  }, [open, currentUser]);

  useEffect(() => {
    if (!villageMenuOpen && !orgMenuOpen) return;
    function handleOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (
        villageMenuOpen &&
        villageDropdownRef.current &&
        !villageDropdownRef.current.contains(target)
      ) {
        setVillageMenuOpen(false);
      }
      if (
        orgMenuOpen &&
        orgDropdownRef.current &&
        !orgDropdownRef.current.contains(target)
      ) {
        setOrgMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [villageMenuOpen, orgMenuOpen]);

  function toggleVillage(code: string) {
    setSelectedVillages((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  }

  function toggleAllVillages() {
    if (selectedVillages.length === EA_SUP_VILLAGES.length) {
      setSelectedVillages([]);
    } else {
      setSelectedVillages(EA_SUP_VILLAGES.map((v) => v.code));
    }
  }

  function toggleOrg(code: string) {
    setSelectedOrgs((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  }

  function toggleAllOrgs() {
    if (selectedOrgs.length === GRASSROOTS_ORGS.length) {
      setSelectedOrgs([]);
    } else {
      setSelectedOrgs(GRASSROOTS_ORGS.map((o) => o.code));
    }
  }

  function getSelectedVillagesSummary(): string {
    if (selectedVillages.length === 0) return "Chọn thôn / buôn...";
    if (selectedVillages.length === EA_SUP_VILLAGES.length) {
      return `Tất cả ${EA_SUP_VILLAGES.length} thôn, buôn`;
    }
    const names = EA_SUP_VILLAGES.filter((v) =>
      selectedVillages.includes(v.code)
    ).map((v) => v.name);
    if (names.length <= 2) return names.join(", ");
    return `${names.slice(0, 2).join(", ")} (+${names.length - 2})`;
  }

  function getSelectedOrgsSummary(): string {
    if (selectedOrgs.length === 0) return "Chọn khối đoàn thể...";
    if (selectedOrgs.length === GRASSROOTS_ORGS.length) {
      return `Tất cả 0${GRASSROOTS_ORGS.length} khối đoàn thể`;
    }
    const labels = GRASSROOTS_ORGS.filter((o) =>
      selectedOrgs.includes(o.code)
    ).map((o) => o.shortLabel);
    if (labels.length <= 2) return labels.join(", ");
    return `${labels.slice(0, 2).join(", ")} (+${labels.length - 2})`;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Vui lòng nhập tiêu đề công việc / báo cáo.");
      return;
    }

    if (!isVillageRep) {
      if (selectedVillages.length === 0) {
        setError("Vui lòng chọn ít nhất 01 thôn/buôn để giao việc.");
        return;
      }
      if (selectedOrgs.length === 0) {
        setError("Vui lòng chọn ít nhất 01 khối đoàn thể để giao việc.");
        return;
      }
    }

    setSubmitting(true);
    setError(null);
    try {
      const payload = isVillageRep
        ? {
            title: title.trim(),
            description: description.trim() || title.trim(),
            reportSummary: reportSummary.trim() || undefined,
            scheduledDate,
            hasDeadline: true,
            villageCode: currentUser?.villageCode ?? villageCode,
            orgCode: isBanCtmtRep
              ? orgCode
              : currentUser?.orgCode ?? orgCode,
            reportAttachments: attachments.map((a) => ({
              fileName: a.fileName,
              fileUrl: a.fileUrl,
              size: a.size,
              isImage: a.isImage,
            })),
          }
        : {
            title: title.trim(),
            description: description.trim() || title.trim(),
            reportSummary: reportSummary.trim() || undefined,
            dueDate: noDeadline ? undefined : scheduledDate,
            scheduledDate: noDeadline ? undefined : scheduledDate,
            hasDeadline: !noDeadline,
            villageCodes: selectedVillages,
            orgCodes: selectedOrgs,
            reportAttachments: attachments.map((a) => ({
              fileName: a.fileName,
              fileUrl: a.fileUrl,
              size: a.size,
              isImage: a.isImage,
            })),
          };

      const res = await fetch("/api/grassroots/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error ?? "Không thể gửi công việc cơ sở.");
      }

      onCreated();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Lỗi kết nối khi gửi dữ liệu."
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
      title={
        isVillageRep
          ? "Đăng ký việc / Gửi báo cáo cơ sở"
          : "Giao việc cho Cơ sở (20 thôn, buôn)"
      }
      subtitle={
        isVillageRep
          ? `${fixedVillageLabel} · ${fixedOrgLabel}`
          : "Chọn một hoặc nhiều thôn/buôn và khối đoàn thể cần giao việc"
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
            {/* Multi-select Villages */}
            <div ref={villageDropdownRef} className="relative">
              <label className="mb-1 block text-xs font-bold text-stone-800">
                Thôn / Buôn ({selectedVillages.length}/20)
              </label>
              <button
                type="button"
                onClick={() => {
                  setVillageMenuOpen((p) => !p);
                  setOrgMenuOpen(false);
                }}
                aria-expanded={villageMenuOpen}
                className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border border-stone-300 bg-surface-card px-3 text-left text-xs font-semibold text-stone-900 hover:border-stone-400 focus:border-accent focus:outline-none"
              >
                <span className="truncate">{getSelectedVillagesSummary()}</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-stone-500 transition-transform ${
                    villageMenuOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {villageMenuOpen ? (
                <div className="absolute left-0 right-0 top-full z-40 mt-1 max-h-64 overflow-y-auto rounded-xl border border-stone-200 bg-surface-card p-2 shadow-xl">
                  <label className="mb-1.5 flex min-h-[36px] cursor-pointer items-center gap-2 rounded-lg border-b border-stone-100 px-2 py-1.5 text-xs font-bold text-accent hover:bg-surface-warm">
                    <input
                      type="checkbox"
                      checked={
                        selectedVillages.length === EA_SUP_VILLAGES.length
                      }
                      onChange={toggleAllVillages}
                      className="h-4 w-4 shrink-0 accent-accent"
                    />
                    <span>Chọn tất cả 20 thôn, buôn</span>
                  </label>
                  <div className="grid grid-cols-2 gap-1">
                    {EA_SUP_VILLAGES.map((v) => {
                      const checked = selectedVillages.includes(v.code);
                      return (
                        <label
                          key={v.code}
                          className={`flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                            checked
                              ? "bg-accent-soft/60 font-semibold text-stone-900"
                              : "text-stone-700 hover:bg-surface-warm"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleVillage(v.code)}
                            className="h-3.5 w-3.5 shrink-0 accent-accent"
                          />
                          <span className="truncate">{v.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Multi-select Grassroots Orgs */}
            <div ref={orgDropdownRef} className="relative">
              <label className="mb-1 block text-xs font-bold text-stone-800">
                Khối đoàn thể ({selectedOrgs.length}/5)
              </label>
              <button
                type="button"
                onClick={() => {
                  setOrgMenuOpen((p) => !p);
                  setVillageMenuOpen(false);
                }}
                aria-expanded={orgMenuOpen}
                className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border border-stone-300 bg-surface-card px-3 text-left text-xs font-semibold text-stone-900 hover:border-stone-400 focus:border-accent focus:outline-none"
              >
                <span className="truncate">{getSelectedOrgsSummary()}</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-stone-500 transition-transform ${
                    orgMenuOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {orgMenuOpen ? (
                <div className="absolute left-0 right-0 top-full z-40 mt-1 rounded-xl border border-stone-200 bg-surface-card p-2 shadow-xl">
                  <label className="mb-1.5 flex min-h-[36px] cursor-pointer items-center gap-2 rounded-lg border-b border-stone-100 px-2 py-1.5 text-xs font-bold text-accent hover:bg-surface-warm">
                    <input
                      type="checkbox"
                      checked={selectedOrgs.length === GRASSROOTS_ORGS.length}
                      onChange={toggleAllOrgs}
                      className="h-4 w-4 shrink-0 accent-accent"
                    />
                    <span>Chọn tất cả 05 khối đoàn thể</span>
                  </label>
                  <div className="space-y-1">
                    {GRASSROOTS_ORGS.map((o) => {
                      const checked = selectedOrgs.includes(o.code);
                      return (
                        <label
                          key={o.code}
                          className={`flex min-h-[36px] cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                            checked
                              ? "bg-accent-soft/60 font-semibold text-stone-900"
                              : "text-stone-700 hover:bg-surface-warm"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleOrg(o.code)}
                            className="h-4 w-4 shrink-0 accent-accent"
                          />
                          <span className="truncate">{o.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        )}

        <div>
          <label
            htmlFor="gr-title"
            className="mb-1 block text-xs font-bold text-stone-800"
          >
            {isVillageRep
              ? "Tên công việc / Nội dung báo cáo"
              : "Tên công việc / Nội dung giao"}{" "}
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

        {isVillageRep ? (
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
        ) : (
          <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="gr-due-date"
                className="mb-1 block text-xs font-bold text-stone-800"
              >
                Hạn thực hiện
              </label>
              {noDeadline ? (
                <div className="flex min-h-[44px] items-center rounded-lg border border-dashed border-stone-300 bg-surface-warm px-3 text-xs font-semibold text-stone-600">
                  Không giới hạn hạn thực hiện
                </div>
              ) : (
                <input
                  id="gr-due-date"
                  type="date"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-xs font-semibold text-stone-900 focus:border-accent focus:outline-none"
                />
              )}
            </div>

            <label
              className={`flex min-h-[44px] cursor-pointer select-none items-center gap-2 rounded-lg border px-3 text-xs font-bold transition-colors ${
                noDeadline
                  ? "border-accent bg-accent-soft/60 text-accent"
                  : "border-stone-300 bg-surface-warm text-stone-800 hover:bg-surface-muted"
              }`}
            >
              <input
                type="checkbox"
                checked={noDeadline}
                onChange={(e) => setNoDeadline(e.target.checked)}
                className="h-4 w-4 shrink-0 accent-accent"
              />
              <span>Không có hạn thực hiện</span>
            </label>
          </div>
        )}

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
            Gửi
          </Button>
        </div>
      </form>
    </Modal>
  );
}
