const CACHE_NAME = 'korwin-nieu-pwa-20270101-1311';
const CORE_ASSETS = [
    './',
    './index.html',
    './manifest.webmanifest',
    './favicon.svg',
    './icon-192.png',
    './icon-512.png',
    './icons.js',
    './dev-mode.css',
    './dev-mode.js',
    './online-p2p.css',
    './online-p2p.js'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => Promise.all(
                CORE_ASSETS.map((u) => fetch(new Request(u, { cache: 'no-cache' })).then((r) => (r.ok ? cache.put(u, r) : null)).catch(() => {}))
            ))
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

    // Nigdy nie przechwytuj SSE hot-reload, version.json ani zewnętrznych CDN/PeerJS
    if (url.pathname.endsWith('/__dev_events') || url.pathname.endsWith('/version.json') || url.origin !== self.location.origin) {
        return;
    }

    // Network-first z wymuszoną rewalidacją ETag (cache: 'no-cache') — przebija max-age=600 GitHub Pages!
    event.respondWith(
        fetch(new Request(req, { cache: 'no-cache' }))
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
