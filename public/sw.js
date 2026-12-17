/*
 * Service worker of Kumakaan, written by hand (no build plugin).
 * It keeps the app and the interface audios on the phone so the app opens
 * and speaks without a connection (MOB-06). Registered in production only
 * by src/app/service-worker-registration.tsx.
 *
 * Strategies:
 * - pages: network first, the last copy is served when offline;
 * - built assets (/_next/static), icons and audios: cache first;
 * - audios served by the API (/media/...): downloaded whole with a CORS fetch
 *   (a plain <audio> request is opaque or partial, so it can never be cached),
 *   then served from the cache, including for Range requests.
 *
 * Change CACHE_VERSION to drop every older cache on the next visit.
 */

const CACHE_VERSION = "v4";
const APP_CACHE = `app-${CACHE_VERSION}`;
const AUDIO_CACHE = `audio-${CACHE_VERSION}`;

const APP_SHELL = ["/", "/manifest.webmanifest", "/icons/icon-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(APP_CACHE)
      .then((cache) => cache.addAll(APP_SHELL).then(() => precacheHomeAssets(cache)))
      .then(() => self.skipWaiting()),
  );
});

// The logo, scripts and styles of the home page have hashed addresses, so they are read in the page itself.
// The page has just loaded them: they come from the browser cache. A missing file is skipped.
async function precacheHomeAssets(cache) {
  const home = await cache.match("/");
  const urls = new Set((await home.text()).match(/\/_next\/static\/[\w./~-]+/g));
  await Promise.allSettled([...urls].map((url) => cache.add(url)));
}

self.addEventListener("activate", (event) => {
  const current = [APP_CACHE, AUDIO_CACHE];
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(names.filter((name) => !current.includes(name)).map((name) => caches.delete(name))),
      )
      .then(() => self.clients.claim()),
  );
});

// The page sends the list of interface audios once registered, so they are
// all on the phone after the first visit. A missing file is skipped.
self.addEventListener("message", (event) => {
  if (event.data?.type !== "precache-audio") return;
  event.waitUntil(
    caches
      .open(AUDIO_CACHE)
      .then((cache) => Promise.allSettled(event.data.urls.map((url) => precacheOne(cache, url)))),
  );
});

// Complete 200 response only: the API allows our origin (CORS), so the body is readable and cacheable.
// Other origins and non-200 answers (opaque, 206, errors) are never stored.
async function precacheOne(cache, url) {
  if (await cache.match(url)) return;
  const sameOrigin = new URL(url, self.location.href).origin === self.location.origin;
  const response = await fetch(url, sameOrigin ? undefined : { mode: "cors" });
  if (response.status === 200) await cache.put(url, response);
}

function isApiMedia(url) {
  return url.pathname.startsWith("/media/languages/") || url.pathname.startsWith("/media/guides/");
}

// Serves an API audio from the cache. An <audio> element asks with "Range": answer with the
// matching 206 slice (or the whole file when the range is not understood). Not cached: use the network.
async function apiMedia(request) {
  const cached = await caches.match(request.url, { ignoreVary: true });
  if (!cached) return fetch(request);
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");
  if (!range || (range[1] === "" && range[2] === "")) return cached;
  const blob = await cached.blob();
  const size = blob.size;
  let start;
  let end;
  if (range[1] === "") {
    start = Math.max(0, size - Number(range[2]));
    end = size - 1;
  } else {
    start = Number(range[1]);
    end = range[2] === "" ? size - 1 : Math.min(Number(range[2]), size - 1);
  }
  if (start > end || start >= size) {
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  }
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    headers: {
      "Content-Type": cached.headers.get("Content-Type") ?? "audio/mpeg",
      "Content-Range": `bytes ${start}-${end}/${size}`,
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
    },
  });
}

async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(cacheName);
    await cache.put(request, response.clone());
  }
  return response;
}

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(APP_CACHE);
      await cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const cached = (await caches.match(request)) ?? (await caches.match("/"));
    if (cached) return cached;
    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  // The name audio of a language and its voice guides (language pack) are served by
  // the API, on another origin: they are kept like the local audios so the app speaks offline.
  if (request.method === "GET" && isApiMedia(url)) {
    event.respondWith(apiMedia(request));
    return;
  }
  // API calls and other origins are left to the page.
  // TODO(MOB-01): keep the images and spoken instructions of the downloaded batch.
  // TODO(MOB-03): the sending queue retries recordings, not this worker.
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
  } else if (url.pathname.startsWith("/audio/")) {
    event.respondWith(cacheFirst(request, AUDIO_CACHE));
  } else if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirst(request, APP_CACHE));
  }
});
