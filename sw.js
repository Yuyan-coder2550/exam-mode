/* Exam Mode service worker: works offline, and picks up new lessons when online.
   Bump VERSION whenever you change any file, so phones pick up the new app. */
const VERSION = "v3";
const APP = "exam-app-" + VERSION;
const FONTS = "exam-fonts";
const FILES = [
  "./", "index.html", "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png",
  "content/manifest.json", "content/chemistry.json", "content/biology.json",
  "content/physics.json", "content/maths.json", "content/r.json",
  "content/law.json", "content/business.json", "content/pm.json", "content/ic.json", "content/papers.json"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys())
      if (k.startsWith("exam-app-") && k !== APP) await caches.delete(k);
    await self.clients.claim();
  })());
});

// network first, so new lessons and fixes arrive; the saved copy when offline
async function networkFirst(req, key) {
  const c = await caches.open(APP);
  try {
    const res = await fetch(req);
    if (res.ok) c.put(key || req, res.clone());
    return res;
  } catch (err) {
    return (await c.match(key || req, { ignoreSearch: true })) || Response.error();
  }
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.open(FONTS).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === "opaque") c.put(req, res.clone());
      return res;
    }));
    return;
  }
  if (url.origin !== location.origin) return;

  if (req.mode === "navigate") { e.respondWith(networkFirst(req, "index.html")); return; }
  if (url.pathname.includes("/content/")) { e.respondWith(networkFirst(new Request(url.href.split("?")[0]))); return; }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req)));
});
