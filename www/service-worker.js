const CACHE_NAME = 'halfit-pwa-v4';
const APP_SHELL = [
    './',
    'index.html',
    'manifest.webmanifest',
    'img/icon-192.png',
    'img/icon-512.png',
    'css/style.css',
    'js/caller.js',
    'js/players.js',
    'js/statistics.js',
    'js/game.js',
    'js/dart-keyboard.js',
    'js/dartboard.js',
    'js/checkout-engine.js',
    'js/checkout.js',
    'js/x01.js',
    'js/pro-practice.js',
    'js/app.js',
    'js/pwa.js'
];

self.addEventListener('install', event => {
    event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)));
});

self.addEventListener('activate', event => {
    event.waitUntil(caches.keys().then(keys => Promise.all(
        keys.filter(key => key.startsWith('halfit-pwa-') && key !== CACHE_NAME)
            .map(key => caches.delete(key))
    )));
});

self.addEventListener('fetch', event => {
    const url = new URL(event.request.url);
    if (event.request.method !== 'GET' || url.origin !== self.location.origin ||
        !url.pathname.startsWith(new URL(self.registration.scope).pathname) ||
        url.pathname.includes('/browser-sync/') || url.pathname.endsWith('/cordova.js')) {
        return;
    }

    event.respondWith((async () => {
        try {
            // Altijd hervalideren, anders mengt de browsercache nieuwe HTML met oude CSS/JS.
            const response = await fetch(event.request, { cache: 'no-cache' });
            if (response.ok && response.status !== 206) {
                event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.put(event.request, response.clone())).catch(error => {
                    console.error('Unable to cache resource:', error);
                }));
            }
            return response;
        } catch (error) {
            const cache = await caches.open(CACHE_NAME);
            const cached = await cache.match(event.request);
            if (cached) return cached;
            throw error;
        }
    })());
});
