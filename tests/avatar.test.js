const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { IDBFactory } = require('fake-indexeddb');
const { webcrypto } = require('node:crypto');
const career = require('../www/js/career');

require('../www/assets/avatar/catalog');
const avatar = require('../www/js/avatar');

test('purchases and equipped items are independent of gameplay and validated', () => {
    const state = { ...career.create('p', 'short', 42), prizeMoney: 250 };
    assert.throws(() => avatar.equip(state, 'jersey', 'crimson'), /niet beschikbaar/);
    assert.throws(() => avatar.purchase(state, 'jersey', 'emerald'), /niet te koop/);
    assert.throws(() => avatar.purchase(state, 'shoes', '../white'), /niet te koop/);
    const purchased = avatar.purchase(state, 'jersey', 'crimson');
    assert.equal(state.prizeMoney, 250);
    assert.equal(purchased.prizeMoney, 50);
    assert.equal(purchased.rankingPoints, state.rankingPoints);
    assert.equal(avatar.configuration(purchased).jersey, 'azure');
    assert.throws(() => avatar.purchase(purchased, 'jersey', 'crimson'), /al/);
    assert.throws(() => avatar.purchase(purchased, 'shoes', 'white'), /onvoldoende/);
    const equipped = avatar.equip(purchased, 'jersey', 'crimson');
    assert.equal(avatar.configuration(equipped).jersey, 'crimson');
    assert.equal(avatar.configuration(avatar.equip(equipped, 'hairStyle', 'mullet')).hairStyle, 'mullet');
    assert.equal(avatar.configuration({ ...state, cosmetics: { equipped: { hairStyle: '../../bad' } } }).hairStyle, 'swept');
    assert.equal(avatar.configuration({ ...state, cosmetics: { equipped: { jersey: 'crimson' } } }).jersey, 'azure');
});

test('achievement and career rewards unlock only for the right profile and persist once granted', () => {
    let state = career.create('p', 'short', 42);
    const achievements = [
        { playerId: 'other', achievementId: 'x01Wins-1', unlockedAt: 'today' },
        { playerId: 'p', achievementId: 'x01Wins-1', unlockedAt: null }
    ];
    assert.equal(avatar.grantRewards(state, achievements), null);
    state = avatar.grantRewards({ ...state, tier: 1 }, achievements);
    assert.deepEqual(state.cosmetics.owned, ['jersey:emerald']);
    achievements.push({ playerId: 'p', achievementId: 'x01Wins-1', unlockedAt: 'today' });
    state = avatar.grantRewards(state, achievements);
    assert.deepEqual(state.cosmetics.owned, ['jersey:emerald', 'jersey:mono']);
    assert.equal(avatar.grantRewards(state, achievements), null);
    state = avatar.equip(state, 'jersey', 'mono');
    assert.equal(avatar.configuration(state).jersey, 'mono');
    assert.equal(avatar.configuration(state).jersey, avatar.configuration(JSON.parse(JSON.stringify(state))).jersey);
});

test('cosmetics survive completed matches and the transition to a new season', () => {
    let state = { ...career.create('p', 'short', 42), prizeMoney: 200 };
    state = avatar.equip(avatar.purchase(state, 'jersey', 'crimson'), 'jersey', 'crimson');
    while (state.phase !== 'season-complete') {
        state = career.applyResult({ ...state, pendingSessionId: state.nextMatchId }, state.nextMatchId, 2, 0);
    }
    state = career.nextSeason(state);
    assert.equal(avatar.configuration(state).jersey, 'crimson');
    assert.deepEqual(state.cosmetics.owned, ['jersey:crimson']);
});

test('avatar layers use validated paths and omit bald hair and a clean-shaven beard', () => {
    const previous = global.document;
    global.document = {
        createElement() {
            return { children: [], setAttribute() {}, appendChild(child) { this.children.push(child); } };
        }
    };
    try {
        let state = career.create('p', 'short', 42);
        state = avatar.equip(avatar.equip(state, 'hairStyle', 'none'), 'beardStyle', 'none');
        const layers = avatar.render(state).children.map(image => image.src);
        assert.deepEqual(layers, [
            'assets/avatar/assets/trousers/black.png',
            'assets/avatar/assets/shoes/black.png',
            'assets/avatar/assets/skin/sand.png',
            'assets/avatar/assets/jersey/azure.png',
            'assets/avatar/assets/eyes/blue.png',
            'assets/avatar/assets/brows/brown.png'
        ]);
    } finally {
        global.document = previous;
    }
});

test('avatar reports failed image layers instead of silently showing an incomplete avatar', () => {
    const previousDocument = global.document;
    const previousError = console.error;
    const errors = [];
    global.document = {
        createElement() {
            return {
                children: [], attributes: {},
                setAttribute(name, value) { this.attributes[name] = value; },
                appendChild(child) { this.children.push(child); }
            };
        }
    };
    console.error = (...args) => errors.push(args);
    try {
        const element = avatar.render(career.create('p', 'short', 42));
        element.children[0].onerror();
        element.children[1].onerror();
        assert.equal(errors.length, 2);
        assert.equal(element.attributes['aria-label'], 'Avatar niet volledig geladen');
        assert.equal(element.children.filter(child => child.className === 'avatar-load-error').length, 1);
    } finally {
        global.document = previousDocument;
        console.error = previousError;
    }
});

test('shop try-on renders locked items without changing the saved outfit or balance', () => {
    const previousDocument = global.document;
    global.document = {
        createElement() {
            return { children: [], setAttribute() {}, appendChild(child) { this.children.push(child); } };
        }
    };
    try {
        const state = career.create('p', 'short', 42);
        const before = JSON.stringify(state);
        const preview = avatar.render(state, { slot: 'jersey', id: 'emerald' });
        assert.ok(preview.children.some(image => image.src === 'assets/avatar/assets/jersey/emerald.png'));
        assert.equal(JSON.stringify(state), before);
        assert.equal(avatar.configuration(state).jersey, 'azure');
        assert.throws(() => avatar.render(state, { slot: 'jersey', id: '../other' }), /bestaat niet/);
    } finally {
        global.document = previousDocument;
    }
});

test('achievement shirts are never purchasable and previews use their supplied shirt assets', () => {
    const previousDocument = global.document;
    global.document = {
        createElement() {
            return { children: [], setAttribute() {}, appendChild(child) { this.children.push(child); } };
        }
    };
    try {
        const state = { ...career.create('p', 'short', 42), prizeMoney: 100000 };
        for (const option of avatar.catalog.options.jersey.filter(item => item.rarity && item.unlock)) {
            assert.throws(() => avatar.purchase(state, 'jersey', option.id), /niet te koop/);
            const preview = avatar.render(state, { slot: 'jersey', id: option.id });
            assert.ok(preview.children.some(image => image.src === `assets/avatar/assets/jersey/${option.asset}.png`));
        }
        const purchased = avatar.purchase(state, 'jersey', 'robin-hood');
        assert.equal(purchased.prizeMoney, state.prizeMoney - 250);
        assert.ok(purchased.cosmetics.owned.includes('jersey:robin-hood'));
        const awarded = avatar.grantRewards(state, [
            { playerId: 'other', achievementId: 'nineDarters-1', unlockedAt: 'today' },
            { playerId: 'p', achievementId: 'verified170-1', unlockedAt: 'today' },
            { playerId: 'p', achievementId: 'maximums-1', unlockedAt: 'today' }
        ]);
        assert.ok(awarded.cosmetics.owned.includes('jersey:big-fish'));
        assert.ok(awarded.cosmetics.owned.includes('jersey:180-club'));
        assert.ok(!awarded.cosmetics.owned.includes('jersey:nine-darter'));
        assert.equal(awarded.prizeMoney, state.prizeMoney);
    } finally {
        global.document = previousDocument;
    }
});

test('new premium shirts, trousers and shoes use career money and can be worn', () => {
    let state = { ...career.create('p', 'short', 42), prizeMoney: 12000 };
    for (const [slot, id] of [['jersey', 'imperial'], ['trousers', 'olive-cargo'], ['shoes', 'retro-court']]) {
        state = avatar.equip(avatar.purchase(state, slot, id), slot, id);
        assert.equal(avatar.configuration(state)[slot], id);
    }
    assert.equal(state.prizeMoney, 1700);
    assert.deepEqual(state.cosmetics.owned,
        ['jersey:imperial', 'trousers:olive-cargo', 'shoes:retro-court']);
    assert.equal(state.rankingPoints, 0);
});

test('an earned achievement automatically adds the shirt to the matching career', async () => {
    const listeners = {};
    let state = career.create('p', 'short', 42);
    const context = vm.createContext({
        DartLabCareer: career, DartLabAvatar: avatar,
        dartLabEvents: { subscribe(type, handler) { listeners[type] = handler; } },
        document: { getElementById() { return { addEventListener() {} }; } }
    });
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'www', 'js', 'career-ui.js'), 'utf8'), context);
    const Controller = vm.runInContext('DartLabCareerController', context);
    const controller = new Controller({
        async get(name, key) { return key === 'career:p' ? { value: state } : null; },
        async list() { return [{ playerId: 'p', achievementId: 'nineDarters-1', unlockedAt: 'today' }]; },
        async saveCareer(next, revision) {
            assert.equal(revision, state.revision);
            state = next;
            return true;
        }
    });
    controller.init();
    await listeners['achievement.unlocked']({ payload: { playerId: 'p' } });
    assert.ok(state.cosmetics.owned.includes('jersey:nine-darter'));
    assert.equal(state.prizeMoney, 0);
    await listeners['achievement.unlocked']({ payload: { playerId: 'p' } });
    assert.equal(state.cosmetics.owned.filter(item => item === 'jersey:nine-darter').length, 1);
});

test('shop preview actions do not save or buy cosmetics', async () => {
    let state = { ...career.create('p', 'short', 42), prizeMoney: 200 };
    let saves = 0;
    const context = vm.createContext({
        DartLabCareer: career, DartLabAvatar: avatar,
        window: { scrollY: 0, scrollTo() {} },
        document: { getElementById: () => ({ scrollTop: 0 }), querySelectorAll: () => [] }
    });
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'www', 'js', 'career-ui.js'), 'utf8'), context);
    const Controller = vm.runInContext('DartLabCareerController', context);
    const controller = new Controller({
        async get() { return { id: 'p' }; },
        async saveCareer(next) { saves++; state = next; return true; }
    });
    controller.playerId = 'p';
    controller.reconcile = async () => state;
    controller.syncCosmetics = async value => value;
    controller.render = () => {};
    await controller.handleAction('preview', { slot: 'jersey', item: 'emerald' });
    assert.equal(controller.cosmeticPreview.id, 'emerald');
    assert.equal(saves, 0);
    assert.equal(state.prizeMoney, 200);
    await controller.handleAction('preview-reset');
    assert.equal(controller.cosmeticPreview, null);
    await assert.rejects(controller.handleAction('preview', { slot: 'jersey', item: 'azure' }), /niet beschikbaar/);
    await controller.handleAction('preview', { slot: 'jersey', item: 'crimson' });
    await controller.handleAction('buy', { slot: 'jersey', item: 'crimson' });
    assert.equal(controller.cosmeticPreview, null);
    assert.equal(saves, 1);
    assert.equal(state.prizeMoney, 0);
    assert.equal(avatar.configuration(state).jersey, 'azure');
});

test('studio arrows cycle through owned items and preserve the active control', async () => {
    let state = { ...career.create('p', 'short', 42), prizeMoney: 200 };
    state = avatar.equip(avatar.purchase(state, 'jersey', 'crimson'), 'jersey', 'crimson');
    let focused = false;
    const screen = { scrollTop: 35 };
    const arrow = { dataset: { direction: '1' }, focus() { focused = true; } };
    const context = vm.createContext({
        DartLabCareer: career, DartLabAvatar: avatar,
        window: { scrollY: 0 },
        document: { getElementById: () => screen, querySelectorAll: () => [arrow] }
    });
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'www', 'js', 'career-ui.js'), 'utf8'), context);
    const Controller = vm.runInContext('DartLabCareerController', context);
    const store = {
        async get() { return { id: 'p' }; },
        async saveCareer(next, revision) {
            assert.equal(revision, state.revision);
            state = next;
            return true;
        }
    };
    const controller = new Controller(store);
    controller.playerId = 'p';
    controller.avatarSlot = 'jersey';
    controller.reconcile = async () => state;
    controller.syncCosmetics = async value => value;
    controller.render = () => {};
    controller.renderStudio = () => {};
    await controller.handleAction('studio-cycle', { direction: '1' });
    assert.equal(avatar.configuration(state).jersey, 'azure');
    await controller.handleAction('studio-cycle', { direction: '1' });
    assert.equal(avatar.configuration(state).jersey, 'crimson');
    assert.equal(focused, true);
    assert.equal(screen.scrollTop, 35);
});

test('career purchases use revision checks and survive reload and backup', async () => {
    const context = vm.createContext({ console, crypto: webcrypto, structuredClone, window: {},
        Date, Uint8Array, Map, Set, Promise, DartLabAvatar: avatar, DartLabCareer: career });
    for (const file of ['domain.js', 'database.js', 'career-ui.js']) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'www', 'js', file), 'utf8'), context);
    }
    const Database = vm.runInContext('DartLabDatabase', context);
    const store = await Database.Store.open({ indexedDB: new IDBFactory(),
        storage: { getItem() { return null; }, setItem() {}, removeItem() {} } });
    try {
        const player = await store.createPlayer('Ana');
        const state = { ...career.create(player.id, 'short', 42), prizeMoney: 200 };
        assert.equal(await store.saveCareer(state, null), true);
        const results = await Promise.all([
            store.saveCareer(avatar.purchase(state, 'jersey', 'crimson'), state.revision),
            store.saveCareer(avatar.purchase(state, 'trousers', 'navy'), state.revision)
        ]);
        assert.equal(results.filter(Boolean).length, 1);
        const saved = (await store.get('settings', `career:${player.id}`)).value;
        assert.equal(saved.cosmetics.owned.length, 1);
        assert.equal(saved.prizeMoney, saved.cosmetics.owned[0] === 'jersey:crimson' ? 0 : 50);
        const backup = await store.exportData();
        assert.deepEqual(backup.data.settings.find(row => row.key === `career:${player.id}`).value.cosmetics, saved.cosmetics);
        const restored = await Database.Store.open({ indexedDB: new IDBFactory() });
        try {
            await restored.replaceData(backup, { confirmed: true });
            assert.deepEqual((await restored.get('settings', `career:${player.id}`)).value.cosmetics, saved.cosmetics);
        } finally {
            restored.close();
        }
        await store.put('achievementProgress', {
            id: 'test-achievement', playerId: player.id, achievementId: 'x01Wins-1', unlockedAt: 'today'
        });
        const Controller = vm.runInContext('DartLabCareerController', context);
        const controller = new Controller(store);
        const rewards = await Promise.all([controller.syncCosmetics(saved), controller.syncCosmetics(saved)]);
        assert.ok(rewards.every(result => result.cosmetics.owned.includes('jersey:mono')));
        const persisted = (await store.get('settings', `career:${player.id}`)).value;
        assert.equal(persisted.cosmetics.owned.filter(item => item === 'jersey:mono').length, 1);
    } finally {
        store.close();
    }
});
