// Notifications only: nothing is cached, so the app is always current.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let d = {}; try { d = e.data.json(); } catch { /* empty push */ }
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.title || "Athar", { body: d.body || "", icon: "/icon-192.png", badge: "/badge.png", dir: "auto", tag: d.tag || undefined, renotify: !!d.tag, data: { url: d.url || "/" } }),
    navigator.setAppBadge ? navigator.setAppBadge().catch(() => {}) : null,
  ]));
});
// One tap: the app if it is already open, at the right place; else it opens there.
self.addEventListener("notificationclick", (e) => {
  e.notification.close(); const url = new URL((e.notification.data || {}).url || "/", self.location.origin);
  e.waitUntil((async () => {
    const app = url.origin === self.location.origin && (await self.clients.matchAll({ type: "window", includeUncontrolled: true }))[0];
    if (app) { app.postMessage({ url: url.href }); try { await app.focus(); return; } catch { /* open it instead */ } }
    await self.clients.openWindow(url.href);
  })());
});
