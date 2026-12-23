/* Service Worker: macht SOFRA offline nutzbar. Die Version kommt aus der Adresse und wechselt mit jeder Veröffentlichung. */
const VERSION = new URL(self.location.href).searchParams.get("v") ?? "lokal";
const PAGES = `sofra-seiten-${VERSION}`;
// Ohne Version: Noch offene Tabs brauchen die Skripte der vorigen Veröffentlichung.
const ASSETS = "sofra-dateien";

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(precache());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== PAGES && k !== ASSETS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** Lädt alle Seiten samt Skripten und kleinen Fotos. Einzelne Fehler verhindern die Installation nicht. */
async function precache() {
  const { pages, assets } = await (await fetch("/offline.json", { cache: "no-store" })).json();
  const pageCache = await caches.open(PAGES);
  const assetCache = await caches.open(ASSETS);
  const files = new Set(assets);
  await inBatches(pages, async (url) => {
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) return;
    const html = await response.clone().text();
    for (const [path] of html.matchAll(/\/_next\/static\/[^"'\\\s)]+/g)) files.add(path);
    await pageCache.put(url, response);
  });
  await inBatches([...files], async (url) => {
    if (!(await assetCache.match(url))) await assetCache.add(url);
  });
}

async function inBatches(items, work) {
  for (let i = 0; i < items.length; i += 6) await Promise.allSettled(items.slice(i, i + 6).map(work));
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  // Die Verwaltung gehört nie in den Offline-Speicher.
  if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) return;

  if (request.mode === "navigate") {
    // Erst Netz, damit neue Versionen ankommen; sonst die gespeicherte Seite ohne Suchparameter.
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && !url.search) {
            const copy = response.clone();
            event.waitUntil(caches.open(PAGES).then((c) => c.put(url.pathname, copy)));
          }
          return response;
        })
        .catch(async () => (await caches.match(url.pathname)) ?? (await caches.match("/")) ?? Response.error()),
    );
    return;
  }

  // /fotos: hochgeladene Bilder, jedes mit eigenem Namen.
  // Dateinamen unter /_next/static enthalten einen Fingerabdruck und ändern sich nie.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/rezepte/") || url.pathname.startsWith("/fotos/")) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ??
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              event.waitUntil(caches.open(ASSETS).then((c) => c.put(request, copy)));
            }
            return response;
          }).catch(async () => {
            // Offline statt des großen Fotos das kleine zeigen.
            const small = await caches.match(url.pathname.replace("-1200.webp", "-480.webp"));
            return small ?? Response.error();
          }),
      ),
    );
  }
});
