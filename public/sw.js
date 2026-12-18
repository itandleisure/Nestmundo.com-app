// Nestmundo: zorgt dat de app ook zonder internet opent.
// Alleen de app zelf (pagina, scripts, stijl, logo's) wordt op het toestel bewaard. Gegevens uit de database,
// foto's en kaarttegels niet: die gaan altijd rechtstreeks via internet.
// De pagina komt altijd eerst van internet, zodat een nieuwe versie direct binnenkomt. Alleen als dat niet lukt,
// gebruiken we de bewaarde versie.
const CACHE = "nestmundo-app-v1";
const VAST = ["/", "/manifest.webmanifest", "/favicon.svg", "/logo.svg", "/logo-donker.svg", "/icon-192.png", "/geluid/feest.mp3", "/geluid/sticker.mp3"];
const WACHT_MS = 5000;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(VAST)).then(() => bewaarScripts()).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE && !k.startsWith("nestmundo-voorlezen") && !k.startsWith("nestmundo-stemmen") && !k.startsWith("nestmundo-verhalen")).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Scripts en stijl die de pagina noemt meteen bewaren, en oude versies opruimen.
async function bewaarScripts(html) {
  const c = await caches.open(CACHE);
  if (!html) {
    const r = await c.match("/");
    if (!r) return;
    html = await r.text();
  }
  const nodig = new Set([...html.matchAll(/["'](\/assets\/[^"']+)["']/g)].map((m) => m[1]));
  await Promise.all([...nodig].map(async (pad) => {
    if (await c.match(pad)) return;
    const r = await fetch(pad);
    if (r.ok) await c.put(pad, r);
  }));
  for (const req of await c.keys()) {
    const pad = new URL(req.url).pathname;
    if (pad.startsWith("/assets/") && !nodig.has(pad)) {
      // Andere stukken (bijv. van een oudere versie) mogen weg zodra de nieuwe pagina ze niet meer noemt.
      await c.delete(req);
    }
  }
}

function metTijdslimiet(p, ms) {
  return Promise.race([p, new Promise((_, nee) => setTimeout(() => nee(new Error("te traag")), ms))]);
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;           // Supabase, kaarttegels, enz.: niet aankomen
  if (url.pathname === "/version.json" || url.pathname === "/sw.js") return;

  if (req.mode === "navigate") {
    e.respondWith((async () => {
      try {
        const r = await metTijdslimiet(fetch(req), WACHT_MS);
        if (r.ok) {
          const kopie = r.clone();
          e.waitUntil((async () => {
            const html = await kopie.text();
            const c = await caches.open(CACHE);
            await c.put("/", new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } }));
            await bewaarScripts(html);
          })().catch(() => {}));
        }
        return r;
      } catch {
        const c = await caches.open(CACHE);
        return (await c.match("/")) || Response.error();
      }
    })());
    return;
  }

  if (url.pathname.startsWith("/assets/")) {
    // Bestandsnamen met een code erin veranderen nooit: eerst van het toestel.
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const hit = await c.match(url.pathname);
      if (hit) return hit;
      const r = await fetch(req);
      if (r.ok) c.put(url.pathname, r.clone()).catch(() => {});
      return r;
    })());
    return;
  }

  if (VAST.includes(url.pathname)) {
    e.respondWith((async () => {
      try {
        const r = await fetch(req);
        if (r.ok) { const c = await caches.open(CACHE); c.put(url.pathname, r.clone()).catch(() => {}); }
        return r;
      } catch {
        return (await caches.match(url.pathname)) || Response.error();
      }
    })());
  }
});

// Pushberichten voor ouders (bijv. een nieuwe tekening of een klusje dat klaar is). De tekst komt van de server,
// al in de taal van de ouder. Het getal op het app-icoon telt mee tot de ouder de app weer opent.
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  e.waitUntil((async () => {
    await self.registration.showNotification(d.title || "Nestmundo", {
      body: d.body || "",
      tag: d.tag,
      renotify: !!d.tag,
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      data: { url: d.url || "/" },
    });
    if (self.navigator && "setAppBadge" in self.navigator) {
      const open = await self.registration.getNotifications();
      await self.navigator.setAppBadge(open.length || 1).catch(() => {});
    }
  })());
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "/", self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((lijst) => {
    for (const c of lijst) if ("focus" in c && "navigate" in c) { return c.navigate(url).then((w) => (w || c).focus()); }
    return self.clients.openWindow(url);
  }));
});
