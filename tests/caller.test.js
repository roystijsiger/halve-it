const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function createCaller(savedValue = null) {
    const played = [];
    const toggle = {
        checked: false,
        addEventListener(type, handler) {
            this.onChange = handler;
        }
    };
    const storage = {
        value: savedValue,
        getItem() { return this.value; },
        setItem(key, value) { this.value = value; }
    };
    class FakeAudio {
        constructor() { this.handlers = {}; }
        addEventListener(type, handler) { this.handlers[type] = handler; }
        play() { played.push(this.src); return Promise.resolve(); }
        pause() { this.paused = true; }
    }
    const context = vm.createContext({
        Audio: FakeAudio,
        document: { getElementById: () => toggle },
        localStorage: storage,
        console
    });
    const source = fs.readFileSync(path.join(__dirname, '..', 'www', 'js', 'caller.js'), 'utf8');
    vm.runInContext(source, context);
    const caller = vm.runInContext('Caller', context);
    caller.init();
    return { caller, toggle, storage, played };
}

test('mute setting persists and stops the current announcement', () => {
    const { caller, toggle, storage, played } = createCaller();
    caller.score(60, true);
    const audio = caller.audio;
    toggle.checked = false;
    toggle.onChange();
    audio.handlers.ended();
    caller.start();
    assert.equal(storage.value, 'false');
    assert.equal(audio.paused, true);
    assert.deepEqual(played, ['audio/callers/default/60.mp3']);
    assert.equal(createCaller(storage.value).toggle.checked, false);
});

test('announces the score before the winner and cancels superseded sounds', () => {
    const { caller, played } = createCaller();
    caller.start(100);
    const previous = caller.audio;
    caller.score(180, true);
    previous.handlers.ended();
    caller.audio.handlers.ended();
    assert.deepEqual(played, [
        'audio/callers/default/gameon.mp3',
        'audio/callers/default/180.mp3',
        'audio/callers/default/gewonnen.mp3'
    ]);
});

test('announces a trainer score after game on', () => {
    const { caller, played } = createCaller();
    caller.start(100);
    caller.audio.handlers.ended();
    assert.deepEqual(played, [
        'audio/callers/default/gameon.mp3',
        'audio/callers/default/100.mp3'
    ]);
});
