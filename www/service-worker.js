importScripts('assets/avatar/catalog.js');

const CACHE_NAME = 'halfit-pwa-v45';
const AVATAR_ASSETS = [...new Set(DARTLAB_AVATAR_CATALOG.layers.flatMap(layer => {
    const slots = [...layer.path.matchAll(/\{(\w+)\}/g)].map(match => match[1]);
    let paths = [layer.path];
    slots.forEach(slot => {
        paths = paths.flatMap(path => DARTLAB_AVATAR_CATALOG.options[slot]
            .filter(option => !layer.omitWhen || layer.omitWhen[slot] !== option.id)
            .map(option => path.replace(`{${slot}}`, option.asset || option.id)));
    });
    return paths.map(path => `assets/avatar/${path}`);
}))];
const APP_SHELL = [
    './',
    'index.html',
    'manifest.webmanifest',
    'img/icon-192.png',
    'img/icon-512.png',
    'css/style.css',
    'js/domain.js',
    'js/difficulty.js',
    'js/database.js',
    'js/event-bus.js',
    'js/gamification-config.js',
    'js/gamification.js',
    'js/gamification-ui.js',
    'js/backup.js',
    'js/player-profiles.js',
    'js/data-management.js',
    'js/caller.js',
    'js/players.js',
    'js/statistics.js',
    'js/game.js',
    'js/dart-keyboard.js',
    'js/dartboard.js',
    'js/checkout-engine.js',
    'js/checkout.js',
    'js/x01-bot.js',
    'js/x01-ghost.js',
    'js/coach.js',
    'js/coach-ui.js',
    'js/career.js',
    'assets/avatar/catalog.js',
    'js/avatar.js',
    'js/career-ui.js',
    'js/x01.js',
    'js/survival.js',
    'js/boss-battle.js',
    'js/tower-climb.js',
    'js/combo-rush.js',
    'js/sniper.js',
    'js/capture-board.js',
    'js/treasure-hunt.js',
    'js/time-attack.js',
    'js/pro-practice.js',
    'js/app.js',
    'js/game-catalog.js',
    'js/pwa.js',
    ...AVATAR_ASSETS
];

self.addEventListener('install', event => {
    event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)));
});

self.addEventListener('activate', event => {
    event.waitUntil(caches.keys().then(keys => Promise.all(
        keys.filter(key => key.startsWith('halfit-pwa-') && key !== CACHE_NAME)
            .map(key => caches.delete(key))
    )).then(() => self.clients.claim()));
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
