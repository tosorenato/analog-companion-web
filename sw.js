// Offline: every file of the app is cached on install; the app then opens
// without internet. Bump VERSION when files change so phones get the update.
const VERSION = "ac-web-1.1.0";
const FILES = [
  "./", "index.html", "manifest.webmanifest", "css/app.css",
  "vendor/preact-htm.js",
  "js/app.js", "js/core.js", "js/db.js", "js/store.js", "js/i18n.js", "js/i18n-pt-base.js", "js/ui.js",
  "js/gearSeed.js", "js/fieldSession.js", "js/records.js", "js/pdf.js", "js/zip.js", "js/export.js",
  "js/views/field.js", "js/views/logSheet.js", "js/views/timer.js", "js/views/datasheets.js", "js/views/gear.js", "js/views/settings.js",
  "data/films.json", "data/filters.json", "data/catalog.json",
  "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Cache first (instant, offline); the network refreshes the cache in the background.
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async (cache) => {
    const hit = await cache.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then((r) => { if (r.ok) cache.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
