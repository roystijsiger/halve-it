const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function harness() {
    const elements = new Map();
    const revoked = [];
    const draws = [];
    const document = {
        getElementById(id) {
            if (!elements.has(id)) elements.set(id, {
                value: '', hidden: false, disabled: false, textContent: '',
                replaceChildren() {}, appendChild() {}, setAttribute() {}, reset() {}, focus() {}
            });
            return elements.get(id);
        },
        createElement(tag) {
            if (tag === 'canvas') {
                return {
                    getContext() { return { fillRect() {}, drawImage(...args) { draws.push(args); } }; },
                    toDataURL() { return 'data:image/jpeg;base64,YQ=='; }
                };
            }
            return { setAttribute() {}, appendChild() {} };
        }
    };
    class Image {
        constructor() { this.naturalWidth = 1200; this.naturalHeight = 600; }
        set src(value) { queueMicrotask(() => this.onload()); }
    }
    const profiles = [{ id: 'one', displayName: 'Ana', avatar: 'https://example.test/old.jpg' }];
    const changes = [];
    const PlayerNames = {
        profiles,
        async updateProfile(id, update) { changes.push({ id, ...update }); },
        async createProfile(name, avatar) { changes.push({ name, avatar }); }
    };
    const messages = [];
    const context = vm.createContext({
        document, Image, PlayerNames, console, Event: class {}, window: { dispatchEvent() {} },
        showToast: message => messages.push(message),
        URL: { createObjectURL() { return 'blob:photo'; }, revokeObjectURL(url) { revoked.push(url); } }
    });
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'www', 'js', 'player-profiles.js'), 'utf8'), context);
    return { Profiles: vm.runInContext('PlayerProfiles', context), elements, PlayerNames, changes, revoked, draws, messages };
}

test('photos are validated, resized, encoded locally and temporary URLs are released', async () => {
    const { Profiles, revoked, draws } = harness();
    const photo = await Profiles.preparePhoto({ type: 'image/png', size: 1024 });
    assert.equal(photo, 'data:image/jpeg;base64,YQ==');
    assert.equal(draws[0][3], 256);
    assert.equal(draws[0][4], 128);
    assert.deepEqual(revoked, ['blob:photo']);
    await assert.rejects(Profiles.preparePhoto({ type: 'image/svg+xml', size: 10 }), /ondersteunde foto/);
    await assert.rejects(Profiles.preparePhoto({ type: 'image/jpeg', size: 21 * 1024 * 1024 }), /20 MB/);
});

test('editing preserves old avatar URLs until the user removes or replaces them', async () => {
    const { Profiles, elements, changes } = harness();
    const manager = new Profiles();
    manager.render = () => {};
    manager.edit('one');
    elements.get('playerProfileName').value = 'Ana gewijzigd';
    await manager.save({ preventDefault() {} });
    assert.equal(changes[0].avatar, 'https://example.test/old.jpg');
    manager.edit('one');
    manager.avatar = null;
    await manager.save({ preventDefault() {} });
    assert.equal(changes[1].avatar, null);
});

test('a late photo selection cannot overwrite a different edit or a removed photo', async () => {
    const { Profiles, elements } = harness();
    const manager = new Profiles();
    let finish;
    Profiles.preparePhoto = () => new Promise(resolve => { finish = resolve; });
    const selecting = manager.selectPhoto({ target: { files: [{ type: 'image/jpeg', size: 1 }], value: 'photo' } });
    assert.equal(elements.get('savePlayerProfileBtn').disabled, true);
    manager.edit('one');
    finish('data:image/jpeg;base64,YQ==');
    await selecting;
    assert.equal(manager.avatar, 'https://example.test/old.jpg');
    assert.equal(elements.get('savePlayerProfileBtn').disabled, false);
});
