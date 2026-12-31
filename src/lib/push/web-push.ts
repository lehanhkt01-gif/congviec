import * as webpush from "web-push";
import { prisma } from "@/lib/auth";

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  icon?: string;
  badge?: string;
  data?: Record<string, unknown>;
}

export interface PushConfig {
  enabled: boolean;
  configured: boolean;
  publicKey: string | null;
}

export interface SendPushResult {
  sent: number;
  failed: number;
  removed: number;
  skipped?: string;
}

let lastConfiguredVapidSignature: string | null = null;

export function getVapidPublicKey(): string | null {
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  return key && key.length > 0 ? key : null;
}

function getVapidPrivateKey(): string | null {
  const key = process.env.VAPID_PRIVATE_KEY?.trim();
  return key && key.length > 0 ? key : null;
}

function getVapidSubject(): string {
  const subject = process.env.VAPID_SUBJECT?.trim();
  return subject && subject.length > 0
    ? subject
    : "mailto:lehanhkt01@gmail.com";
}

export function isWebPushConfigured(): boolean {
  return Boolean(getVapidPublicKey() && getVapidPrivateKey());
}

export function getPushConfig(): PushConfig {
  const publicKey = getVapidPublicKey();
  const privateKey = getVapidPrivateKey();
  const configured = Boolean(publicKey && privateKey);

  return {
    enabled: configured,
    configured,
    publicKey: configured ? publicKey : null,
  };
}

function ensureVapidConfigured(): boolean {
  const publicKey = getVapidPublicKey();
  const privateKey = getVapidPrivateKey();
  if (!publicKey || !privateKey) {
    return false;
  }

  const subject = getVapidSubject();
  const signature = `${subject}|${publicKey}|${privateKey}`;
  if (lastConfiguredVapidSignature !== signature) {
    webpush.setVapidDetails(subject, publicKey, privateKey);
    lastConfiguredVapidSignature = signature;
  }

  return true;
}

function getHttpStatusCode(error: unknown): number | undefined {
  if (typeof error === "object" && error !== null && "statusCode" in error) {
    const code = (error as { statusCode?: unknown }).statusCode;
    return typeof code === "number" ? code : undefined;
  }
  return undefined;
}

export async function sendPushToUsers(
  userIds: string[],
  payload: PushPayload
): Promise<SendPushResult> {
  const uniqueUserIds = Array.from(
    new Set(
      userIds
        .filter((id): id is string => typeof id === "string")
        .map((id) => id.trim())
        .filter((id) => id.length > 0)
    )
  );

  if (uniqueUserIds.length === 0) {
    return { sent: 0, failed: 0, removed: 0, skipped: "NO_RECIPIENTS" };
  }

  if (!isWebPushConfigured()) {
    return { sent: 0, failed: 0, removed: 0, skipped: "VAPID_NOT_CONFIGURED" };
  }

  try {
    if (!ensureVapidConfigured()) {
      return { sent: 0, failed: 0, removed: 0, skipped: "VAPID_NOT_CONFIGURED" };
    }
  } catch (error) {
    console.error("[WebPush] Failed to configure VAPID details:", error);
    return { sent: 0, failed: 0, removed: 0, skipped: "VAPID_INVALID" };
  }

  let subscriptions: Array<{
    id: string;
    endpoint: string;
    p256dh: string;
    auth: string;
  }> = [];

  try {
    subscriptions = await prisma.pushSubscription.findMany({
      where: {
        userId: { in: uniqueUserIds },
        isActive: true,
      },
      select: {
        id: true,
        endpoint: true,
        p256dh: true,
        auth: true,
      },
    });
  } catch (error) {
    console.error("[WebPush] Failed to query push subscriptions:", error);
    return { sent: 0, failed: 0, removed: 0, skipped: "DB_ERROR" };
  }

  if (subscriptions.length === 0) {
    return { sent: 0, failed: 0, removed: 0, skipped: "NO_SUBSCRIPTIONS" };
  }

  const targetUrl = payload.url ?? "/dashboard";
  const notificationBody = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: targetUrl,
    tag: payload.tag,
    icon: payload.icon ?? "/mttq-logo.png",
    badge: payload.badge ?? "/mttq-logo.png",
    data: {
      ...(payload.data ?? {}),
      url: targetUrl,
    },
  });

  const results = await Promise.allSettled(
    subscriptions.map((sub) =>
      webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.p256dh,
            auth: sub.auth,
          },
        },
        notificationBody
      )
    )
  );

  let sent = 0;
  let failed = 0;
  let removed = 0;

  for (let i = 0; i < results.length; i++) {
    const result = results[i];
    if (result.status === "fulfilled") {
      sent += 1;
      continue;
    }

    failed += 1;
    const statusCode = getHttpStatusCode(result.reason);
    if (statusCode === 404 || statusCode === 410) {
      const sub = subscriptions[i];
      try {
        const deleted = await prisma.pushSubscription.deleteMany({
          where: { endpoint: sub.endpoint },
        });
        removed += deleted.count > 0 ? deleted.count : 1;
      } catch (deleteError) {
        console.error(
          "[WebPush] Failed to remove expired subscription:",
          deleteError
        );
      }
    }
  }

  return { sent, failed, removed };
}

export function dispatchPushInBackground(
  userIds: string[],
  payload: PushPayload
): void {
  if (!userIds || userIds.length === 0) {
    return;
  }

  void sendPushToUsers(userIds, payload).catch((error) => {
    console.error("[WebPush] Background dispatch error:", error);
  });
}
