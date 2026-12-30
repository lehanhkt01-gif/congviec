"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  Camera,
  Eye,
  EyeOff,
  KeyRound,
  Save,
  Trash2,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import type { UserProfile } from "@/components/types";

export interface ProfileSettingsModalProps {
  open: boolean;
  onClose: () => void;
  user: UserProfile;
  onUpdated: (updated: UserProfile) => void;
}

async function compressAvatarIfNeeded(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size <= 512 * 1024) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new window.Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const maxDim = 512;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob) {
              resolve(file);
              return;
            }
            const nextName = file.name.replace(/\.[^.]+$/, "") + ".jpg";
            resolve(new File([blob], nextName, { type: "image/jpeg" }));
          },
          "image/jpeg",
          0.85
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "CB";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

export function ProfileSettingsModal({
  open,
  onClose,
  user,
  onUpdated,
}: ProfileSettingsModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState(user.name);
  const [position, setPosition] = useState(user.position);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    user.avatarUrl ?? null
  );

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(user.name);
    setPosition(user.position);
    setAvatarUrl(user.avatarUrl ?? null);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setError(null);
  }, [open, user]);

  async function handleAvatarFileChange(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const rawFile = e.target.files?.[0];
    e.target.value = "";
    if (!rawFile) return;

    if (!rawFile.type.startsWith("image/")) {
      setError("Vui lòng chọn tệp hình ảnh (JPG, PNG, WebP).");
      return;
    }

    setUploadingAvatar(true);
    setError(null);
    try {
      const processed = await compressAvatarIfNeeded(rawFile);
      const formData = new FormData();
      formData.append("files", processed);

      const res = await fetch("/api/uploads", {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !Array.isArray(data?.files) || !data.files[0]?.fileUrl) {
        throw new Error(data?.error ?? "Không thể tải ảnh đại diện.");
      }

      setAvatarUrl(data.files[0].fileUrl);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Lỗi khi tải ảnh đại diện."
      );
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim() || !position.trim()) {
      setError("Họ và tên và chức vụ không được để trống.");
      return;
    }

    if (newPassword || confirmPassword) {
      if (newPassword.length < 6) {
        setError("Mật khẩu mới phải có ít nhất 6 ký tự.");
        return;
      }
      if (newPassword !== confirmPassword) {
        setError("Mật khẩu mới nhập lại không khớp.");
        return;
      }
    }

    setSaving(true);
    try {
      const res = await fetch("/api/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          position: position.trim(),
          avatarUrl,
          ...(newPassword
            ? {
                currentPassword,
                newPassword,
                confirmPassword,
              }
            : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.user) {
        throw new Error(data?.error ?? "Không thể cập nhật hồ sơ cá nhân.");
      }

      onUpdated(data.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi kết nối hệ thống.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Hồ sơ cá nhân & Bảo mật"
      subtitle={user.email ?? undefined}
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <div className="rounded-lg border border-accent/30 bg-accent-soft px-3 py-2 text-xs font-medium text-accent">
            {error}
          </div>
        ) : null}

        {/* Avatar Section */}
        <div className="flex items-center gap-4 rounded-xl border border-stone-200 bg-surface-warm p-3">
          {avatarUrl ? (
            <Image
              src={avatarUrl}
              alt={name || "Avatar"}
              width={64}
              height={64}
              unoptimized
              className="h-16 w-16 shrink-0 rounded-full border border-stone-200 object-cover"
            />
          ) : (
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-accent text-lg font-extrabold text-white">
              {getInitials(name || user.name)}
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="text-xs font-bold text-stone-800">Ảnh đại diện</p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarFileChange}
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={uploadingAvatar}
                onClick={() => fileInputRef.current?.click()}
                icon={<Camera className="h-3.5 w-3.5" />}
                className="min-h-[36px]"
              >
                Đổi avatar
              </Button>
              {avatarUrl ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setAvatarUrl(null)}
                  icon={<Trash2 className="h-3.5 w-3.5 text-stone-500" />}
                  className="min-h-[36px] text-stone-600"
                >
                  Xóa
                </Button>
              ) : null}
            </div>
          </div>
        </div>

        {/* Name & Position */}
        <div className="space-y-3">
          <div>
            <label
              htmlFor="profile-name"
              className="mb-1 block text-xs font-bold text-stone-800"
            >
              Họ và tên <span className="text-accent">*</span>
            </label>
            <input
              id="profile-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </div>

          <div>
            <label
              htmlFor="profile-position"
              className="mb-1 block text-xs font-bold text-stone-800"
            >
              Chức vụ / Chức danh <span className="text-accent">*</span>
            </label>
            <input
              id="profile-position"
              type="text"
              required
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-stone-300 bg-surface-card px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </div>
        </div>

        {/* Optional Password Change */}
        <div className="space-y-2.5 rounded-xl border border-stone-200 bg-surface-warm/70 p-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-stone-800">
            <KeyRound className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Đổi mật khẩu (bỏ trống nếu giữ nguyên)</span>
          </div>

          <div>
            <label
              htmlFor="profile-current-pw"
              className="mb-1 block text-[11px] font-semibold text-stone-700"
            >
              Mật khẩu hiện tại
            </label>
            <div className="relative">
              <input
                id="profile-current-pw"
                type={showCurrentPw ? "text" : "password"}
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
                className="min-h-[38px] w-full rounded-lg border border-stone-300 bg-surface-card pl-3 pr-10 text-xs text-stone-900 focus:border-accent focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPw((p) => !p)}
                aria-label={showCurrentPw ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                className="absolute right-1 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-stone-500 hover:text-stone-800"
              >
                {showCurrentPw ? (
                  <EyeOff className="h-3.5 w-3.5" />
                ) : (
                  <Eye className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="profile-new-pw"
                className="mb-1 block text-[11px] font-semibold text-stone-700"
              >
                Mật khẩu mới
              </label>
              <div className="relative">
                <input
                  id="profile-new-pw"
                  type={showNewPw ? "text" : "password"}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Ít nhất 6 ký tự"
                  className="min-h-[38px] w-full rounded-lg border border-stone-300 bg-surface-card pl-3 pr-9 text-xs text-stone-900 focus:border-accent focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPw((p) => !p)}
                  aria-label={showNewPw ? "Ẩn mật khẩu mới" : "Hiện mật khẩu mới"}
                  className="absolute right-1 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-stone-500 hover:text-stone-800"
                >
                  {showNewPw ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-confirm-pw"
                className="mb-1 block text-[11px] font-semibold text-stone-700"
              >
                Nhập lại mật khẩu mới
              </label>
              <div className="relative">
                <input
                  id="profile-confirm-pw"
                  type={showConfirmPw ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu"
                  className="min-h-[38px] w-full rounded-lg border border-stone-300 bg-surface-card pl-3 pr-9 text-xs text-stone-900 focus:border-accent focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPw((p) => !p)}
                  aria-label={
                    showConfirmPw
                      ? "Ẩn mật khẩu nhập lại"
                      : "Hiện mật khẩu nhập lại"
                  }
                  className="absolute right-1 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-stone-500 hover:text-stone-800"
                >
                  {showConfirmPw ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-stone-200 pt-3 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            className="min-h-[42px] w-full sm:w-auto"
          >
            Hủy
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={saving}
            icon={<Save className="h-4 w-4" />}
            className="min-h-[42px] w-full sm:w-auto"
          >
            Lưu thay đổi
          </Button>
        </div>
      </form>
    </Modal>
  );
}
