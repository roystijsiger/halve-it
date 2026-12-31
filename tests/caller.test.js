const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function createCaller(savedValue = null, play = () => Promise.resolve()) {
    const played = [];
    const errors = [];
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
        play() { played.push(this.src); return play(); }
        pause() { this.paused = true; }
    }
    const context = vm.createContext({
        Audio: FakeAudio,
        document: { getElementById: () => toggle },
        localStorage: storage,
        console: { error: (...args) => errors.push(args) }
    });
    const source = fs.readFileSync(path.join(__dirname, '..', 'www', 'js', 'caller.js'), 'utf8');
    vm.runInContext(source, context);
    const caller = vm.runInContext('Caller', context);
    caller.init();
    return { caller, toggle, storage, played, errors };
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

test('caller completion waits for every clip and resolves when muted or replaced', async () => {
    const { caller, toggle } = createCaller();
    caller.score(60, true);
    let finished = false;
    const completed = caller.whenFinished().then(() => { finished = true; });
    const audio = caller.audio;
    audio.handlers.ended();
    await Promise.resolve();
    assert.equal(finished, false);
    audio.handlers.ended();
    await completed;
    assert.equal(finished, true);

    caller.score(20);
    const replaced = caller.whenFinished();
    caller.score(40);
    await replaced;
    const muted = caller.whenFinished();
    toggle.checked = false;
    toggle.onChange();
    await muted;
    await caller.whenFinished();
});

test('caller completion resolves if audio cannot be played', async () => {
    const { caller, errors } = createCaller(null, () => Promise.reject(new Error('playback blocked')));
    caller.score(60);
    await caller.whenFinished();
    assert.equal(caller.audio, null);
    assert.equal(errors.length, 1);
});

test('caller completion resolves and reports a missing audio file', async () => {
    const { caller, errors } = createCaller();
    caller.score(60);
    const done = caller.whenFinished();
    caller.audio.handlers.error();
    await done;
    assert.equal(caller.audio, null);
    assert.equal(errors.length, 1);
});
