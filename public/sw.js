// Two things. It shows a page of our own when there is no internet, answers nothing else and stores
// no pages or prices, so what people read is always what the site sent. And it shows an alert as a
// notification on a device whose owner asked for that (lib/push/).
const CACHE = "stockaar-offline-1", PAGE = "/offline.html";
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.add(new Request(PAGE, { cache: "reload" }))));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith("stockaar-offline-") && name !== CACHE) await caches.delete(name);
    // The page is asked for while this wakes up, so it costs no time.
    await self.registration.navigationPreload?.enable();
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate") return;
  e.respondWith((async () => {
    try { return (await e.preloadResponse) || (await fetch(e.request)); } catch { /* One request can be lost on a weak signal, so ask once more. */ }
    try { return await fetch(e.request); }
    catch { return (await caches.match(PAGE)) || Response.error(); }
  })());
});
self.addEventListener("push", (e) => {
  let note = {};
  try { note = e.data.json(); } catch { /* Without words there is still an alert to look at, and a browser insists that something is shown. */ }
  e.waitUntil(self.registration.showNotification(note.title || "One of your alerts went off", {
    body: note.body || "Tap to see which.", icon: "/icon-192.png", badge: "/badge-96.png",
    // A newer one about the same alert takes the place of the older, and still makes itself heard.
    ...(note.tag ? { tag: note.tag, renotify: true } : {}), data: { to: note.to },
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    let to = new URL("/alerts", self.location.origin);
    const asked = e.notification.data?.to;
    if (typeof asked === "string" && URL.canParse(asked, to) && new URL(asked, to).origin === to.origin) to = new URL(asked, to);
    const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const there = open.find((w) => new URL(w.url).pathname === to.pathname);
    return there ? there.focus() : self.clients.openWindow(to.href);
  })());
});
