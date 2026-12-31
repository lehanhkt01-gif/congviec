"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  BellOff,
  BellRing,
  CheckCircle2,
  Loader2,
  Send,
  Smartphone,
} from "lucide-react";

export interface PushNotificationToggleProps {
  isGuest?: boolean;
}

interface PushConfigResponse {
  enabled?: boolean;
  configured?: boolean;
  publicKey?: string | null;
}

type FeedbackState = {
  tone: "success" | "error";
  text: string;
} | null;

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function PushNotificationToggle({
  isGuest = false,
}: PushNotificationToggleProps) {
  const [initializing, setInitializing] = useState(true);
  const [supported, setSupported] = useState(true);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>("default");

  const [serverConfigured, setServerConfigured] = useState(false);
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);

  const [subscribed, setSubscribed] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const syncState = useCallback(async () => {
    setInitializing(true);
    setConfigError(null);

    const hasSupport =
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window;

    setSupported(hasSupport);

    if (typeof window !== "undefined") {
      const ua = window.navigator.userAgent || "";
      const iosDetected =
        /iPhone|iPad|iPod/i.test(ua) ||
        (window.navigator.platform === "MacIntel" &&
          window.navigator.maxTouchPoints > 1);
      const nav = window.navigator as Navigator & { standalone?: boolean };
      const standaloneDetected =
        window.matchMedia?.("(display-mode: standalone)").matches === true ||
        nav.standalone === true;

      setIsIos(iosDetected);
      setIsStandalone(standaloneDetected);
    }

    if (hasSupport) {
      setPermission(Notification.permission);
    }

    try {
      const configRes = await fetch("/api/push/config", { cache: "no-store" });
      if (!configRes.ok) {
        throw new Error("Không thể kiểm tra cấu hình thông báo đẩy.");
      }
      const configData = (await configRes.json()) as PushConfigResponse;
      const isReady = Boolean(
        configData?.enabled && configData?.configured && configData?.publicKey
      );
      setServerConfigured(isReady);
      setPublicKey(isReady ? configData.publicKey ?? null : null);
    } catch (err) {
      setServerConfigured(false);
      setPublicKey(null);
      setConfigError(
        err instanceof Error
          ? err.message
          : "Lỗi kiểm tra cấu hình thông báo đẩy."
      );
    }

    if (hasSupport) {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        const existingSub = await reg?.pushManager?.getSubscription();
        setSubscribed(Boolean(existingSub));
      } catch {
        setSubscribed(false);
      }
    } else {
      setSubscribed(false);
    }

    setInitializing(false);
  }, []);

  useEffect(() => {
    if (isGuest) return;
    void syncState();
  }, [isGuest, syncState]);

  if (isGuest) {
    return null;
  }

  const busy = initializing || toggling || testing;
  const needsIosInstall = isIos && !isStandalone;
  const isDenied = supported && permission === "denied";
  const toggleDisabled =
    busy ||
    !supported ||
    !serverConfigured ||
    !publicKey ||
    Boolean(configError) ||
    needsIosInstall ||
    (isDenied && !subscribed);

  async function handleToggle() {
    if (busy) return;
    setFeedback(null);

    if (subscribed) {
      setToggling(true);
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        const existingSub = await reg?.pushManager?.getSubscription();
        if (existingSub) {
          const endpoint = existingSub.endpoint;
          await fetch("/api/push/subscribe", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ endpoint }),
          }).catch(() => {});
          await existingSub.unsubscribe().catch(() => {});
        }
        setSubscribed(false);
        setFeedback({
          tone: "success",
          text: "Đã tắt thông báo đẩy trên thiết bị này.",
        });
      } catch (err) {
        setFeedback({
          tone: "error",
          text:
            err instanceof Error
              ? err.message
              : "Không thể tắt thông báo đẩy.",
        });
      } finally {
        setToggling(false);
      }
      return;
    }

    if (!supported || !serverConfigured || !publicKey || needsIosInstall) {
      return;
    }

    setToggling(true);
    try {
      let currentPermission = Notification.permission;
      if (currentPermission === "default") {
        currentPermission = await Notification.requestPermission();
      }
      setPermission(currentPermission);

      if (currentPermission === "denied") {
        setFeedback({
          tone: "error",
          text: "Quyền thông báo đang bị chặn. Vui lòng bật lại trong cài đặt trình duyệt.",
        });
        return;
      }

      if (currentPermission !== "granted") {
        setFeedback({
          tone: "error",
          text: "Bạn chưa cấp quyền nhận thông báo.",
        });
        return;
      }

      const registration = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;

      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
      }

      const json = subscription.toJSON();
      const p256dh = json.keys?.p256dh;
      const auth = json.keys?.auth;
      if (!json.endpoint || !p256dh || !auth) {
        throw new Error(
          "Không lấy được khóa đăng ký thông báo đẩy từ trình duyệt."
        );
      }

      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: json.endpoint,
          keys: { p256dh, auth },
          userAgent: window.navigator.userAgent,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!res.ok || !data?.ok) {
        throw new Error(
          data?.error || "Không thể đăng ký thông báo đẩy trên máy chủ."
        );
      }

      setSubscribed(true);
      setFeedback({
        tone: "success",
        text: "Đã bật thông báo đẩy trên thiết bị này.",
      });
    } catch (err) {
      setFeedback({
        tone: "error",
        text:
          err instanceof Error
            ? err.message
            : "Không thể bật thông báo đẩy. Vui lòng thử lại.",
      });
    } finally {
      setToggling(false);
    }
  }

  async function handleTestPush() {
    if (!subscribed || busy) return;
    setTesting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/push/test", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        sent?: number;
        failed?: number;
        error?: string;
        message?: string;
      };
      if (!res.ok || !data?.ok) {
        throw new Error(
          data?.error || data?.message || "Gửi thử thông báo thất bại."
        );
      }
      setFeedback({
        tone: "success",
        text:
          data.message ||
          `Đã gửi thông báo thử nghiệm${
            typeof data.sent === "number" ? ` (${data.sent} thiết bị)` : ""
          }.`,
      });
    } catch (err) {
      setFeedback({
        tone: "error",
        text:
          err instanceof Error
            ? err.message
            : "Không thể gửi thử thông báo.",
      });
    } finally {
      setTesting(false);
    }
  }

  let statusText = "Đang kiểm tra...";
  if (!initializing) {
    if (!supported) {
      statusText = "Trình duyệt không hỗ trợ Web Push.";
    } else if (configError) {
      statusText = configError;
    } else if (!serverConfigured) {
      statusText = "Máy chủ chưa cấu hình khóa VAPID.";
    } else if (needsIosInstall) {
      statusText = "Cần cài ứng dụng lên màn hình chính trên iOS.";
    } else if (isDenied && !subscribed) {
      statusText = "Quyền thông báo đang bị chặn trên trình duyệt.";
    } else if (subscribed) {
      statusText = "Đang nhận thông báo đẩy trên thiết bị này.";
    } else {
      statusText = "Chưa bật thông báo đẩy trên thiết bị này.";
    }
  }

  return (
    <div className="border-b border-stone-200 bg-surface-warm/70 px-3 py-2.5">
      <div className="rounded-xl border border-stone-200 bg-surface-card p-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2.5">
            <div
              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                subscribed
                  ? "border-accent/20 bg-accent-soft text-accent"
                  : "border-stone-200 bg-stone-50 text-stone-500"
              }`}
            >
              {initializing || toggling ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : subscribed ? (
                <BellRing className="h-4 w-4" aria-hidden="true" />
              ) : (
                <BellOff className="h-4 w-4" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-stone-900">
                Bật thông báo đẩy điện thoại
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-stone-600">
                {statusText}
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={subscribed}
            aria-label="Bật thông báo đẩy điện thoại"
            disabled={toggleDisabled}
            onClick={handleToggle}
            className={`relative mt-0.5 inline-flex h-7 w-12 shrink-0 items-center rounded-full border p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 ${
              subscribed
                ? "border-accent bg-accent"
                : "border-stone-300 bg-stone-200 hover:bg-stone-300 active:bg-stone-300"
            }`}
          >
            <span
              aria-hidden="true"
              className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                subscribed ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        {/* Actions */}
        {subscribed ? (
          <div className="mt-2.5 flex items-center justify-end border-t border-stone-100 pt-2">
            <button
              type="button"
              onClick={handleTestPush}
              disabled={busy}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-accent/25 bg-accent-soft px-3 text-xs font-bold text-accent transition-colors hover:bg-accent hover:text-white active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50"
            >
              {testing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{testing ? "Đang gửi..." : "Gửi thử thông báo"}</span>
            </button>
          </div>
        ) : null}

        {/* iOS Safari Install Guide */}
        {needsIosInstall ? (
          <div className="mt-2.5 rounded-lg border border-stone-200 bg-surface-warm p-2.5 text-[11px] leading-relaxed text-stone-700">
            <div className="mb-1 flex items-center gap-1.5 font-bold text-stone-900">
              <Smartphone className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>Hướng dẫn bật trên iPhone/iPad (Safari)</span>
            </div>
            <ol className="list-decimal space-y-0.5 pl-4">
              <li>
                Chạm biểu tượng <strong>Chia sẻ</strong> (Share) trên thanh
                Safari.
              </li>
              <li>
                Chọn <strong>Thêm vào MH chính</strong> (Add to Home Screen).
              </li>
              <li>
                Mở ứng dụng từ biểu tượng ngoài màn hình chính rồi bật công tắc
                này.
              </li>
            </ol>
          </div>
        ) : null}

        {/* Permission denied hint */}
        {isDenied && !needsIosInstall ? (
          <div className="mt-2 flex items-start gap-1.5 rounded-lg border border-accent/20 bg-accent-soft/60 px-2.5 py-2 text-[11px] leading-snug text-accent">
            <AlertCircle
              className="mt-0.5 h-3.5 w-3.5 shrink-0"
              aria-hidden="true"
            />
            <span>
              Vui lòng mở cài đặt trang web / trình duyệt, chuyển mục Thông báo
              sang <strong>Cho phép</strong>, sau đó tải lại trang.
            </span>
          </div>
        ) : null}

        {/* Feedback */}
        {feedback ? (
          <div
            role="status"
            aria-live="polite"
            className={`mt-2 flex items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold leading-snug ${
              feedback.tone === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-accent/20 bg-accent-soft text-accent"
            }`}
          >
            {feedback.tone === "success" ? (
              <CheckCircle2
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
            ) : (
              <AlertCircle
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
            )}
            <span>{feedback.text}</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
