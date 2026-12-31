"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  AtSign,
  Bell,
  CheckCheck,
  ClipboardPlus,
  FileCheck2,
  MessageCircle,
  MessageSquare,
  RefreshCw,
  Send,
  X,
} from "lucide-react";
import { formatVietnamDateTime } from "@/components/utils/time";
import { PushNotificationToggle } from "@/components/notifications/PushNotificationToggle";

export type NotificationType =
  | "MENTION"
  | "NEW_TASK"
  | "GRASSROOTS_REPORT"
  | "TASK_COMMENT"
  | "REPORT_STATUS"
  | "CHAT_MENTION";

export interface NotificationItem {
  id: string;
  recipientId: string;
  actorId?: string | null;
  type: NotificationType;
  taskId?: string | null;
  commentId?: string | null;
  title: string;
  body: string;
  linkUrl: string;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
}

const POLL_INTERVAL_MS = 15_000;

function getTypeMeta(type: NotificationType): {
  label: string;
  icon: React.ReactNode;
  badgeClass: string;
} {
  switch (type) {
    case "MENTION":
      return {
        label: "Nhắc tên",
        icon: <AtSign className="h-3.5 w-3.5 text-accent" />,
        badgeClass: "bg-accent-soft text-accent border-accent/20",
      };
    case "CHAT_MENTION":
      return {
        label: "Nhắc tên nhóm chat",
        icon: <MessageCircle className="h-3.5 w-3.5 text-accent" />,
        badgeClass: "bg-accent-soft text-accent border-accent/20",
      };
    case "NEW_TASK":
      return {
        label: "Việc mới",
        icon: <ClipboardPlus className="h-3.5 w-3.5 text-blue-700" />,
        badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
      };
    case "GRASSROOTS_REPORT":
      return {
        label: "Báo cáo cơ sở",
        icon: <Send className="h-3.5 w-3.5 text-emerald-700" />,
        badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
      };
    case "REPORT_STATUS":
      return {
        label: "Kết quả duyệt",
        icon: <FileCheck2 className="h-3.5 w-3.5 text-amber-700" />,
        badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
      };
    case "TASK_COMMENT":
    default:
      return {
        label: "Bình luận",
        icon: <MessageSquare className="h-3.5 w-3.5 text-stone-700" />,
        badgeClass: "bg-stone-100 text-stone-700 border-stone-200",
      };
  }
}

function parseChatLink(
  linkUrl: string | null | undefined
): { roomCode: string; msgId: string | null } | null {
  if (!linkUrl || !linkUrl.includes("openChat=")) return null;
  try {
    const url = new URL(linkUrl, "http://localhost");
    const roomCode = url.searchParams.get("openChat");
    if (!roomCode) return null;
    return { roomCode, msgId: url.searchParams.get("msgId") };
  } catch {
    return null;
  }
}

export interface NotificationBellProps {
  isGuest?: boolean;
}

export function NotificationBell({ isGuest = false }: NotificationBellProps) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mobileSheetRef = useRef<HTMLDivElement | null>(null);

  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const fetchNotifications = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
    }
    setError(null);
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (res.status === 401) return;
      if (!res.ok) {
        throw new Error("Không thể tải thông báo.");
      }
      const data = await res.json();
      setNotifications(
        Array.isArray(data?.notifications) ? data.notifications : []
      );
      setUnreadCount(
        typeof data?.unreadCount === "number" ? data.unreadCount : 0
      );
    } catch (err) {
      if (!silent) {
        setError(
          err instanceof Error ? err.message : "Lỗi kết nối thông báo."
        );
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchNotifications(false);

    const timer = window.setInterval(() => {
      fetchNotifications(true);
    }, POLL_INTERVAL_MS);

    const handleFocus = () => {
      fetchNotifications(true);
    };

    window.addEventListener("focus", handleFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", handleFocus);
    };
  }, [fetchNotifications]);

  useEffect(() => {
    if (!open) return;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node) &&
        !mobileSheetRef.current?.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    window.addEventListener("keydown", handleKey);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      window.removeEventListener("keydown", handleKey);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open]);

  async function handleNotificationClick(item: NotificationItem) {
    if (!item.isRead) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      fetch(`/api/notifications/${item.id}/read`, {
        method: "PATCH",
      }).catch(() => {});
    }
    setOpen(false);

    const chatTarget = parseChatLink(item.linkUrl);
    if (item.type === "CHAT_MENTION" || chatTarget) {
      if (chatTarget && typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("easup:open-chat", {
            detail: { roomCode: chatTarget.roomCode, msgId: chatTarget.msgId },
          })
        );
        return;
      }
    }

    const targetUrl = item.linkUrl && item.linkUrl.startsWith("/") ? item.linkUrl : "/tasks";
    router.push(targetUrl);
    if (item.taskId && typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("easup:focus-task", { detail: { taskId: item.taskId } })
      );
    }
  }

  async function handleMarkAllRead() {
    if (unreadCount === 0 || markingAll) return;
    setMarkingAll(true);
    try {
      const res = await fetch("/api/notifications/read-all", {
        method: "PATCH",
      });
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        setUnreadCount(0);
      }
    } finally {
      setMarkingAll(false);
    }
  }

  const badgeLabel = unreadCount > 99 ? "99+" : String(unreadCount);

  const panelBody = (
    <div className="flex max-h-[75dvh] flex-col">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-stone-200 px-4 py-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-extrabold text-stone-900">Thông báo</h2>
          {unreadCount > 0 ? (
            <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold text-white">
              {unreadCount} mới
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0 || markingAll}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-accent transition-colors hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Đánh dấu đã đọc tất cả</span>
          </button>

          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Đóng thông báo"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-stone-500 hover:bg-surface-muted hover:text-stone-900 md:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Push Notification Toggle */}
      <PushNotificationToggle isGuest={isGuest} />

      {/* Content */}
      <div className="flex-1 overflow-y-auto overscroll-contain p-2">
        {loading && notifications.length === 0 ? (
          <div className="space-y-2 p-2" aria-busy="true">
            <div className="h-14 animate-pulse rounded-lg bg-stone-100" />
            <div className="h-14 animate-pulse rounded-lg bg-stone-100" />
            <div className="h-14 animate-pulse rounded-lg bg-stone-100" />
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-2 px-4 py-6 text-center">
            <p className="text-xs font-semibold text-accent">{error}</p>
            <button
              type="button"
              onClick={() => fetchNotifications(false)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-stone-300 bg-surface-card px-3 text-xs font-semibold text-stone-800 hover:bg-surface-muted"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Thử lại
            </button>
          </div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
            <Bell className="mb-2 h-7 w-7 text-stone-300" aria-hidden="true" />
            <p className="text-xs font-semibold text-stone-800">
              Chưa có thông báo nào
            </p>
            <p className="mt-0.5 text-[11px] text-stone-500">
              Khi có việc mới, bình luận hoặc @nhắc tên, thông báo sẽ hiện tại
              đây.
            </p>
          </div>
        ) : (
          <ul className="space-y-1">
            {notifications.map((item) => {
              const meta = getTypeMeta(item.type);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => handleNotificationClick(item)}
                    className={`flex min-h-[44px] w-full items-start gap-2.5 rounded-xl border p-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                      item.isRead
                        ? "border-transparent bg-surface-card hover:bg-surface-muted"
                        : "border-accent/20 bg-accent-soft/45 hover:bg-accent-soft/75"
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${meta.badgeClass}`}
                    >
                      {meta.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={`text-xs leading-snug ${
                            item.isRead
                              ? "font-semibold text-stone-800"
                              : "font-extrabold text-stone-950"
                          }`}
                        >
                          {item.title}
                        </p>
                        {!item.isRead ? (
                          <span
                            className="mt-1 h-2 w-2 shrink-0 rounded-full bg-accent"
                            aria-label="Chưa đọc"
                          />
                        ) : null}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-stone-600">
                        {item.body}
                      </p>
                      <div className="mt-1 flex items-center gap-2 text-[10px] text-stone-500">
                        <span className="font-semibold">{meta.label}</span>
                        <span>·</span>
                        <span>{formatVietnamDateTime(item.createdAt)}</span>
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) fetchNotifications(true);
        }}
        aria-label={
          unreadCount > 0
            ? `Thông báo (${unreadCount} chưa đọc)`
            : "Thông báo"
        }
        aria-expanded={open}
        aria-haspopup="dialog"
        className="relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-stone-200 bg-surface-card text-stone-700 transition-colors hover:bg-surface-muted hover:text-accent active:bg-stone-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent md:min-h-[38px] md:min-w-[38px]"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unreadCount > 0 ? (
          <span className="absolute -right-1 -top-1 inline-flex min-h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-extrabold leading-none text-white shadow-sm ring-2 ring-white">
            {badgeLabel}
          </span>
        ) : null}
      </button>

      {/* Desktop Dropdown */}
      {open ? (
        <div
          role="dialog"
          aria-label="Danh sách thông báo"
          className="hidden md:block absolute right-0 top-full z-50 mt-2 w-96 overflow-hidden rounded-2xl border border-stone-200 bg-surface-card shadow-xl"
        >
          {panelBody}
        </div>
      ) : null}

      {/* Mobile Bottom Sheet (portaled to body so header backdrop-blur doesn't trap fixed positioning) */}
      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={mobileSheetRef}
              role="dialog"
              aria-modal="true"
              aria-label="Danh sách thông báo"
              className="fixed inset-0 z-[60] flex items-end bg-stone-950/50 md:hidden"
              onClick={() => setOpen(false)}
            >
              <div
                className="w-full rounded-t-2xl border-t border-stone-200 bg-surface-card pb-[env(safe-area-inset-bottom)] shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex justify-center pt-2" aria-hidden="true">
                  <span className="h-1 w-10 rounded-full bg-stone-300" />
                </div>
                {panelBody}
              </div>
            </div>,
            document.body
          )
        : null}
    </div>
  );
}
