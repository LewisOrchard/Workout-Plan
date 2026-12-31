// Keeps the app's files on the phone so it opens with no signal.
// Pages load from the network when it answers quickly, else from this cache;
// versioned files (?v=...) and the Firebase and font files come from the
// cache first. Bump VERSION with each release, like APP_VERSION in app.js.
const VERSION = "2026-12-31.1";
const CACHE = "workout-log-" + VERSION;
const LOCAL = [
  "./",
  "index.html",
  `style.css?v=${VERSION}`,
  `firebase-config.js?v=${VERSION}`,
  `plan.js?v=${VERSION}`,
  `app.js?v=${VERSION}`,
  `review.js?v=${VERSION}`,
  `exercises.js?v=${VERSION}`,
];
const REMOTE = [
  "https://www.gstatic.com/firebasejs/10.13.2/firebase-app-compat.js",
  "https://www.gstatic.com/firebasejs/10.13.2/firebase-auth-compat.js",
  "https://www.gstatic.com/firebasejs/10.13.2/firebase-firestore-compat.js",
  "https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Work+Sans:wght@400;500;600;700&display=swap",
];
// Only these hosts are cached; Firebase's own data and sign-in traffic is
// left alone (Firestore keeps its own copy of your data on the phone).
const CACHED_HOSTS = ["www.gstatic.com", "fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await Promise.allSettled([
        ...LOCAL.map((url) => cache.add(url)),
        ...REMOTE.map(async (url) => {
          const res = await fetch(url, { mode: "no-cors" });
          await cache.put(url, res);
        }),
      ]);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((n) => n.startsWith("workout-log-") && n !== CACHE).map((n) => caches.delete(n)));
      await self.clients.claim();
    })()
  );
});

function timeout(ms) {
  return new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms));
}

// The page itself: try the network for up to 4 seconds (weak gym signal),
// then fall back to the saved copy.
async function pageRequest(request) {
  const cache = await caches.open(CACHE);
  try {
    const res = await Promise.race([fetch(request), timeout(4000)]);
    if (res && res.ok) cache.put("index.html", res.clone());
    return res;
  } catch {
    return (await cache.match("index.html")) || (await cache.match("./")) || Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res && (res.ok || res.type === "opaque")) cache.put(request, res.clone());
  return res;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (request.mode === "navigate" && url.origin === self.location.origin) {
    event.respondWith(pageRequest(request));
    return;
  }
  if (url.pathname.endsWith("version.json")) return; // always ask the network
  if (url.origin === self.location.origin || CACHED_HOSTS.includes(url.hostname)) {
    event.respondWith(cacheFirst(request));
  }
});
