/* SmartADM 5 Office – Service Worker
 * Bei jeder Änderung an dieser Datei VERSION erhöhen.
 */
const VERSION = "office-v6-20261217-workspace-84";
const SCOPE = "/smartadm/office/";
const ICON = `${SCOPE}login/icon-192.png`;
const SHELL = [SCOPE, ...["transition6.css?v=6","workspace6.css?v=62","labs6.css?v=70","kaertchen/kaertchen.css","login/icon-512.png","identity6.js?v=82","presentation.css?v=70","team6.css?v=84","login/icons.svg","login/icon-128.png","presentation.js?v=74"].map(path=>SCOPE+path), `${SCOPE}manifest.webmanifest`, `${SCOPE}week-planner.js`,`${SCOPE}absence-calendar.js?v=4`,`${SCOPE}regular-week.js?v=10`,`${SCOPE}guided-intro.js?v=70`, ICON];

/* ---------- Installation & Aktualisierung ---------- */

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(VERSION)
      .then(cache => cache.addAll(SHELL))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith("office-") && key !== VERSION) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

/* ---------- Laden: immer zuerst Netzwerk, Cache nur offline ----------
 * So kommt jede neue index.html sofort an. API und Clerk laufen
 * über andere Domains und werden hier nicht angefasst.
 */
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET") return;
  if (url.origin !== self.location.origin || !url.pathname.startsWith(SCOPE)) return;

  const isPage = request.mode === "navigate";
  if (isPage && ![SCOPE,SCOPE+"index.html"].includes(url.pathname))return;
  const cacheKey = isPage ? SCOPE : request;
  if (!isPage && !SHELL.includes(url.pathname+url.search)) return;

  event.respondWith((async () => {
    try {
      // Auch den HTTP-Cache prüfen lassen, damit veröffentlichte Änderungen sofort ankommen.
      const response = await fetch(request, { cache: "no-cache" });
      if (response.ok) {
        const copy = response.clone();
        event.waitUntil(caches.open(VERSION).then(cache => cache.put(cacheKey, copy)));
      }
      return response;
    } catch {
      return (await caches.match(cacheKey)) || Response.error();
    }
  })());
});

/* ---------- Push: Benachrichtigung anzeigen ---------- */

self.addEventListener("push", event => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }

  event.waitUntil(Promise.all([
    self.registration.showNotification(data.title || "SmartADM Office", {
      body: data.body || "",
      icon: ICON,
      badge: ICON,
      tag: data.tag,
      data: { url: data.url || SCOPE }
    }),
    // Geöffnete App-Fenster laden die Aufgaben neu
    self.clients.matchAll({ type: "window", includeUncontrolled: true })
      .then(windows => windows.forEach(client => client.postMessage({ type: "tasks-changed" })))
  ]));
});

/* ---------- Tippen auf die Benachrichtigung ---------- */

self.addEventListener("notificationclick", event => {
  event.notification.close();

  const target = new URL(event.notification.data?.url || SCOPE, self.location.origin);
  const page = target.searchParams.get("page");

  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const open = windows.find(client => new URL(client.url).pathname.startsWith(SCOPE));

    if (open) {
      await open.focus();
      if (page) open.postMessage({ type: "open-page", page });
      return;
    }
    await self.clients.openWindow(target.href);
  })());
});
