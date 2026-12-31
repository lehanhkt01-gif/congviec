/* Service Worker for KPI Mặt trận xã Ea Súp Web Push Notifications */

const DEFAULT_TITLE = "KPI Mặt trận xã Ea Súp";
const DEFAULT_ICON = "/mttq-logo.png";
const DEFAULT_BADGE = "/mttq-logo.png";
const DEFAULT_URL = "/dashboard";

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

function normalizeSameOriginUrl(rawUrl) {
  const origin = self.location.origin;
  if (typeof rawUrl !== "string" || !rawUrl.trim()) {
    return `${origin}${DEFAULT_URL}`;
  }
  try {
    const resolved = new URL(rawUrl.trim(), origin);
    if (resolved.origin !== origin) {
      return `${origin}${DEFAULT_URL}`;
    }
    return resolved.href;
  } catch {
    return `${origin}${DEFAULT_URL}`;
  }
}

self.addEventListener("push", (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json() || {};
    } catch {
      try {
        payload = { body: event.data.text() };
      } catch {
        payload = {};
      }
    }
  }

  const title =
    typeof payload.title === "string" && payload.title.trim()
      ? payload.title.trim()
      : DEFAULT_TITLE;
  const body =
    typeof payload.body === "string" ? payload.body : "";
  const icon =
    typeof payload.icon === "string" && payload.icon.trim()
      ? payload.icon.trim()
      : DEFAULT_ICON;
  const badge =
    typeof payload.badge === "string" && payload.badge.trim()
      ? payload.badge.trim()
      : DEFAULT_BADGE;
  const tag =
    typeof payload.tag === "string" && payload.tag.trim()
      ? payload.tag.trim()
      : undefined;
  const rawUrl =
    payload.url || (payload.data && typeof payload.data === "object" ? payload.data.url : undefined) || DEFAULT_URL;

  const notificationOptions = {
    body,
    icon,
    badge,
    vibrate: [150, 80, 150],
    tag,
    renotify: Boolean(tag),
    data: {
      url: typeof rawUrl === "string" && rawUrl.trim() ? rawUrl.trim() : DEFAULT_URL,
    },
  };

  event.waitUntil(self.registration.showNotification(title, notificationOptions));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const rawUrl =
    (event.notification.data && typeof event.notification.data === "object"
      ? event.notification.data.url
      : undefined) || DEFAULT_URL;
  const targetUrl = normalizeSameOriginUrl(rawUrl);

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url === targetUrl && "focus" in client) {
            return client.focus();
          }
        }
        for (const client of clientList) {
          if (
            typeof client.url === "string" &&
            client.url.startsWith(self.location.origin) &&
            "focus" in client
          ) {
            return client.focus().then((focused) => {
              if (focused && "navigate" in focused) {
                return focused.navigate(targetUrl).catch(() => focused);
              }
              return focused;
            });
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
