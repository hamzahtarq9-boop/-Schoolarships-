// Service worker: makes the site installable and usable on weak connections.
// - Pages: network first, fall back to the last saved copy, then to /offline.html.
// - Static files (css/js/images/fonts): served from cache, refreshed in the background.
// - API: public GET lists are network first with a cached fallback; everything else is never cached.
const VERSION = "v2";
const STATIC = "static-" + VERSION;
const PAGES = "pages-" + VERSION;
const DATA = "data-" + VERSION;
const PRECACHE = ["/offline.html", "/icon-192.png", "/logo-mark.png", "/manifest.webmanifest"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(STATIC).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => ![STATIC, PAGES, DATA].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const put = (name, req, res) => { if (res && res.ok) caches.open(name).then((c) => c.put(req, res)).catch(() => {}); return res; };

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Google fonts: cache first
  if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => put(STATIC, req, res.clone()) && res)));
    return;
  }
  if (url.origin !== location.origin) return;

  // API: only public lists get an offline copy; never cache anything with a login or admin data
  if (url.pathname.startsWith("/api/")) {
    const publicList = /^\/api\/(scholarships|announcements)(\/[\w-]+)?\/?$/.test(url.pathname) && !req.headers.get("authorization");
    if (!publicList) return;
    e.respondWith(fetch(req).then((res) => put(DATA, req, res.clone()) && res).catch(() => caches.match(req)));
    return;
  }

  // Page navigations
  if (req.mode === "navigate") {
    if (url.pathname.startsWith("/admin")) return;
    e.respondWith(
      fetch(req)
        .then((res) => put(PAGES, req, res.clone()) && res)
        .catch(() => caches.match(req).then((hit) => hit || caches.match("/", { ignoreSearch: true }).then((home) => home || caches.match("/offline.html"))))
    );
    return;
  }

  // Static assets: stale-while-revalidate
  if (/\.(css|js|png|jpg|jpeg|webp|svg|ico|woff2?)$/.test(url.pathname)) {
    e.respondWith(caches.match(req).then((hit) => {
      const net = fetch(req).then((res) => put(STATIC, req, res.clone()) && res).catch(() => hit);
      return hit || net;
    }));
  }
});

// ---------- Push notifications ----------
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  const title = d.title || "منح فلسطين | Palestine Scholarships";
  e.waitUntil(self.registration.showNotification(title, {
    body: d.body || "في منحة جديدة على الموقع 🎓",
    icon: "/icon-192.png",
    badge: "/badge-96.png",
    dir: "rtl",
    lang: "ar",
    tag: d.tag || undefined,
    renotify: Boolean(d.tag),
    vibrate: [120, 60, 120],
    data: { url: d.url || "/" },
    actions: [{ action: "open", title: "عرض المنحة" }],
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "/", self.location.origin).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const w of wins) {
      if (new URL(w.url).origin === self.location.origin && "navigate" in w) { await w.focus(); return w.navigate(url); }
    }
    return self.clients.openWindow(url);
  })());
});
