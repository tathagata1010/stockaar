// Shows a page of our own when there is no internet. It answers nothing else and stores no pages
// or prices, so what people read is always what the site sent.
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
