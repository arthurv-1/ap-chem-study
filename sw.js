// Keeps the site working offline. Online, it always fetches the newest files first.
const CACHE = "apchem-3";
const FILES = ["./", "index.html", "css/style.css", "js/engine.js", "js/app.js", "data/units.js", "data/figs.js", "data/unit2.js", "icon.svg", "manifest.webmanifest"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith("apchem-") && x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || !(e.request.url.startsWith(self.registration.scope) || /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(e.request.url))) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || (e.request.mode === "navigate" ? caches.match("index.html") : Response.error()))));
});
