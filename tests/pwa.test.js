const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..', 'www');

function worker(fetch, cache) {
    const listeners = {};
    const caches = { open: async () => cache };
    vm.runInNewContext(fs.readFileSync(path.join(root, 'service-worker.js'), 'utf8'), {
        self: {
            location: { origin: 'https://example.test' },
            registration: { scope: 'https://example.test/app/' },
            addEventListener: (name, callback) => { listeners[name] = callback; }
        },
        URL,
        caches,
        fetch,
        console
    });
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
