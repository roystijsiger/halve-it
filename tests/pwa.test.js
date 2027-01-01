const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..', 'www');

function worker(fetch, cache) {
    const listeners = {};
    const caches = { open: async () => cache };
    const context = {
        self: {
            location: { origin: 'https://example.test' },
            registration: { scope: 'https://example.test/app/' },
            addEventListener: (name, callback) => { listeners[name] = callback; }
        },
        URL,
        caches,
        fetch,
        console
    };
    context.importScripts = file => vm.runInNewContext(fs.readFileSync(path.join(root, file), 'utf8'), context);
    vm.runInNewContext(fs.readFileSync(path.join(root, 'service-worker.js'), 'utf8'), context);
    return listeners;
}

test('service worker precaches existing app shell files', async () => {
    let files;
    const listeners = worker(null, { addAll: async items => { files = items; } });
    let pending;
    listeners.install({ waitUntil: promise => { pending = promise; } });
    await pending;
    for (const file of files) {
        assert.ok(fs.existsSync(path.join(root, file)), `${file} is missing`);
    }
    const context = {};
    vm.runInNewContext(fs.readFileSync(path.join(root, 'assets', 'avatar', 'catalog.js'), 'utf8'), context);
    for (const option of context.DARTLAB_AVATAR_CATALOG.options.jersey.filter(item => item.asset)) {
        assert.ok(files.includes(`assets/avatar/assets/jersey/${option.asset}.png`), `${option.asset} is not cached`);
    }
});

test('service worker controls open pages after activating the offline cache', async () => {
    let claimed = false;
    const listeners = {};
    const context = {
        self: {
            clients: { claim: async () => { claimed = true; } },
            addEventListener: (name, callback) => { listeners[name] = callback; }
        },
        caches: { keys: async () => ['halfit-pwa-v39', 'halfit-pwa-v40'], delete: async () => true }
    };
    context.importScripts = file => vm.runInNewContext(fs.readFileSync(path.join(root, file), 'utf8'), context);
    vm.runInNewContext(fs.readFileSync(path.join(root, 'service-worker.js'), 'utf8'), context);
    let pending;
    listeners.activate({ waitUntil: promise => { pending = promise; } });
    await pending;
    assert.equal(claimed, true);
});

test('service worker serves cached files offline and leaves other origins alone', async () => {
    const cached = { body: 'cached' };
    const listeners = worker(async () => { throw new Error('offline'); }, {
        match: async () => cached
    });
    let response;
    listeners.fetch({
        request: { method: 'GET', url: 'https://example.test/app/js/game.js' },
        respondWith: promise => { response = promise; }
    });
    assert.equal(await response, cached);
    response = undefined;
    listeners.fetch({
        request: { method: 'GET', url: 'https://elsewhere.test/game.js' },
        respondWith: promise => { response = promise; }
    });
    assert.equal(response, undefined);
});

test('service worker does not attempt to cache partial media responses', async () => {
    let stored = false;
    const partial = { ok: true, status: 206 };
    const listeners = worker(async () => partial, {
        put: async () => { stored = true; }
    });
    let response;
    listeners.fetch({
        request: { method: 'GET', url: 'https://example.test/app/audio/test.mp3' },
        respondWith: promise => { response = promise; },
        waitUntil: () => { stored = true; }
    });
    assert.equal(await response, partial);
    assert.equal(stored, false);
});
