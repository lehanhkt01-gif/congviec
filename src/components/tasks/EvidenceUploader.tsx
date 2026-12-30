"use client";

import React, { useRef, useState } from "react";
import { FileText, ImageIcon, Loader2, Paperclip, X } from "lucide-react";
import {
  compressImageUnder2MB,
  isImageFileNameOrType,
} from "@/components/utils/image-compress";

export interface UploadedEvidence {
  fileName: string;
  fileUrl: string;
  size?: number;
  isImage?: boolean;
  compressedNote?: string;
}

export interface EvidenceUploaderProps {
  items: UploadedEvidence[];
  onChange: (next: UploadedEvidence[]) => void;
  disabled?: boolean;
}

const MAX_IMAGES = 5;

function formatSize(bytes?: number): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)}MB`;
}

export function EvidenceUploader({
  items,
  onChange,
  disabled = false,
}: EvidenceUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const imageCount = items.filter(
    (it) => it.isImage || isImageFileNameOrType(it.fileName)
  ).length;

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (selected.length === 0) return;

    setError(null);

    const newImages = selected.filter((f) =>
      isImageFileNameOrType(f.name, f.type)
    );
    if (imageCount + newImages.length > MAX_IMAGES) {
      setError(`Giới hạn tối đa ${MAX_IMAGES} tấm ảnh cho mỗi lần đính kèm.`);
      return;
    }

    setUploading(true);
    try {
      const processedFiles: File[] = [];
      const notes = new Map<string, string>();

      for (const file of selected) {
        if (
          isImageFileNameOrType(file.name, file.type) &&
          file.size > 2 * 1024 * 1024
        ) {
          const compressed = await compressImageUnder2MB(file);
          notes.set(
            compressed.name,
            `Đã nén ${formatSize(file.size)} → ${formatSize(compressed.size)}`
          );
          processedFiles.push(compressed);
        } else {
          processedFiles.push(file);
        }
      }

      const formData = new FormData();
      formData.set("existingImageCount", String(imageCount));
      for (const pf of processedFiles) {
        formData.append("files", pf);
      }

      const res = await fetch("/api/uploads", {
        method: "POST",
        body: formData,
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(payload?.error ?? "Không thể tải tệp lên máy chủ.");
        return;
      }

      const saved: UploadedEvidence[] = Array.isArray(payload?.files)
        ? payload.files.map((f: UploadedEvidence) => ({
            ...f,
            compressedNote: notes.get(f.fileName),
          }))
        : [];
      onChange([...items, ...saved]);
    } catch {
      setError("Lỗi xử lý hoặc tải tệp lên VPS.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          disabled={disabled || uploading}
          onClick={() => inputRef.current?.click()}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-stone-300 bg-surface-card px-3 py-1.5 text-xs font-semibold text-stone-800 transition-colors hover:bg-surface-muted disabled:opacity-50"
        >
          {uploading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />
          ) : (
            <Paperclip className="h-3.5 w-3.5 text-accent" />
          )}
          <span>
            {uploading
              ? "Đang nén & tải lên..."
              : "Tải tệp văn bản / Hình ảnh lên VPS"}
          </span>
        </button>

        <span className="text-[11px] text-stone-500">
          Ảnh: {imageCount}/{MAX_IMAGES} (ảnh &gt;2MB tự nén &lt;2MB)
        </span>
      </div>

      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,image/*"
        onChange={handleFileSelect}
        className="hidden"
      />

      {error ? (
        <p role="alert" className="text-[11px] font-semibold text-accent">
          {error}
        </p>
      ) : null}

      {items.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {items.map((item, idx) => (
            <div
              key={`${item.fileUrl}-${idx}`}
              className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-stone-200 bg-surface-card px-2 py-1 text-[11px] text-stone-800"
            >
              {item.isImage ? (
                <ImageIcon className="h-3.5 w-3.5 shrink-0 text-blue-600" />
              ) : (
                <FileText className="h-3.5 w-3.5 shrink-0 text-accent" />
              )}
              <a
                href={item.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="max-w-[160px] truncate font-medium hover:underline"
              >
                {item.fileName}
              </a>
              {item.size ? (
                <span className="text-[10px] text-stone-500">
                  ({formatSize(item.size)})
                </span>
              ) : null}
              {item.compressedNote ? (
                <span className="rounded bg-blue-50 px-1 text-[10px] font-semibold text-blue-700">
                  {item.compressedNote}
                </span>
              ) : null}
              <button
                type="button"
                aria-label={`Gỡ ${item.fileName}`}
                onClick={() =>
                  onChange(items.filter((_, i) => i !== idx))
                }
                className="ml-0.5 rounded p-0.5 text-stone-400 hover:bg-stone-100 hover:text-accent"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
