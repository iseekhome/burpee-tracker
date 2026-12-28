// Offline cache for the app shell. Stale-while-revalidate: the app opens
// instantly from cache and picks up a new version on the next start.
// Requests to other origins (the Turso database) are never touched.
const CACHE = "burpee-v8";
const ASSETS = ["./", "./index.html", "./app.js",
  "./native.js", "./points.js", "./weight.js", "./runs.js", "./runs-ui.js", "./weight-ui.js", "./glory.js", "./glory.css", "./vendor/qrcode.js", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: true });
      const network = fetch(req).then((res) => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => cached);
      return cached || network;
    })
  );
});
