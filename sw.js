const prefix = "law-studying:",
  version = prefix + "20261220-04";
const assets = [
  "index.html",
  "style.css",
  "theme.css",
  "grain.svg",
  "icon-ink.svg",
  "icons.js",
  "bank.js",
  "laws.js",
  "store.js",
  "core.js",
  "ch04.js",
  "course1.js",
  "course2.js",
  "course.js",
  "study.js",
  "study.css",
  "app.js",
  "court.svg",
  "manifest.webmanifest",
  "icon.svg",
  "i180.png",
  "i192.png",
  "i512.png",
].map((s) => new URL(s, self.registration.scope).href);
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(version)
      .then((c) =>
        c.addAll(assets.map((a) => new Request(a, { cache: "reload" }))),
      ),
  ),
);
self.addEventListener("message", (e) => {
  if (e.data === "activate") self.skipWaiting();
});
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (let k of await caches.keys())
        if (k.startsWith(prefix) && k !== version) await caches.delete(k);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  let key = e.request.url.split("?")[0];
  if (key === self.registration.scope) key = assets[0];
  if (assets.includes(key))
    e.respondWith(
      caches
        .open(version)
        .then(async (c) => (await c.match(key)) || fetch(e.request)),
    );
});
