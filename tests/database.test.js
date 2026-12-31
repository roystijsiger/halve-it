const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { IDBFactory } = require('fake-indexeddb');
const { webcrypto } = require('node:crypto');

function createHarness() {
    const context = vm.createContext({
        console,
        crypto: webcrypto,
        structuredClone,
        window: {},
        Date,
        Uint8Array,
        Map,
        Set,
        Promise
    });
    for (const file of ['domain.js', 'database.js', 'event-bus.js', 'backup.js', 'statistics.js']) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'www', 'js', file), 'utf8'), context);
    }
    return {
        context,
        Database: vm.runInContext('DartLabDatabase', context),
        EventBus: vm.runInContext('DartLabEventBus', context),
        Backup: vm.runInContext('DartLabBackup', context),
        Statistics: vm.runInContext('Statistics', context),
        Domain: vm.runInContext('DartLabDomain', context),
        indexedDB: new IDBFactory()
    };
}

function memoryStorage(values = {}) {
    const data = new Map(Object.entries(values));
    return {
        getItem(key) { return data.has(key) ? data.get(key) : null; },
        setItem(key, value) { data.set(key, String(value)); },
        removeItem(key) { data.delete(key); },
        raw(key) { return data.get(key); }
    };
}

test('legacy data migrates once without inventing darts for total-score visits', async () => {
    const { Database, indexedDB } = createHarness();
    const storage = memoryStorage({
        halfItPlayerNames: JSON.stringify(['Ana']),
        halfItStatistics: JSON.stringify({
            version: 1,
            visits: [{
                gameId: 'old-game', game: 'x01', player: 'Ana', playerIndex: 0,
                detail: 'visit', visitPoints: 60, scoreBefore: 301, scoreAfter: 241,
                recordedAt: '2025-01-01T12:00:00.000Z', darts: []
            }]
        }),
        halfItHighscores: JSON.stringify([{ name: 'Ana', score: 125, date: '2025-01-01T12:00:00.000Z' }]),
        halfItPlayerInputModes: JSON.stringify([{ name: 'ana', game: 'x01', mode: 'manual' }]),
        callerSoundEnabled: 'false'
    });
    const store = await Database.Store.open({ indexedDB, storage });

    const players = await store.list('players');
    const visits = await store.list('visits');
    assert.equal(players.length, 1);
    assert.equal(visits.length, 1);
    assert.equal(visits[0].playerId, players[0].id);
    assert.equal(visits[0].score, 60);
    assert.equal(visits[0].dartsThrown, null);
    assert.equal(visits[0].darts.length, 0);
    assert.equal((await store.list('dartThrows')).length, 0);
    assert.equal((await store.list('gameParticipants')).length, 1);
    assert.equal((await store.list('highscores'))[0].playerId, players[0].id);
    assert.equal((await store.get('settings', 'callerSoundEnabled')).value, 'false');
    assert.equal(storage.getItem('halfItStatistics') !== null, true);

    const repeated = await Database.migrateLegacy(store.database, storage);
    assert.equal(repeated.migrated, false);
    assert.equal((await store.list('visits')).length, 1);
    store.close();
});

test('invalid legacy records stop migration and leave local data intact', async () => {
    const { Database, indexedDB } = createHarness();
    const raw = JSON.stringify({ version: 1, visits: [{ player: 'Ana', darts: 'not-an-array' }] });
    const storage = memoryStorage({ halfItStatistics: raw });

    await assert.rejects(
        Database.Store.open({ indexedDB, storage }),
        /Ongeldige statistiekbeurten/
    );
    assert.equal(storage.getItem('halfItStatistics'), raw);
});

test('event publication persists and deduplicates stable event IDs', async () => {
    const { Database, EventBus, Domain, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const session = await store.createSession('x01', { startingScore: 501 });
    let deliveries = 0;
    const firstBus = new EventBus(store);
    const retryBus = new EventBus(store);
    firstBus.subscribe('game.started', () => { deliveries++; });
    retryBus.subscribe('game.started', () => { deliveries++; });
    const options = { eventId: 'stable-event-id', occurredAt: '2025-01-01T12:00:00.000Z' };

    assert.equal(await firstBus.publish('game.started', session.id, { playerIds: [] }, options), true);
    assert.equal(await retryBus.publish('game.started', session.id, { playerIds: [] }, options), false);
    assert.equal(deliveries, 1);
    assert.equal((await store.list('events')).length, 1);
    assert.throws(() => Domain.createEvent('unregistered.event', session.id, {}), /Onbekend domeinevent/);
    store.close();
});

test('backup validation rejects incompatible versions and restore requires explicit confirmation', async () => {
    const { Database, Backup, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const player = await store.createPlayer('Ana');
    const session = await store.createSession('x01', { startingScore: 301 });
    await store.addParticipants(session.id, [player]);
    const snapshot = await store.exportData();

    assert.equal(Backup.validate(snapshot), snapshot);
    assert.throws(() => Backup.validate({ ...snapshot, version: 3 }), /wordt niet ondersteund/);
    assert.equal(await Backup.restore(store, snapshot, async () => false), false);
    assert.equal((await store.list('players')).length, 1);
    await store.createPlayer('Bo');
    assert.equal((await store.list('players')).length, 2);
    assert.equal(await Backup.restore(store, snapshot, async () => true), true);
    assert.deepEqual((await store.list('players')).map(entry => entry.displayName), ['Ana']);
    await assert.rejects(store.replaceData(snapshot), /Bevestiging is vereist/);
    store.close();
});

test('profile photos survive backup and restore', async () => {
    const { Database, Backup, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const photo = 'data:image/jpeg;base64,YQ==';
    const player = await store.createPlayer('Ana', { avatar: photo });
    const snapshot = Backup.validate(await store.exportData());
    await store.updatePlayer(player.id, { avatar: null });
    assert.equal((await store.get('players', player.id)).avatar, null);
    assert.equal(await Backup.restore(store, snapshot, async () => true), true);
    assert.equal((await store.get('players', player.id)).avatar, photo);
    store.close();
});

test('checkoutregistratie wordt gevalideerd en overleeft een backup', async () => {
    const { Database, Domain, Backup, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const session = await store.createSession('x01', { startingScore: 301 });
    const visit = {
        id: 'checkout-visit', sessionId: session.id, playerId: null, game: 'x01', detail: 'visit',
        visitPoints: 40, darts: [], outcome: 'checkout', dartsThrown: 3,
        checkoutOpportunity: true, checkoutAttempts: 2
    };
    assert.throws(() => Domain.validateVisit({ ...visit, checkoutAttempts: 0 }), /finishdubbelpogingen/);
    assert.throws(() => Domain.validateVisit({ ...visit, dartsThrown: 1 }), /finishdubbelpogingen/);
    assert.doesNotThrow(() => Domain.validateVisit({ ...visit, checkoutAttempts: null }));
    await store.recordVisit(visit);
    const snapshot = Backup.validate(await store.exportData());
    const invalid = structuredClone(snapshot);
    invalid.data.visits[0].checkoutAttempts = 0;
    assert.throws(() => Backup.validate(invalid), /finishdubbelpogingen/);
    await Backup.restore(store, snapshot, async () => true);
    assert.equal((await store.get('visits', visit.id)).checkoutAttempts, 2);
    assert.equal((await store.get('visits', visit.id)).dartsThrown, 3);
    store.close();
});

test('een hervatte checkoutbeurt met hetzelfde ID wordt niet dubbel opgeslagen', async () => {
    const { Database, Statistics, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const session = await store.createSession('x01', { startingScore: 301 });
    await Statistics.initialize(store);
    const visit = {
        id: 'stable-checkout-id', sessionId: session.id, game: 'x01', detail: 'visit',
        visitPoints: 40, darts: [], outcome: 'checkout', dartsThrown: 1,
        checkoutOpportunity: true, checkoutAttempts: 1
    };
    assert.equal(await Statistics.recordVisit(visit), true);
    assert.equal(await Statistics.recordVisit(visit), false);
    assert.equal((await store.list('visits')).length, 1);
    assert.equal(Statistics.getVisits().length, 1);
    store.close();
});

test('legacy version-one backups import with empty Phase 2 collections', async () => {
    const { Database, Backup, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const player = await store.createPlayer('Ana');
    const current = await store.exportData();
    const oldData = Object.fromEntries(Database.LEGACY_STORES.map(name => [name, current.data[name]]));
    const restored = Backup.validate({ ...current, version: 1, data: oldData });

    assert.equal(restored.version, 2);
    assert.deepEqual(restored.data.players.map(item => item.id), [player.id]);
    Database.GAMIFICATION_STORES.forEach(name => assert.equal(restored.data[name].length, 0));
    store.close();
});

test('schema upgrade preserves version-one records and creates gamification stores', async () => {
    const { Database, Domain, indexedDB } = createHarness();
    const legacy = await new Promise((resolve, reject) => {
        const request = indexedDB.open(Database.NAME, 1);
        request.onupgradeneeded = () => {
            Database.LEGACY_STORES.forEach(name => {
                const keyPath = name === 'settings' ? 'key' : name === 'events' ? 'eventId' : 'id';
                request.result.createObjectStore(name, { keyPath });
            });
            request.transaction.objectStore('players').put(Domain.createPlayer('Ana'));
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
    legacy.close();

    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    assert.equal(store.database.version, 2);
    assert.equal((await store.list('players')).map(item => item.displayName).join(','), 'Ana');
    assert.deepEqual(await store.list('playerProgress'), []);
    store.close();
});

test('statistics keep total input unknown, persist recorded darts, and apply corrections once', async () => {
    const { Database, EventBus, Statistics, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const session = await store.startSession('x01', {}, []);
    const events = new EventBus(store);
    await Statistics.initialize(store, events);
    await Statistics.recordVisit({
        game: 'x01',
        gameId: session.session.id,
        sessionId: session.session.id,
        playerId: null,
        player: 'Guest',
        detail: 'visit',
        visitPoints: 60,
        darts: []
    });
    const totalVisit = (await store.list('visits'))[0];
    assert.equal(totalVisit.scoreSource, 'recorded');
    assert.equal(totalVisit.dartsThrown, null);
    assert.equal((await store.list('dartThrows')).length, 0);

    await Statistics.correctVisit(totalVisit.id, { visitPoints: 80, score: 80 });
    assert.equal((await store.list('visits')).length, 1);
    assert.equal(Statistics.summarize(Statistics.getVisits()).averageVisit, 80);
    assert.equal((await store.list('events')).filter(event => event.type === 'visit.corrected').length, 1);
    await Statistics.undoVisit(totalVisit.id);
    assert.equal(Statistics.getVisits().length, 0);
    assert.equal((await store.list('visits')).length, 1);
    assert.equal((await store.list('events')).filter(event => event.type === 'visit.corrected').length, 2);
    store.close();
});

test('competition units and session completion are persisted idempotently', async () => {
    const { Database, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const [ana, bob] = await Promise.all([
        store.createPlayer('Ana'),
        store.createPlayer('Bob')
    ]);
    const { session } = await store.startSession('x01', { startingScore: 301 }, [ana, bob]);
    const set = await store.createSet(session.id, 1);
    const legEvent = await store.recordLeg(session.id, set.id, 1, ana.id, { score: 40 });
    const setEvent = await store.completeSet(set.id, ana.id);
    assert.equal((await store.list('legs')).length, 1);
    assert.equal((await store.list('sets'))[0].status, 'completed');
    assert.equal(legEvent.type, 'leg.completed');
    assert.equal(setEvent.type, 'set.completed');

    const results = [
        { playerId: ana.id, name: 'Ana', score: 2, rank: 1, won: true, highscore: true },
        { playerId: bob.id, name: 'Bob', score: 1, rank: 2, won: false }
    ];
    const outcomes = await Promise.all([
        store.finishSession(session.id, 'completed', results),
        store.finishSession(session.id, 'completed', results)
    ]);
    assert.equal(outcomes.filter(Boolean).length, 1);
    assert.equal((await store.list('gameResults')).length, 2);
    assert.equal((await store.list('highscores')).length, 1);
    assert.equal((await store.get('gameSessions', session.id)).status, 'completed');
    store.close();
});

test('active game checkpoints are saved, listed, and removed when a session ends', async () => {
    const { Database, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const player = await store.createPlayer('Ana');
    const { session } = await store.startSession('x01', { startingScore: 301 }, [player]);
    const initial = await store.listActiveSessions();
    assert.equal(initial.length, 1);
    assert.equal(initial[0].id, session.id);

    const state = { currentPlayerIndex: 1, scores: [301, 241] };
    assert.equal(await store.saveCheckpoint(session.id, 'x01', state), true);
    assert.deepEqual((await store.get('gameSessions', session.id)).checkpoint.state, state);
    assert.equal(await store.saveCheckpoint(session.id, 'half-it', {}), false);
    assert.equal((await store.get('gameSessions', session.id)).checkpoint.gameMode, 'x01');

    await store.finishSession(session.id, 'abandoned');
    const finished = await store.get('gameSessions', session.id);
    assert.equal(finished.checkpoint, undefined);
    assert.equal((await store.listActiveSessions()).length, 0);
    store.close();
});

test('profile edits preserve creation time and deletion keeps historical visit identity', async () => {
    const { Database, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const player = await store.createPlayer('Ana');
    const session = await store.startSession('x01', {}, [player]);
    const visit = {
        id: 'visit-1',
        sessionId: session.session.id,
        playerId: player.id,
        detail: 'visit',
        visitPoints: 60,
        darts: []
    };
    await store.recordVisit(visit);
    const edited = await store.updatePlayer(player.id, { displayName: 'Ana Darts' });
    assert.equal(edited.createdAt, player.createdAt);
    assert.notEqual(edited.updatedAt, player.updatedAt);
    assert.equal(await store.deletePlayer(player.id), true);
    assert.equal(await store.get('players', player.id), null);
    const savedVisit = (await store.list('visits'))[0];
    assert.equal(savedVisit.playerId, null);
    assert.equal(savedVisit.playerNameAtPlay, 'Ana Darts');
    store.close();
});
