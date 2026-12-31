"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, RotateCcw, Send, Trash2 } from "lucide-react";
import type { Complexity, HourType, TaskItem } from "@/components/types";
import {
  formatVietnamDateTime,
  getComplexityLabel,
} from "@/components/utils/time";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import {
  EvidenceUploader,
  type UploadedEvidence,
} from "@/components/tasks/EvidenceUploader";

/* ==================== EDIT TASK MODAL ==================== */
export function EditTaskModal({
  task,
  onClose,
  onSaved,
  onRequestDelete,
}: {
  task: TaskItem | null;
  onClose: () => void;
  onSaved: () => void;
  onRequestDelete?: () => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [complexity, setComplexity] = useState<Complexity>("NORMAL");
  const [hourType, setHourType] = useState<HourType>("PRODUCT");
  const [estimatedMinutes, setEstimatedMinutes] = useState(60);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (task) {
      setTitle(task.title);
      setDescription(task.description);
      setComplexity(task.complexity);
      setHourType(task.hourType);
      setEstimatedMinutes(task.estimatedMinutes);
      setError(null);
    }
  }, [task]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!task) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          complexity,
          hourType,
          estimatedMinutes: Number(estimatedMinutes),
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(payload?.error ?? "Không thể cập nhật nhiệm vụ.");
        return;
      }
      onSaved();
      onClose();
    } catch {
      setError("Lỗi kết nối khi cập nhật nhiệm vụ.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={Boolean(task)}
      onClose={onClose}
      title={task ? `Sửa nhiệm vụ ${task.code}` : ""}
      subtitle={
        task ? `Hạn gốc: ${formatVietnamDateTime(task.dueAt)}` : undefined
      }
    >
      <form onSubmit={handleSave} className="space-y-4">
        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-accent/30 bg-accent-soft p-3 text-xs text-accent"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <div>
          <label className="mb-1 block text-xs font-semibold text-stone-800">
            Tên nhiệm vụ
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="min-h-[40px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-stone-800">
            Mô tả
          </label>
          <textarea
            rows={3}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-stone-300 bg-surface-card p-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-800">
              Độ phức tạp
            </label>
            <select
              value={complexity}
              onChange={(e) => setComplexity(e.target.value as Complexity)}
              className="min-h-[40px] w-full rounded-lg border border-stone-300 bg-surface-card px-2.5 text-xs text-stone-900 focus:border-accent focus:outline-none"
            >
              <option value="EASY">{getComplexityLabel("EASY")}</option>
              <option value="NORMAL">{getComplexityLabel("NORMAL")}</option>
              <option value="HARD">{getComplexityLabel("HARD")}</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-800">
              Loại giờ
            </label>
            <select
              value={hourType}
              onChange={(e) => setHourType(e.target.value as HourType)}
              className="min-h-[40px] w-full rounded-lg border border-stone-300 bg-surface-card px-2.5 text-xs text-stone-900 focus:border-accent focus:outline-none"
            >
              <option value="PRODUCT">Sản phẩm</option>
              <option value="MEETING">Họp</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-800">
              Dự kiến (phút)
            </label>
            <input
              type="number"
              min={15}
              max={480}
              step={15}
              value={estimatedMinutes}
              onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
              className="min-h-[40px] w-full rounded-lg border border-stone-300 bg-surface-card px-2.5 text-xs text-stone-900 focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 pt-3">
          <div>
            {onRequestDelete ? (
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={onRequestDelete}
                disabled={loading}
                icon={<Trash2 className="h-3.5 w-3.5" />}
              >
                Xóa nhiệm vụ
              </Button>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onClose}
              disabled={loading}
            >
              Hủy
            </Button>
            <Button type="submit" variant="primary" size="sm" loading={loading}>
              Lưu thay đổi
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

/* ==================== SUBMIT RESULT MODAL ==================== */
export function SubmitResultModal({
  task,
  onClose,
  onSubmitted,
}: {
  task: TaskItem | null;
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const [resultSummary, setResultSummary] = useState("");
  const [actualMinutes, setActualMinutes] = useState<number>(60);
  const [evidenceName, setEvidenceName] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [uploadedEvidences, setUploadedEvidences] = useState<
    UploadedEvidence[]
  >([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (task) {
      setResultSummary(task.resultSummary ?? "");
      setActualMinutes(task.actualMinutes ?? task.estimatedMinutes ?? 60);
      setEvidenceName("");
      setEvidenceUrl("");
      setUploadedEvidences([]);
      setError(null);
    }
  }, [task]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!task) return;
    if (!resultSummary.trim()) {
      setError("Vui lòng nhập tóm tắt kết quả thực hiện.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const manualEvidence =
        evidenceName.trim() && evidenceUrl.trim()
          ? [{ fileName: evidenceName.trim(), fileUrl: evidenceUrl.trim() }]
          : [];
      const evidences = [
        ...uploadedEvidences.map((ev) => ({
          fileName: ev.fileName,
          fileUrl: ev.fileUrl,
        })),
        ...manualEvidence,
      ];

      const res = await fetch(`/api/tasks/${task.id}/result`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resultSummary: resultSummary.trim(),
          actualMinutes: Number(actualMinutes) || 60,
          evidences,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(payload?.error ?? "Không thể nộp kết quả.");
        return;
      }
      onSubmitted();
      onClose();
    } catch {
      setError("Lỗi kết nối khi nộp kết quả.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={Boolean(task)}
      onClose={onClose}
      title={task ? `Nộp kết quả: ${task.code}` : ""}
      subtitle={
        task
          ? `Khóa kết quả T+1: ${formatVietnamDateTime(task.resultLockAt)}`
          : undefined
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-accent/30 bg-accent-soft p-3 text-xs text-accent"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <div>
          <label className="mb-1 block text-xs font-semibold text-stone-800">
            Tóm tắt kết quả thực hiện <span className="text-accent">*</span>
          </label>
          <textarea
            rows={4}
            required
            value={resultSummary}
            onChange={(e) => setResultSummary(e.target.value)}
            placeholder="Nêu rõ số văn bản, nội dung đã hoàn thành, kết quả đạt được..."
            className="w-full rounded-lg border border-stone-300 bg-surface-card p-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-stone-800">
            Thời gian thực tế (phút)
          </label>
          <input
            type="number"
            min={5}
            max={960}
            required
            value={actualMinutes}
            onChange={(e) => setActualMinutes(Number(e.target.value))}
            className="min-h-[40px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
        </div>

        <div className="rounded-lg border border-stone-200 bg-surface-warm p-3 space-y-2.5">
          <p className="text-xs font-bold text-stone-800">
            Minh chứng đính kèm (tùy chọn)
          </p>
          <EvidenceUploader
            items={uploadedEvidences}
            onChange={setUploadedEvidences}
            disabled={loading}
          />
          <input
            type="text"
            value={evidenceName}
            onChange={(e) => setEvidenceName(e.target.value)}
            placeholder="Tên tệp minh chứng (VD: BaoCao_Tuan12.pdf)"
            className="min-h-[38px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-xs text-stone-900 focus:border-accent focus:outline-none"
          />
          <input
            type="url"
            value={evidenceUrl}
            onChange={(e) => setEvidenceUrl(e.target.value)}
            placeholder="Đường dẫn minh chứng (https://...)"
            className="min-h-[38px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-xs text-stone-900 focus:border-accent focus:outline-none"
          />
        </div>

        <div className="flex justify-end gap-2 border-t border-stone-200 pt-3">
          <Button variant="secondary" size="sm" onClick={onClose} disabled={loading}>
            Hủy
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            loading={loading}
            icon={<Send className="h-3.5 w-3.5" />}
          >
            Nộp kết quả
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/* ==================== REVIEW TASK MODAL ==================== */
export function ReviewTaskModal({
  task,
  onClose,
  onReviewed,
}: {
  task: TaskItem | null;
  onClose: () => void;
  onReviewed: () => void;
}) {
  const [reviewNote, setReviewNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (task) {
      setReviewNote("");
      setError(null);
    }
  }, [task]);

  async function handleReview(decision: "APPROVE" | "RETURN") {
    if (!task) return;
    if (decision === "RETURN" && !reviewNote.trim()) {
      setError("Vui lòng nhập lý do trả lại nhiệm vụ.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/tasks/${task.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          reviewNote: reviewNote.trim() || undefined,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(payload?.error ?? "Không thể duyệt nhiệm vụ.");
        return;
      }
      onReviewed();
      onClose();
    } catch {
      setError("Lỗi kết nối khi duyệt nhiệm vụ.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={Boolean(task)}
      onClose={onClose}
      title={task ? `Duyệt nhiệm vụ: ${task.code}` : ""}
      subtitle={task ? task.title : undefined}
    >
      <div className="space-y-4">
        {task?.resultSummary ? (
          <div className="rounded-lg border border-stone-200 bg-surface-warm p-3">
            <p className="text-[11px] font-bold uppercase text-stone-500">
              Kết quả cán bộ đã nộp
            </p>
            <p className="mt-1 text-sm text-stone-900">{task.resultSummary}</p>
          </div>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-accent/30 bg-accent-soft p-3 text-xs text-accent"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <div>
          <label className="mb-1 block text-xs font-semibold text-stone-800">
            Nhận xét của lãnh đạo (bắt buộc nếu trả lại)
          </label>
          <textarea
            rows={3}
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
            placeholder="Nhập ý kiến đánh giá hoặc yêu cầu bổ sung..."
            className="w-full rounded-lg border border-stone-300 bg-surface-card p-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-stone-200 pt-3">
          <Button variant="secondary" size="sm" onClick={onClose} disabled={loading}>
            Đóng
          </Button>
          <Button
            variant="danger"
            size="sm"
            loading={loading}
            onClick={() => handleReview("RETURN")}
            icon={<RotateCcw className="h-3.5 w-3.5" />}
          >
            Trả lại
          </Button>
          <Button
            variant="primary"
            size="sm"
            loading={loading}
            onClick={() => handleReview("APPROVE")}
            icon={<CheckCircle2 className="h-3.5 w-3.5" />}
          >
            Phê duyệt
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/* ==================== DELETE CONFIRM MODAL ==================== */
export function DeleteTaskModal({
  task,
  onClose,
  onDeleted,
}: {
  task: TaskItem | null;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    if (!task) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "DELETE",
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(payload?.error ?? "Không thể xóa nhiệm vụ.");
        return;
      }
      onDeleted();
      onClose();
    } catch {
      setError("Lỗi kết nối khi xóa nhiệm vụ.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={Boolean(task)}
      onClose={onClose}
      title="Xác nhận xóa nhiệm vụ"
      subtitle={task ? `${task.code} — ${task.title}` : undefined}
    >
      <div className="space-y-4">
        <p className="text-sm text-stone-700">
          Bạn có chắc chắn muốn xóa nhiệm vụ này? Thao tác chỉ hợp lệ trước hạn
          xử lý gốc.
        </p>
        {error ? (
          <div
            role="alert"
            className="rounded-lg border border-accent/30 bg-accent-soft p-3 text-xs text-accent"
          >
            {error}
          </div>
        ) : null}
        <div className="flex justify-end gap-2 border-t border-stone-200 pt-3">
          <Button variant="secondary" size="sm" onClick={onClose} disabled={loading}>
            Hủy
          </Button>
          <Button
            variant="danger"
            size="sm"
            loading={loading}
            onClick={handleDelete}
            icon={<Trash2 className="h-3.5 w-3.5" />}
          >
            Xác nhận xóa
          </Button>
        </div>
      </div>
    </Modal>
  );
}
