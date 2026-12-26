/* Pravyo service worker.
 *
 * Deliberately conservative. A service worker is the one thing here that can
 * keep serving stale code to a user after a deploy, and on a live school
 * platform that is very hard to diagnose and worse to recover from. So the
 * rules are strict:
 *
 *   1. NEVER cache anything under /api/. Those responses are per-user and
 *      auth-scoped; caching them risks showing one family another family's data.
 *   2. NEVER serve HTML from cache on a normal load. Documents are network-first,
 *      falling back to a cached shell only when the device is actually offline.
 *   3. Cache-first is used ONLY for /_next/static/, whose filenames contain a
 *      content hash. A hashed file's contents can never change, so caching it
 *      forever is safe by construction.
 *
 * The net effect: instant repeat loads and a usable offline screen, with no
 * path by which a user can get stuck on an old build.
 *
 * Kill switch: bump CACHE_VERSION to invalidate everything. To remove the
 * worker entirely, serve this file with a body of
 * `self.addEventListener("install", () => self.registration.unregister())`.
 */

const CACHE_VERSION = "pravyo-v5";
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const OFFLINE_URL = "/offline";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll([OFFLINE_URL]))
      // A failed precache must not block installation — the worker is still
      // useful for static assets even if the offline page could not be fetched.
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !key.startsWith(CACHE_VERSION))
            .map((key) => caches.delete(key))
        )
      )
      // Take over open tabs immediately, so a user is never left on the
      // previous worker after an update.
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

// Push payloads contain only display text and an in-app path. Sensitive data
// remains behind the authenticated route that opens when the alert is tapped.
//
// Every notice RINGS and STAYS (owner, 2026-11-22): the system notification is
// never silent, even while Praavyo is open, and requireInteraction keeps it on
// a laptop screen until it is opened or dismissed. On phones it stays in the
// notification tray until the person clears it. The in-app pages play no
// sound of their own when this device gets push, so nothing rings twice.
self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : "You have a new update." };
  }

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then(async (windowClients) => {
        const visibleClients = windowClients.filter(
          (client) => client.visibilityState === "visible"
        );

        await self.registration.showNotification(payload.title || "Praavyo", {
          body: payload.body || "You have a new update.",
          // The school's logo for school activity, else the Praavyo logo.
          icon: payload.icon || "/app-icon-192.png",
          // The status bar draws only this picture's shape: a white mark on
          // nothing. A solid icon would show there as a plain square.
          badge: "/notification-badge.png",
          // Unique per notice, so each one is its own entry in the tray.
          tag: payload.tag || `pravyo-${Date.now()}`,
          silent: false,
          renotify: true,
          requireInteraction: true,
          vibrate: payload.urgent ? [220, 100, 220, 100, 360] : [200, 100, 200],
          timestamp: Date.parse(payload.createdAt || "") || Date.now(),
          data: {
            notificationId: payload.notificationId || "",
            href: payload.href || "/",
          },
        });

        visibleClients.forEach((client) => {
          client.postMessage({
            type: "PRAVYO_PUSH_NOTIFICATION",
            notificationEventType: "notification:new",
            notificationId: payload.notificationId || "",
            createdAt: payload.createdAt || new Date().toISOString(),
          });
        });
      })
  );
});

// The browser can replace a push endpoint on its own (key rotation, storage
// clean-up). Re-subscribe and re-register it, or this device would silently
// stop ringing. Parents register on their own route; everyone else on /api/me.
self.addEventListener("pushsubscriptionchange", (event) => {
  const options = event.oldSubscription?.options;
  event.waitUntil(
    (async () => {
      const subscription =
        event.newSubscription ||
        (options ? await self.registration.pushManager.subscribe(options) : null);
      if (!subscription) return;
      const body = JSON.stringify(subscription.toJSON());
      const headers = { "Content-Type": "application/json" };
      const response = await fetch("/api/me/push-subscription", {
        method: "POST", headers, body, credentials: "same-origin",
      });
      if (response.status === 403) {
        await fetch("/api/parent/push-subscription", {
          method: "POST", headers, body, credentials: "same-origin",
        });
      }
    })().catch(() => undefined)
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const href = event.notification.data?.href || "/";
  const candidateUrl = new URL(href, self.location.origin);
  const targetUrl =
    candidateUrl.origin === self.location.origin
      ? candidateUrl.href
      : new URL("/", self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const existing = clients.find((client) => new URL(client.url).origin === self.location.origin);
      if (existing) {
        return existing.focus().then(() => existing.navigate(targetUrl));
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname === "/favicon.ico" ||
    /\.(?:png|jpg|jpeg|svg|webp|avif|woff2?)$/.test(url.pathname)
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;

  // Only ever touch same-origin GETs. Anything else (POST, PATCH, analytics,
  // a third-party font) goes straight to the network untouched.
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Rule 1: API traffic is never cached, never intercepted.
  if (url.pathname.startsWith("/api/")) return;

  // Rule 3: hashed static assets — cache-first, safe because the name changes
  // whenever the bytes do.
  if (isStaticAsset(url)) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          })
      )
    );
    return;
  }

  // Rule 2: documents — network-first, cache only as an offline lifeline.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() =>
        caches
          .match(OFFLINE_URL)
          .then(
            (hit) =>
              hit ||
              new Response("You are offline.", {
                status: 503,
                headers: { "Content-Type": "text/plain" },
              })
          )
      )
    );
  }
});
