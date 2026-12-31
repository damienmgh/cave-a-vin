// Garde l'application utilisable sans réseau. Réseau d'abord, copie locale en secours :
// une nouvelle version publiée sur GitHub est donc prise en compte à l'ouverture suivante.
const CACHE = "cave-appli-1";
const FICHIERS = ["./", "index.html", "styles.css", "config.js", "donnees.js", "degustation.js", "app.js",
  "manifest.webmanifest", "vendor/supabase.js",
  "vendor/bricolage-grotesque-latin-wght-normal.woff2",
  "vendor/bricolage-grotesque-latin-ext-wght-normal.woff2",
  "icones/logo.webp", "icones/la-cave-de-damien.ico", "icones/logo-192.png", "icones/logo-512.png"];

self.addEventListener("install", e =>
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting())));

self.addEventListener("activate", e =>
  e.waitUntil(caches.keys()
    .then(cles => Promise.all(cles.filter(c => c.startsWith("cave-appli-") && c !== CACHE).map(c => caches.delete(c))))
    .then(() => self.clients.claim())));

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const r = await fetch(e.request, { cache: "no-cache", signal: AbortSignal.timeout(6000) });
      if (r.ok) cache.put(e.request, r.clone());
      return r;
    } catch (err) {
      const copie = await cache.match(e.request, { ignoreSearch: true })
        || (e.request.mode === "navigate" && await cache.match("index.html"));
      if (copie) return copie;
      throw err;
    }
  })());
});
