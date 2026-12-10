const CACHE_NAME = "m2-blocks-v5";

const APP_FILES = [
    "./",
    "./index.html",
    "./manifest.json",
    "./css/style.css",
    "./css/animation.css",
    "./js/ui.js",
    "./js/game.js",
    "./js/grid.js",
    "./js/merge.js",
    "./js/storage.js",
    "./js/sound.js",
    "./donation/support.html",
    "./donation/config.js",
    "./assets/icons/icon-192.png",
    "./assets/icons/icon-512.png",
    "./assets/icons/icon-192-maskable.png",
    "./assets/icons/icon-512-maskable.png",
    "./assets/icons/apple-touch-icon.png",
    "./assets/icons/favicon-32x32.png",
    "./assets/icons/favicon-16x16.png"
];

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(APP_FILES))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(
                keys.filter(key => key !== CACHE_NAME)
                    .map(key => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener("message", event => {
    if (event.data && event.data.type === "SKIP_WAITING") {
        self.skipWaiting();
    }
});

self.addEventListener("fetch", event => {
    if (event.request.method !== "GET") return;

    const url = new URL(event.request.url);
    if (url.origin !== self.location.origin) return;

    const networkPromise = fetch(event.request)
        .then(async response => {
            if (response && response.ok) {
                const cache = await caches.open(CACHE_NAME);
                await cache.put(event.request, response.clone()).catch(() => {});
            }
            return response;
        })
        .catch(async () => {
            const cached = await caches.match(event.request);
            if (cached) return cached;

            if (event.request.mode === "navigate") {
                const fallback = await caches.match("./index.html");
                if (fallback) return fallback;
            }

            return new Response("Offline and resource unavailable.", {
                status: 503,
                statusText: "Service Unavailable"
            });
        });

    event.waitUntil(networkPromise);
    event.respondWith(networkPromise);
});
