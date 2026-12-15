// Offline-first service worker: the whole app is cached on install, so it runs with no network.
// Bump VERSION whenever any app file changes, so phones pick up the new version.
const VERSION = "gq-v4.1.0";
const FILES = [
  "./", "index.html", "css/app.css", "manifest.webmanifest",
  "js/main.js", "js/backup.js", "js/state.js", "js/quests.js", "js/dates.js", "js/store.js", "js/art.js", "js/sound.js",
  "fonts/pixelify.woff2", "fonts/atkinson-400.woff2", "fonts/atkinson-700.woff2",
  "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/apple-touch-icon.png",
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => (e.request.mode === "navigate" ? caches.match("index.html") : Response.error())))
  );
});
