/* Geek OS service worker — push alerts + an offline page. No page caching: pages always load fresh. */
const OFFLINE = "/offline.html";
const V = "geek-offline-v1";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll([OFFLINE, "/icon-192.png"])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// only page navigations: network first, the offline page if there is no internet
self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate") return;
  e.respondWith(fetch(e.request).catch(() => caches.match(OFFLINE)));
});

self.addEventListener("push", (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch {
    d = { title: "Geek OS", body: e.data ? e.data.text() : "" };
  }
  const opts = {
    body: d.body || "",
    icon: "/icon-192.png",
    badge: "/badge-96.png",
    tag: d.tag || "geek",
    renotify: true,
    vibrate: [80, 40, 80],
    data: { url: d.url || "/creator/home" },
  };
  if (d.image) opts.image = new URL(d.image, self.location.origin).href;
  if (Array.isArray(d.actions)) opts.actions = d.actions.slice(0, 2);
  const jobs = [self.registration.showNotification(d.title || "Geek OS", opts)];
  // pending actions on the app icon (Android / desktop)
  if (typeof d.badge === "number" && self.navigator.setAppBadge) jobs.push(d.badge > 0 ? self.navigator.setAppBadge(d.badge) : self.navigator.clearAppBadge());
  e.waitUntil(Promise.all(jobs).catch(() => {}));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  if (e.action === "later") return;
  const url = new URL((e.notification.data && e.notification.data.url) || "/creator/home", self.location.origin).href;
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url.startsWith(self.location.origin) && "focus" in c) {
          c.navigate && c.navigate(url);
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
