const CACHE_NAME = 'korwin-nieu-pwa-v0.2.1';
const CORE_ASSETS = [
    './',
    './index.html',
    './manifest.webmanifest',
    './favicon.svg',
    './icon-192.png',
    './icon-512.png',
    './dev-mode.css',
    './dev-mode.js',
    './online-p2p.css',
    './online-p2p.js'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(CORE_ASSETS))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);

    // Nigdy nie przechwytuj SSE hot-reload ani zewnętrznych CDN/PeerJS
    if (url.pathname.endsWith('/__dev_events') || url.origin !== self.location.origin) {
        return;
    }

    // Network-first z fallbackiem do cache: online zawsze najświeższa wersja, offline działa z cache!
    event.respondWith(
        fetch(req)
            .then((res) => {
                if (res && res.ok) {
                    const copy = res.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
                }
                return res;
            })
            .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
    );
});
