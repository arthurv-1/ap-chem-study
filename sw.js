// Keeps the site working offline. Online, it always fetches the newest files first.
const CACHE = "apchem-18";
const FILES = ["./", "index.html", "css/style.css", "js/engine.js", "js/app.js", "js/ribbon.js", "js/search.js", "data/units.js", "data/figs.js", "data/unit1.js", "data/unit2.js", "data/unit3.js", "data/unit4.js", "data/unit5.js", "data/unit6.js", "data/unit7.js", "data/unit8.js", "data/unit9.js", "icon.svg", "icon-180.png", "icon-512.png", "manifest.webmanifest"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith("apchem-") && x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || !(e.request.url.startsWith(self.registration.scope) || /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(e.request.url))) return;
  e.respondWith(fetch(e.request, e.request.url.startsWith(self.registration.scope) ? { cache: "no-cache" } : {}) // always ask for the newest copy
    .then((r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || (e.request.mode === "navigate" ? caches.match("index.html") : Response.error()))));
});
