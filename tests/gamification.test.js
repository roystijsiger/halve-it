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
    for (const file of [
        'domain.js', 'database.js', 'event-bus.js', 'backup.js',
        'gamification-config.js', 'gamification.js'
    ]) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'www', 'js', file), 'utf8'), context);
    }
    return {
        Database: vm.runInContext('DartLabDatabase', context),
        Domain: vm.runInContext('DartLabDomain', context),
        EventBus: vm.runInContext('DartLabEventBus', context),
        Backup: vm.runInContext('DartLabBackup', context),
        Config: vm.runInContext('DartLabGamificationConfig', context),
        Gamification: vm.runInContext('DartLabGamification', context),
        cosmeticMetrics: vm.runInContext('cosmeticMetrics', context),
        indexedDB: new IDBFactory()
    };
}

test('cosmetic metrics require recorded darts and validate full X01 routes', () => {
    const { cosmeticMetrics } = createHarness();
    const evidence = {
        sessions: [
            { id: 'x', gameMode: 'x01', status: 'completed', metadata: { startingScore: 501 } },
            { id: 't', gameMode: 'pro-practice', status: 'completed', completedAt: '2025-03-01T12:00:00Z' }
        ],
        participants: [{ sessionId: 'x', playerId: 'p' }, { sessionId: 't', playerId: 'p' }],
        visits: [], darts: [], results: [{ sessionId: 'x', playerId: 'p', won: true }], events: []
    };
    const addVisit = (id, leg, before, after, labels) => {
        const points = { T20: 60, T19: 57, D12: 24, DBull: 50, S5: 5, D5: 10, T5: 15 };
        evidence.visits.push({
            id, sessionId: 'x', playerId: 'p', set: 1, leg, detail: 'darts', dartsThrown: 3,
            scoreBefore: before, scoreAfter: after, visitPoints: before - after,
            outcome: after === 0 ? 'checkout' : 'scored'
        });
        labels.forEach((label, index) => evidence.darts.push({
            sessionId: 'x', visitId: id, playerId: 'p', source: 'recorded',
            position: index + 1, label, points: points[label]
        }));
    };
    addVisit('a', 1, 501, 321, ['T20', 'T20', 'T20']);
    addVisit('b', 1, 321, 141, ['T20', 'T20', 'T20']);
    addVisit('c', 1, 141, 0, ['T20', 'T19', 'D12']);
    addVisit('d', 2, 170, 0, ['T20', 'T20', 'DBull']);
    addVisit('e', 3, 501, 471, ['S5', 'D5', 'T5']);
    evidence.visits.push({ id: 'half-it-dart', sessionId: 't', playerId: 'p', detail: 'partial' });
    evidence.darts.push({ sessionId: 't', visitId: 'half-it-dart', playerId: 'p',
        source: 'recorded', number: 25, multiplier: 2, points: 50 });
    evidence.visits.push({ id: 'manual', sessionId: 'x', playerId: 'p', set: 1, leg: 4,
        detail: 'visit', dartsThrown: 3, scoreBefore: 170, scoreAfter: 0,
        outcome: 'checkout', visitPoints: 170, darts: [] });
    evidence.events.push(
        { sessionId: 't', type: 'dart.thrown', payload: { playerId: 'p', actionId: '1', label: 'DBull' } },
        { sessionId: 't', type: 'dart.thrown', payload: { playerId: 'p', actionId: '2', label: 'DBull' } },
        { sessionId: 't', type: 'dart.corrected', payload: { action: 'undo', actionId: '2' } }
    );
    let metrics = cosmeticMetrics('p', evidence);
    assert.equal(metrics.nineDarters, 1);
    assert.equal(metrics.verified170, 1);
    assert.equal(metrics.shanghais, 1);
    assert.equal(metrics.cosmeticMaximums, 2);
    assert.equal(metrics.bullseyes, 3);
    assert.equal(metrics.triple20s, 9);
    assert.equal(metrics.legs501, 3);
    assert.equal(metrics.matchWins, 1);
    assert.equal(cosmeticMetrics('other', evidence).nineDarters, 0);

    evidence.darts.find(dart => dart.visitId === 'c' && dart.position === 3).source = 'inferred';
    evidence.visits.find(visit => visit.id === 'e').voided = true;
    metrics = cosmeticMetrics('p', evidence);
    assert.equal(metrics.nineDarters, 0);
    assert.equal(metrics.shanghais, 0);
    evidence.darts.find(dart => dart.visitId === 'd' && dart.position === 3).label = 'Bull';
    assert.equal(cosmeticMetrics('p', evidence).verified170, 0);
});

test('cosmetic training streak counts only completed training days', () => {
    const { cosmeticMetrics } = createHarness();
    const evidence = { sessions: [], participants: [], visits: [], darts: [], results: [], events: [] };
    for (let day = 1; day <= 11; day++) {
        const id = String(day);
        evidence.sessions.push({ id, status: 'completed', gameMode: day === 5 ? 'x01' : 'pro-practice',
            completedAt: `2025-02-${String(day).padStart(2, '0')}T12:00:00` });
        evidence.participants.push({ sessionId: id, playerId: 'p' });
    }
    const now = new Date('2025-02-11T12:00:00');
    assert.equal(cosmeticMetrics('p', evidence, now).trainingStreak, 6);
    assert.equal(cosmeticMetrics('p', evidence, now).trainingStreakCurrent, 6);
    assert.equal(cosmeticMetrics('p', evidence, new Date('2025-02-13T12:00:00')).trainingStreakCurrent, 0);
    evidence.sessions[4].gameMode = 'checkout-trainer';
    assert.equal(cosmeticMetrics('p', evidence).trainingStreak, 11);
    evidence.sessions[4].status = 'abandoned';
    assert.equal(cosmeticMetrics('p', evidence).trainingStreak, 6);
});

test('bullseye and T20 progress counts recorded throws rather than guessed totals', () => {
    const { cosmeticMetrics } = createHarness();
    const evidence = {
        sessions: [{ id: 's', status: 'completed', gameMode: 'pro-practice',
            completedAt: '2025-02-01T12:00:00' }],
        participants: [{ sessionId: 's', playerId: 'p' }],
        visits: [{ id: 'manual', sessionId: 's', playerId: 'p', visitPoints: 180, detail: 'visit' }],
        darts: [], results: [], events: []
    };
    for (let index = 0; index < 49; index++) {
        evidence.events.push({ sessionId: 's', type: 'dart.thrown',
            payload: { playerId: 'p', actionId: `b${index}`, label: 'DBull' } });
    }
    for (let index = 0; index < 249; index++) {
        evidence.events.push({ sessionId: 's', type: 'dart.thrown',
            payload: { playerId: 'p', actionId: `t${index}`, label: 'T20' } });
    }
    evidence.events.push({ sessionId: 's', type: 'dart.thrown',
        payload: { playerId: 'p', actionId: 'outer', label: 'Bull' } });
    let metrics = cosmeticMetrics('p', evidence);
    assert.equal(metrics.bullseyes, 49);
    assert.equal(metrics.triple20s, 249);
    evidence.events.push(
        { sessionId: 's', type: 'dart.thrown', payload: { playerId: 'p', actionId: 'b50', label: 'DBull' } },
        { sessionId: 's', type: 'dart.thrown', payload: { playerId: 'p', actionId: 't250', label: 'T20' } }
    );
    metrics = cosmeticMetrics('p', evidence);
    assert.equal(metrics.bullseyes, 50);
    assert.equal(metrics.triple20s, 250);
});

test('cosmetic thresholds count completed sessions, 501 legs and match wins', () => {
    const { cosmeticMetrics } = createHarness();
    const evidence = { sessions: [], participants: [], visits: [], darts: [], results: [], events: [] };
    for (let index = 0; index < 100; index++) {
        const id = `game-${index}`;
        evidence.sessions.push({ id, status: 'completed', gameMode: 'x01',
            metadata: { startingScore: index < 10 ? 501 : 301 } });
        evidence.participants.push({ sessionId: id, playerId: 'p' });
        evidence.visits.push({ id: `visit-${index}`, sessionId: id, playerId: 'p',
            detail: 'visit', visitPoints: 40, scoreBefore: 40, scoreAfter: 0, outcome: 'checkout' });
        evidence.results.push({ sessionId: id, playerId: 'p', won: index < 25 });
    }
    for (let index = 0; index < 50; index++) {
        const id = `training-${index}`;
        evidence.sessions.push({ id, status: 'completed', gameMode: 'pro-practice',
            completedAt: new Date(2025, 0, index + 1, 12).toISOString() });
        evidence.participants.push({ sessionId: id, playerId: 'p' });
    }
    let metrics = cosmeticMetrics('p', evidence);
    assert.equal(metrics.legs501, 10);
    assert.equal(metrics.cosmeticCheckouts, 100);
    assert.equal(metrics.matchWins, 25);
    assert.equal(metrics.cosmeticTrainingSessions, 50);
    evidence.sessions.find(session => session.id === 'game-0').status = 'abandoned';
    evidence.sessions.find(session => session.id === 'training-0').status = 'abandoned';
    metrics = cosmeticMetrics('p', evidence);
    assert.equal(metrics.legs501, 9);
    assert.equal(metrics.cosmeticCheckouts, 99);
    assert.equal(metrics.matchWins, 24);
    assert.equal(metrics.cosmeticTrainingSessions, 49);
});

test('historical cosmetic achievements backfill without XP and corrections use real dart detail', async () => {
    const { Database, Domain, EventBus, Gamification, Backup, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const events = new EventBus(store);
    const player = await store.createPlayer('Historisch');
    const other = await store.createPlayer('Andere speler');
    const { session } = await store.startSession('x01', { startingScore: 501 }, [player, other]);
    const record = async (id, leg, before, after, darts) => store.recordVisit({
        id, sessionId: session.id, playerId: player.id, game: 'x01', set: 1, leg,
        detail: darts.length ? 'darts' : 'visit', dartsThrown: 3,
        scoreBefore: before, scoreAfter: after, outcome: after ? 'scored' : 'checkout',
        visitPoints: before - after, darts
    });
    const dart = (label, points) => ({ label, points });
    await record('v1', 1, 501, 321, [dart('T20', 60), dart('T20', 60), dart('T20', 60)]);
    await record('v2', 1, 321, 141, [dart('T20', 60), dart('T20', 60), dart('T20', 60)]);
    await record('v3', 1, 141, 0, [dart('T20', 60), dart('T19', 57), dart('D12', 24)]);
    await record('manual', 2, 170, 0, []);
    await store.finishSession(session.id, 'completed', [{ playerId: player.id, won: true }]);
    const gamification = new Gamification(store, events);
    const migrations = await Promise.all([
        gamification.backfillCosmeticAchievements(player.id),
        gamification.backfillCosmeticAchievements(player.id)
    ]);
    assert.equal(migrations.filter(Boolean).length, 1);
    await gamification.init();
    const achievement = async id => (await store.list('achievementProgress')).find(row =>
        row.playerId === player.id && row.achievementId === id);
    assert.ok((await achievement('nineDarters-1')).unlockedAt);
    assert.ok((await achievement('cosmeticMaximums-1')).unlockedAt);
    assert.equal((await achievement('verified170-1')).unlockedAt, null);
    assert.equal((await store.get('playerProgress', player.id)).totalXp, 0);
    assert.equal((await store.list('xpTransactions')).length, 0);
    assert.equal((await store.list('achievementProgress'))
        .find(row => row.playerId === other.id && row.achievementId === 'nineDarters-1').progress, 0);
    assert.equal(await gamification.backfillCosmeticAchievements(player.id), false);
    const original = await store.get('visits', 'manual');
    await new Promise(resolve => setTimeout(resolve, 5));
    const correction = await store.correctVisit({ ...original, detail: 'darts', darts: [
        dart('T20', 60), dart('T20', 60), dart('DBull', 50)
    ] });
    const recovered = new Gamification(store, new EventBus(store));
    await recovered.init();
    assert.ok((await achievement('verified170-1')).unlockedAt);
    assert.ok(await store.get('processedGamificationEvents', correction.eventId));
    const reverted = await store.correctVisit({ ...original, darts: [] });
    await events.dispatchPersisted(reverted);
    assert.ok((await achievement('verified170-1')).unlockedAt);
    assert.equal((await achievement('verified170-1')).progress, 0);
    assert.equal(Backup.validate(await store.exportData()).version, 2);
    assert.ok(Domain.EVENT_TYPES.includes('achievement.unlocked'));
    store.close();
});

function memoryStorage() {
    return {
        getItem() { return null; },
        setItem() {},
        removeItem() {}
    };
}

test('progression catalog has enough content and deterministic uncapped levels', () => {
    const { Config } = createHarness();

    assert.ok(Config.ACHIEVEMENTS.length >= 40);
    assert.ok(Config.DAILY_MISSIONS.length >= 10);
    assert.ok(Config.WEEKLY_MISSIONS.length >= 10);
    assert.ok(Config.UNLOCKABLES.length >= 15);
    const firstLevel = Config.levelFromXp(0);
    assert.equal(firstLevel.level, 1);
    assert.equal(firstLevel.currentLevelXp, 0);
    assert.equal(firstLevel.nextLevelXp, 100);
    assert.equal(Config.levelFromXp(100).level, 2);
    assert.ok(Config.levelFromXp(100000).level > 2);
});

test('bot progression counts only the human winner and the matching opponent settings', async () => {
    const { Database, EventBus, Gamification, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const events = new EventBus(store);
    const player = await store.createPlayer('Bot challenger');
    const gamification = new Gamification(store, events);
    await gamification.init();
    const startsAt = new Date();
    startsAt.setHours(0, 0, 0, 0);
    const expiresAt = new Date(startsAt);
    expiresAt.setDate(expiresAt.getDate() + 1);
    await store.put('missions', {
        id: 'adaptive-bot-test', playerId: player.id, templateId: 'adaptive-bot-test',
        title: 'Bot', description: 'Versla een Adaptive bot', objective: 'adaptive_bot_wins',
        gameMode: 'x01', target: 1, progress: 0, period: 'daily',
        startsAt: startsAt.toISOString(), expiresAt: expiresAt.toISOString(),
        xpReward: 20, completedAt: null
    });
    async function play(opponent, won) {
        const { session } = await store.startSession('x01', opponent ? { opponent } : {},
            [player, { kind: 'ai', displayName: 'Bot' }]);
        const completed = await store.finishSession(session.id, 'completed', [
            { playerId: player.id, won }, { playerId: null, won: !won }
        ]);
        await events.dispatchPersisted(completed);
    }
    await play(null, true);
    await play({ type: 'bot', difficulty: 'custom', selection: 'custom' }, true);
    await play({ type: 'bot', difficulty: 'advanced', selection: 'adaptive' }, false);
    let achievement = (await store.list('achievementProgress'))
        .find(item => item.playerId === player.id && item.achievementId === 'advancedBotWins-1');
    assert.equal(achievement.unlockedAt, null);
    assert.equal((await store.get('missions', 'adaptive-bot-test')).progress, 0);
    await play({ type: 'bot', difficulty: 'advanced', selection: 'advanced' }, true);
    achievement = (await store.list('achievementProgress'))
        .find(item => item.playerId === player.id && item.achievementId === 'advancedBotWins-1');
    assert.ok(achievement.unlockedAt);
    assert.equal((await store.get('missions', 'adaptive-bot-test')).progress, 0);
    await play({ type: 'bot', difficulty: 'intermediate', selection: 'adaptive' }, true);
    assert.ok((await store.get('missions', 'adaptive-bot-test')).completedAt);
    store.close();
});

test('ghost achievements require the human to win a ghost match', async () => {
    const { Database, EventBus, Gamification, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const events = new EventBus(store);
    const player = await store.createPlayer('Ghost challenger');
    const gamification = new Gamification(store, events);
    await gamification.init();
    async function play(opponent, won) {
        const { session } = await store.startSession('x01', { opponent },
            [player, { kind: 'ai', displayName: 'Ghost' }]);
        const completed = await store.finishSession(session.id, 'completed', [
            { playerId: player.id, won }, { playerId: null, won: !won }
        ]);
        await events.dispatchPersisted(completed);
    }
    await play({ type: 'ghost' }, false);
    await play({ type: 'bot', difficulty: 'advanced' }, true);
    let achievement = (await store.list('achievementProgress'))
        .find(item => item.playerId === player.id && item.achievementId === 'ghostWins-1');
    assert.equal(achievement.unlockedAt, null);
    await play({ type: 'ghost' }, true);
    achievement = (await store.list('achievementProgress'))
        .find(item => item.playerId === player.id && item.achievementId === 'ghostWins-1');
    assert.ok(achievement.unlockedAt);
    store.close();
});

test("Bob's 27 records separate starting scores and continuation variants", async () => {
    const { Database, EventBus, Gamification, Backup, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const events = new EventBus(store);
    const player = await store.createPlayer('Bob');
    const gamification = new Gamification(store, events);
    await gamification.init();
    for (const [startingScore, continueBelowZero, score] of [
        [27, false, -2], [27, false, 10], [27, true, -40], [100, false, 200]
    ]) {
        const { session } = await store.startSession('pro-practice', { engineMode: 'bob' }, [player]);
        const completed = await store.finishSession(session.id, 'completed', [{
            playerId: player.id, mode: 'bob', startingScore, continueBelowZero, score,
            completedAllTargets: score === 10
        }], 'training.completed');
        await events.dispatchPersisted(completed);
        const achievement = (await store.list('achievementProgress'))
            .find(item => item.achievementId === 'bob27Completed-1' && item.playerId === player.id);
        if (score === -2) assert.equal(achievement.unlockedAt, null);
    }
    const records = (await store.list('personalRecords')).filter(record => record.recordKey.startsWith('bob27:'));
    assert.equal(records.length, 3);
    assert.equal(records.find(record => record.recordKey === 'bob27:27:stoppen').value, 10);
    assert.equal(records.find(record => record.recordKey === 'bob27:27:doorgaan').value, -40);
    assert.equal(records.find(record => record.recordKey === 'bob27:100:stoppen').value, 200);
    const achievement = (await store.list('achievementProgress'))
        .find(item => item.achievementId === 'bob27Completed-1' && item.playerId === player.id);
    assert.ok(achievement.unlockedAt);
    const snapshot = await store.exportData();
    assert.equal(Backup.validate(snapshot).version, 2);
    const negative = snapshot.data.personalRecords.find(record => record.value < 0);
    negative.recordKey = 'highestVisit';
    assert.throws(() => Backup.validate(snapshot), /ongeldig persoonlijk record/);
    store.close();
});

test('Around the Clock records the fewest darts only for completed comparable variants', async () => {
    const { Database, EventBus, Gamification, Backup, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const events = new EventBus(store);
    const player = await store.createPlayer('Clock');
    const gamification = new Gamification(store, events);
    await gamification.init();
    for (const [darts, targetType, completedAllTargets] of [
        [40, 'any', true], [30, 'any', true], [35, 'any', true],
        [20, 'any', false], [50, 'double', true]
    ]) {
        const { session } = await store.startSession('pro-practice', { engineMode: 'around-clock' }, [player]);
        const completed = await store.finishSession(session.id, 'completed', [{
            playerId: player.id, mode: 'around-clock', darts, targetType, completedAllTargets,
            requiredHits: 1, dartLimit: 0, minutes: 0, bullFinish: false
        }], 'training.completed');
        await events.dispatchPersisted(completed);
    }
    const records = (await store.list('personalRecords'))
        .filter(record => record.recordKey.startsWith('around-clock:'));
    assert.equal(records.length, 2);
    assert.equal(records.find(record => record.recordKey.includes(':any:')).value, 30);
    assert.equal(records.find(record => record.recordKey.includes(':double:')).value, 50);
    assert.equal(Backup.validate(await store.exportData()).version, 2);
    store.close();
});

test('Catch 40 records only complete standard exercises', async () => {
    const { Database, EventBus, Gamification, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const events = new EventBus(store);
    const player = await store.createPlayer('Catch');
    const gamification = new Gamification(store, events);
    await gamification.init();
    for (const [score, completedAllTargets] of [[10, true], [8, true], [30, false], [20, true]]) {
        const { session } = await store.startSession('pro-practice', { engineMode: 'catch-40' }, [player]);
        const completed = await store.finishSession(session.id, 'completed', [{
            playerId: player.id, mode: 'catch-40', score, completedAllTargets
        }], 'training.completed');
        await events.dispatchPersisted(completed);
    }
    const record = (await store.list('personalRecords')).find(item => item.recordKey === 'catch-40:standard');
    assert.equal(record.value, 20);
    store.close();
});

test('121 Challenge separates records by session rules', async () => {
    const { Database, EventBus, Gamification, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const events = new EventBus(store);
    const player = await store.createPlayer('Banker');
    const gamification = new Gamification(store, events);
    await gamification.init();
    for (const [dartLimit, score] of [[9, 125], [9, 122], [6, 124], [9, 0]]) {
        const { session } = await store.startSession('pro-practice', { engineMode: 'challenge-121' }, [player]);
        const completed = await store.finishSession(session.id, 'completed', [{
            playerId: player.id, mode: 'challenge-121', initialTarget: 121,
            maximumTarget: 170, maximumAttempts: 30, dartLimit, score
        }], 'training.completed');
        await events.dispatchPersisted(completed);
    }
    const records = (await store.list('personalRecords'))
        .filter(record => record.recordKey.startsWith('challenge-121:'));
    assert.equal(records.length, 2);
    assert.equal(records.find(record => record.recordKey === 'challenge-121:121:170:9:30').value, 125);
    assert.equal(records.find(record => record.recordKey === 'challenge-121:121:170:6:30').value, 124);
    store.close();
});

test('JDC Challenge records only completed exercises with the specified ruleset', async () => {
    const { Database, EventBus, Gamification, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const events = new EventBus(store);
    const player = await store.createPlayer('JDC');
    const gamification = new Gamification(store, events);
    await gamification.init();
    for (const [score, ruleset, completedAllStages] of [
        [500, 'jdc-shanghai-10-15-doubles-16-20-v1', true],
        [900, 'other-rules', true],
        [1000, 'jdc-shanghai-10-15-doubles-16-20-v1', false]
    ]) {
        const { session } = await store.startSession('pro-practice', { engineMode: 'jdc-challenge' }, [player]);
        const completed = await store.finishSession(session.id, 'completed', [{
            playerId: player.id, mode: 'jdc-challenge', score, ruleset, completedAllStages
        }], 'training.completed');
        await events.dispatchPersisted(completed);
    }
    const record = (await store.list('personalRecords')).find(item => item.recordKey === 'jdc-challenge:rules-v1');
    assert.equal(record.value, 500);
    store.close();
});

test('Scoring Challenge records separate dart counts and target variants', async () => {
    const { Database, EventBus, Gamification, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const events = new EventBus(store);
    const player = await store.createPlayer('Scorer');
    const gamification = new Gamification(store, events);
    await gamification.init();
    for (const [dartLimit, scoringTarget, score, completedAllDarts] of [
        [30, 'any', 500, true], [30, 'any', 400, true],
        [60, 'any', 800, true], [30, '20', 600, true], [30, 'any', 900, false]
    ]) {
        const { session } = await store.startSession('pro-practice', { engineMode: 'scoring-challenge' }, [player]);
        const completed = await store.finishSession(session.id, 'completed', [{
            playerId: player.id, mode: 'scoring-challenge', score, dartLimit, scoringTarget, completedAllDarts
        }], 'training.completed');
        await events.dispatchPersisted(completed);
    }
    const records = (await store.list('personalRecords'))
        .filter(record => record.recordKey.startsWith('scoring-challenge:'));
    assert.equal(records.length, 3);
    assert.equal(records.find(record => record.recordKey === 'scoring-challenge:30:any').value, 500);
    assert.equal(records.find(record => record.recordKey === 'scoring-challenge:60:any').value, 800);
    assert.equal(records.find(record => record.recordKey === 'scoring-challenge:30:20').value, 600);
    store.close();
});

test('Survival awards progression and keeps records separated by difficulty and lives', async () => {
    const { Database, EventBus, Gamification, Backup, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const events = new EventBus(store);
    const player = await store.createPlayer('Survivor');
    const gamification = new Gamification(store, events);
    await gamification.init();
    for (const [difficulty, startingLives, score] of [
        ['beginner', 5, 6], ['beginner', 5, 3], ['beginner', 3, 10], ['amateur', 4, 4]
    ]) {
        const { session } = await store.startSession('survival', { engineMode: 'survival' }, [player]);
        const completed = await store.finishSession(session.id, 'completed', [{
            playerId: player.id, mode: 'survival', difficulty, startingLives, lives: 0, score
        }], 'game.completed');
        await events.dispatchPersisted(completed);
    }
    const records = (await store.list('personalRecords'))
        .filter(record => record.recordKey.startsWith('survival:'));
    assert.equal(records.length, 3);
    assert.equal(records.find(record => record.recordKey === 'survival:v1:beginner:5').value, 6);
    assert.equal(records.find(record => record.recordKey === 'survival:v1:beginner:3').value, 10);
    const summaries = (await store.list('gamificationSessions')).filter(item => item.gameMode === 'survival');
    assert.equal(summaries.length, 4);
    assert.ok(summaries.every(item => item.isTraining === false));
    const achievement = (await store.list('achievementProgress'))
        .find(item => item.achievementId === 'survivalBest-5');
    assert.ok(achievement.unlockedAt);
    assert.equal(Backup.validate(await store.exportData()).version, 2);
    store.close();
});

test('Boss Battle rewards wins, separates records and leaves X01 wins unchanged', async () => {
    const { Database, EventBus, Gamification, Backup, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const events = new EventBus(store);
    const player = await store.createPlayer('Boss player');
    const gamification = new Gamification(store, events);
    await gamification.init();
    const startsAt = new Date();
    startsAt.setHours(0, 0, 0, 0);
    const expiresAt = new Date(startsAt);
    expiresAt.setDate(expiresAt.getDate() + 1);
    await store.put('missions', {
        id: 'boss-test', playerId: player.id, templateId: 'boss-test', title: 'Boss',
        description: 'Versla een baas', objective: 'boss_wins', gameMode: 'boss-battle',
        target: 1, progress: 0, period: 'daily', startsAt: startsAt.toISOString(),
        expiresAt: expiresAt.toISOString(), xpReward: 20, completedAt: null
    });
    const completionIds = [];
    for (const [bossId, difficulty, bossWon, darts] of [
        ['guardian', 'beginner', false, 12], ['guardian', 'beginner', true, 12],
        ['guardian', 'beginner', true, 9], ['guardian', 'advanced', true, 15],
        ['knight', 'beginner', true, 30]
    ]) {
        const { session } = await store.startSession('boss-battle', { engineMode: 'boss-battle' }, [player]);
        for (let index = 0; index < darts; index++) {
            await events.publish('dart.thrown', session.id, {
                actionId: `${session.id}-${index}`, playerId: player.id, label: 'S20', points: 20, order: index + 1
            });
        }
        const event = await store.finishSession(session.id, 'completed', [{
            playerId: player.id, mode: 'boss-battle', bossId, difficulty, bossWon, darts
        }], 'game.completed');
        completionIds.push(event.eventId);
        await events.dispatchPersisted(event);
    }
    const records = (await store.list('personalRecords')).filter(row => row.recordKey.startsWith('boss-battle:'));
    assert.equal(records.length, 3);
    assert.equal(records.find(row => row.recordKey === 'boss-battle:v1:guardian:beginner').value, 9);
    assert.ok((await store.get('missions', 'boss-test')).completedAt);
    assert.ok((await store.list('achievementProgress')).find(row => row.achievementId === 'bossesDefeated-1').unlockedAt);
    assert.ok((await store.list('gamificationSessions')).every(row => row.x01Wins === 0 && row.visitScoreTotal === 0));
    const transactions = (await store.list('xpTransactions')).filter(row => row.source === 'session-completion');
    assert.equal(transactions.find(row => row.sourceEventId === completionIds[0]).amount, 16);
    assert.equal(transactions.find(row => row.sourceEventId === completionIds[3]).amount, 20);
    assert.equal(Backup.validate(await store.exportData()).version, 2);
    store.close();
});

test('Tower Climb keeps comparable records and requires a single run to reach a mission floor', async () => {
    const { Database, EventBus, Gamification, Backup, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const events = new EventBus(store);
    const player = await store.createPlayer('Climber');
    const gamification = new Gamification(store, events);
    await gamification.init();
    const startsAt = new Date();
    startsAt.setHours(0, 0, 0, 0);
    const expiresAt = new Date(startsAt);
    expiresAt.setDate(expiresAt.getDate() + 1);
    await store.put('missions', {
        id: 'tower-test', playerId: player.id, templateId: 'tower-test', title: 'Toren',
        description: 'Bereik verdieping 10', objective: 'tower_floor', gameMode: 'tower-climb',
        threshold: 10, target: 1, progress: 0, period: 'daily', startsAt: startsAt.toISOString(),
        expiresAt: expiresAt.toISOString(), xpReward: 20, completedAt: null
    });
    const completions = [];
    for (const [difficulty, floorLimit, highestFloor] of [
        ['beginner', 0, 5], ['beginner', 0, 6], ['beginner', 0, 10],
        ['beginner', 10, 9], ['amateur', 0, 8]
    ]) {
        const { session } = await store.startSession('tower-climb', { engineMode: 'tower-climb' }, [player]);
        for (let index = 0; index < 3; index++) {
            await events.publish('dart.thrown', session.id, {
                actionId: `${session.id}-${index}`, playerId: player.id, label: 'S20', points: 20, order: index + 1
            });
        }
        const event = await store.finishSession(session.id, 'completed', [{
            playerId: player.id, mode: 'tower-climb', difficulty, floorLimit, highestFloor,
            completedFloors: highestFloor - 1, failedChallenges: 1, darts: 3
        }], 'game.completed');
        completions.push(event.eventId);
        await events.dispatchPersisted(event);
        if (highestFloor < 10 && completions.length <= 2) {
            assert.equal((await store.get('missions', 'tower-test')).progress, 0);
        }
    }
    const records = (await store.list('personalRecords')).filter(row => row.recordKey.startsWith('tower-climb:'));
    assert.equal(records.length, 3);
    assert.equal(records.find(row => row.recordKey === 'tower-climb:v1:beginner:0').value, 10);
    assert.ok((await store.get('missions', 'tower-test')).completedAt);
    assert.ok((await store.list('achievementProgress')).find(row => row.achievementId === 'towerBestFloor-10').unlockedAt);
    const transactions = (await store.list('xpTransactions')).filter(row => row.source === 'session-completion');
    assert.equal(transactions.find(row => row.sourceEventId === completions[0]).amount, 4);
    assert.ok((await store.list('gamificationSessions')).every(row => row.visitScoreTotal === 0 && row.x01Wins === 0));
    assert.equal(Backup.validate(await store.exportData()).version, 2);
    store.close();
});

test('Combo Rush records, achievements and missions use completed comparable sessions', async () => {
    const { Database, EventBus, Gamification, Backup, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const events = new EventBus(store);
    const player = await store.createPlayer('Combo player');
    const gamification = new Gamification(store, events);
    await gamification.init();
    const startsAt = new Date();
    startsAt.setHours(0, 0, 0, 0);
    const expiresAt = new Date(startsAt);
    expiresAt.setDate(expiresAt.getDate() + 1);
    await store.put('missions', {
        id: 'combo-test', playerId: player.id, templateId: 'combo-test', title: 'Combo',
        description: 'Voltooi Combo Rush', objective: 'game_sessions', gameMode: 'combo-rush',
        target: 1, progress: 0, period: 'daily', startsAt: startsAt.toISOString(),
        expiresAt: expiresAt.toISOString(), xpReward: 20, completedAt: null
    });
    let firstEventId;
    for (const [difficulty, roundLimit, score, highestMultiplier] of [
        ['beginner', 10, 2000, 5], ['beginner', 10, 1500, 3],
        ['beginner', 20, 4000, 5], ['amateur', 10, 1000, 3]
    ]) {
        const { session } = await store.startSession('combo-rush', { engineMode: 'combo-rush' }, [player]);
        for (let index = 0; index < roundLimit; index++) {
            await events.publish('dart.thrown', session.id, {
                actionId: `${session.id}-${index}`, playerId: player.id, label: 'S20', points: 20, order: index + 1
            });
        }
        const event = await store.finishSession(session.id, 'completed', [{
            playerId: player.id, mode: 'combo-rush', difficulty, roundLimit, completedRounds: roundLimit,
            score, highestMultiplier, darts: roundLimit
        }], 'game.completed');
        if (!firstEventId) firstEventId = event.eventId;
        await events.dispatchPersisted(event);
    }
    const records = (await store.list('personalRecords')).filter(row => row.recordKey.startsWith('combo-rush:'));
    assert.equal(records.length, 3);
    assert.equal(records.find(row => row.recordKey === 'combo-rush:v1:beginner:10').value, 2000);
    assert.ok((await store.get('missions', 'combo-test')).completedAt);
    assert.ok((await store.list('achievementProgress')).find(row => row.achievementId === 'comboBestMultiplier-5').unlockedAt);
    const transactions = (await store.list('xpTransactions')).filter(row => row.source === 'session-completion');
    assert.equal(transactions.find(row => row.sourceEventId === firstEventId).amount, 14);
    assert.ok((await store.list('gamificationSessions')).every(row => row.visitScoreTotal === 0 && row.x01Wins === 0));
    assert.equal(Backup.validate(await store.exportData()).version, 2);
    store.close();
});

test('Sniper progression uses completed variants and actual recorded darts', async () => {
    const { Database, EventBus, Gamification, Backup, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const events = new EventBus(store);
    const player = await store.createPlayer('Sniper');
    const gamification = new Gamification(store, events);
    await gamification.init();
    const startsAt = new Date();
    startsAt.setHours(0, 0, 0, 0);
    const expiresAt = new Date(startsAt);
    expiresAt.setDate(expiresAt.getDate() + 1);
    await store.put('missions', {
        id: 'sniper-test', playerId: player.id, templateId: 'sniper-test', title: 'Sniper',
        description: 'Voltooi Sniper', objective: 'game_sessions', gameMode: 'sniper',
        target: 1, progress: 0, period: 'daily', startsAt: startsAt.toISOString(),
        expiresAt: expiresAt.toISOString(), xpReward: 20, completedAt: null
    });
    let firstEvent;
    for (const [difficulty, targetLimit, hits, darts, dartLimit] of [
        ['beginner', 10, 10, 12, 3], ['beginner', 10, 10, 10, 3],
        ['beginner', 20, 15, 25, 3], ['professional', 10, 8, 10, 1]
    ]) {
        const { session } = await store.startSession('sniper', { engineMode: 'sniper' }, [player]);
        for (let index = 0; index < darts; index++) {
            await events.publish('dart.thrown', session.id, {
                actionId: `${session.id}-${index}`, playerId: player.id, label: 'S20', points: 20, order: index + 1
            });
        }
        const event = await store.finishSession(session.id, 'completed', [{
            playerId: player.id, mode: 'sniper', difficulty, targetLimit,
            completedTargets: targetLimit, successfulTargets: hits, dartLimit, darts, score: hits * 100
        }], 'game.completed');
        if (!firstEvent) firstEvent = event;
        await events.dispatchPersisted(event);
        if (event.eventId === firstEvent.eventId) {
            const achievement = (await store.list('achievementProgress'))
                .find(row => row.achievementId === 'sniperPerfectSessions-1');
            assert.equal(achievement.unlockedAt, null);
        }
    }
    await events.dispatchPersisted(firstEvent);
    const { session: abandoned } = await store.startSession('sniper', {}, [player]);
    await store.finishSession(abandoned.id, 'abandoned', [{
        playerId: player.id, mode: 'sniper', difficulty: 'beginner', targetLimit: 10,
        completedTargets: 10, successfulTargets: 10, dartLimit: 3, darts: 10, score: 1000
    }], 'game.abandoned');
    const records = (await store.list('personalRecords')).filter(row => row.recordKey.startsWith('sniper:'));
    assert.equal(records.length, 3);
    assert.equal(records.find(row => row.recordKey === 'sniper:v1:beginner:10').value, 1000);
    assert.ok((await store.get('missions', 'sniper-test')).completedAt);
    assert.ok((await store.list('achievementProgress')).find(row => row.achievementId === 'sniperPerfectSessions-1').unlockedAt);
    const transactions = (await store.list('xpTransactions')).filter(row => row.source === 'session-completion');
    assert.equal(transactions.length, 4);
    assert.equal(transactions.find(row => row.sourceEventId === firstEvent.eventId).amount, 16);
    const summaries = await store.list('gamificationSessions');
    assert.equal(summaries.length, 4);
    assert.ok(summaries.every(row => row.visitScoreTotal === 0 && row.x01Wins === 0));
    assert.equal(Backup.validate(await store.exportData()).version, 2);
    store.close();
});

test('Capture the Board keeps progression and X01 wins separate for both players', async () => {
    const { Database, EventBus, Gamification, Backup, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const events = new EventBus(store);
    const players = [await store.createPlayer('Captain'), await store.createPlayer('Challenger')];
    const gamification = new Gamification(store, events);
    await gamification.init();
    const startsAt = new Date();
    startsAt.setHours(0, 0, 0, 0);
    const expiresAt = new Date(startsAt);
    expiresAt.setDate(expiresAt.getDate() + 1);
    await store.put('missions', {
        id: 'capture-test', playerId: players[1].id, templateId: 'capture-test', title: 'Capture',
        description: 'Voltooi Capture the Board', objective: 'game_sessions', gameMode: 'capture-board',
        target: 1, progress: 0, period: 'daily', startsAt: startsAt.toISOString(),
        expiresAt: expiresAt.toISOString(), xpReward: 20, completedAt: null
    });
    const { session } = await store.startSession('capture-board', {}, players);
    for (const [index, player] of players.entries()) {
        for (let dart = 0; dart < 3 + index; dart++) {
            await events.publish('dart.thrown', session.id, {
                actionId: `${session.id}-${index}-${dart}`, playerId: player.id,
                label: 'S20', points: 20, order: 1 + dart
            });
        }
    }
    const event = await store.finishSession(session.id, 'completed', players.map((player, index) => ({
        playerId: player.id, mode: 'capture-board', threshold: 3, ending: 'rounds',
        roundLimit: 5, targetLimit: null, score: index === 0 ? 2 : 1,
        won: index === 0, rank: index === 0 ? 1 : 2
    })), 'game.completed');
    await events.dispatchPersisted(event);
    await events.dispatchPersisted(event);
    const summaries = (await store.list('gamificationSessions')).filter(row => row.sessionId === session.id);
    assert.equal(summaries.length, 2);
    assert.deepEqual(summaries.map(row => row.knownDarts).sort(), [3, 4]);
    assert.ok(summaries.every(row => row.x01Wins === 0 && row.visitScoreTotal === 0));
    const records = (await store.list('personalRecords')).filter(row => row.recordKey.startsWith('capture-board:'));
    assert.equal(records.length, 2);
    assert.equal(records.find(row => row.playerId === players[0].id).value, 2);
    const achievements = await store.list('achievementProgress');
    assert.ok(achievements.find(row => row.playerId === players[0].id && row.achievementId === 'captureBoardWins-1').unlockedAt);
    assert.equal(achievements.find(row => row.playerId === players[1].id && row.achievementId === 'captureBoardWins-1').unlockedAt, null);
    assert.ok((await store.get('missions', 'capture-test')).completedAt);
    const transactions = (await store.list('xpTransactions')).filter(row => row.source === 'session-completion');
    assert.deepEqual(transactions.map(row => row.amount).sort(), [4, 6]);
    assert.equal(Backup.validate(await store.exportData()).version, 2);
    store.close();
});

test('Treasure Hunt awards separate records and achievements for complete searches', async () => {
    const { Database, EventBus, Gamification, Backup, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const events = new EventBus(store);
    const player = await store.createPlayer('Explorer');
    const gamification = new Gamification(store, events);
    await gamification.init();
    for (const [difficulty, found, limit, score] of [
        ['beginner', 3, 4, 400], ['beginner', 4, 4, 600], ['amateur', 5, 5, 800]
    ]) {
        const { session } = await store.startSession('treasure-hunt', {}, [player]);
        for (let index = 0; index < 5; index++) {
            await events.publish('dart.thrown', session.id, {
                actionId: `${session.id}-${index}`, playerId: player.id, label: 'S20', points: 20, order: index + 1
            });
        }
        const event = await store.finishSession(session.id, 'completed', [{
            playerId: player.id, mode: 'treasure-hunt', difficulty, found,
            treasureLimit: limit, allFound: found === limit, score
        }], 'game.completed');
        await events.dispatchPersisted(event);
        if (found < limit) {
            const achievement = (await store.list('achievementProgress')).find(row => row.achievementId === 'treasureHuntClears-1');
            assert.equal(achievement.unlockedAt, null);
        }
    }
    const records = (await store.list('personalRecords')).filter(row => row.recordKey.startsWith('treasure-hunt:'));
    assert.equal(records.length, 2);
    assert.equal(records.find(row => row.recordKey === 'treasure-hunt:v1:beginner').value, 600);
    assert.ok((await store.list('achievementProgress')).find(row => row.achievementId === 'treasureHuntClears-1').unlockedAt);
    assert.ok((await store.list('gamificationSessions')).every(row => row.visitScoreTotal === 0 && row.x01Wins === 0));
    assert.equal(Backup.validate(await store.exportData()).version, 2);
    store.close();
});

test('Time Attack records compare only matching difficulties and durations', async () => {
    const { Database, EventBus, Gamification, Backup, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const events = new EventBus(store);
    const player = await store.createPlayer('Timer');
    const gamification = new Gamification(store, events);
    await gamification.init();
    for (const [difficulty, minutes, hits] of [
        ['beginner', 2, 5], ['beginner', 2, 3], ['beginner', 5, 6], ['amateur', 2, 7]
    ]) {
        const { session } = await store.startSession('time-attack', {}, [player]);
        for (let index = 0; index < hits; index++) {
            await events.publish('dart.thrown', session.id, {
                actionId: `${session.id}-${index}`, playerId: player.id, label: 'S20', points: 20, order: index + 1
            });
        }
        const event = await store.finishSession(session.id, 'completed', [{
            playerId: player.id, mode: 'time-attack', difficulty, minutes,
            completedTargets: hits, darts: hits, score: hits * 100
        }], 'game.completed');
        await events.dispatchPersisted(event);
    }
    const records = (await store.list('personalRecords')).filter(row => row.recordKey.startsWith('time-attack:'));
    assert.equal(records.length, 3);
    assert.equal(records.find(row => row.recordKey === 'time-attack:v1:beginner:2').value, 500);
    assert.ok((await store.list('achievementProgress')).find(row => row.achievementId === 'timeAttackBest-5').unlockedAt);
    assert.ok((await store.list('gamificationSessions')).every(row => row.visitScoreTotal === 0 && row.x01Wins === 0));
    assert.equal(Backup.validate(await store.exportData()).version, 2);
    store.close();
});

test('completed sessions award idempotent XP and count only recorded darts', async () => {
    const { Database, EventBus, Gamification, Domain, Backup, Config, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const events = new EventBus(store);
    const player = await store.createPlayer('Ana');
    const gamification = new Gamification(store, events);
    await gamification.init();

    const { session } = await store.startSession('x01', { startingScore: 301 }, [player]);
    const detailed = {
        id: Domain.newId(),
        sessionId: session.id,
        playerId: player.id,
        game: 'x01',
        detail: 'darts',
        scoreSource: 'recorded',
        visitPoints: 180,
        scoreBefore: 301,
        scoreAfter: 121,
        outcome: 'scored',
        dartsThrown: 3,
        darts: [
            { number: 20, multiplier: 3, points: 60 },
            { number: 20, multiplier: 3, points: 60 },
            { number: 20, multiplier: 3, points: 60 }
        ]
    };
    await store.recordVisit(detailed);
    await store.recordVisit({
        ...detailed,
        id: Domain.newId(),
        detail: 'visit',
        visitPoints: 60,
        scoreBefore: 121,
        scoreAfter: 61,
        dartsThrown: null,
        darts: []
    });
    const event = await store.finishSession(session.id, 'completed', [{
        playerId: player.id,
        score: 1,
        rank: 1,
        won: true
    }]);
    await events.dispatchPersisted(event);

    const state = await store.get('playerProgress', player.id);
    const sessionSummary = (await store.list('gamificationSessions'))[0];
    const achievementRows = (await store.list('achievementProgress'))
        .filter(item => item.playerId === player.id);
    assert.ok(state.totalXp > 0);
    assert.equal(sessionSummary.visitCount, 2);
    assert.equal(sessionSummary.knownDarts, 3);
    assert.equal(sessionSummary.triples, 3);
    assert.equal(sessionSummary.doubles, 0);
    assert.equal(achievementRows.find(item => item.achievementId === 'maximums-1').unlockedAt !== null, true);
    assert.equal((await store.list('missions')).filter(item => item.playerId === player.id).length, 6);
    assert.equal(state.level, Config.levelFromXp(state.totalXp).level);
    assert.ok((await store.list('unlockables')).some(item =>
        item.playerId === player.id && item.unlockableId === 'title-starter'));
    assert.ok((await store.list('events')).some(item => item.type === 'xp.awarded'));
    assert.ok((await store.list('progressionOutbox')).every(item => item.deliveredAt));
    assert.equal(Backup.validate(await store.exportData()).version, 2);

    const awardedXp = state.totalXp;
    assert.equal(await gamification.handleCompletion(event), false);
    assert.equal((await store.get('playerProgress', player.id)).totalXp, awardedXp);
    store.close();
});

test('mission progress accumulates across completed sessions before awarding its reward', async () => {
    const { Database, EventBus, Gamification, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const events = new EventBus(store);
    const player = await store.createPlayer('Sam');
    const gamification = new Gamification(store, events);
    await gamification.init();
    const startsAt = new Date();
    startsAt.setHours(0, 0, 0, 0);
    const expiresAt = new Date(startsAt);
    expiresAt.setDate(expiresAt.getDate() + 1);
    await store.put('missions', {
        id: 'test-mission',
        playerId: player.id,
        templateId: 'test-mission',
        title: 'Twee spellen',
        description: 'Voltooi twee spellen.',
        objective: 'complete_sessions',
        target: 2,
        progress: 0,
        period: 'daily',
        startsAt: startsAt.toISOString(),
        expiresAt: expiresAt.toISOString(),
        xpReward: 30,
        completedAt: null
    });

    for (let index = 0; index < 2; index++) {
        const { session } = await store.startSession('x01', {}, [player]);
        const event = await store.finishSession(session.id, 'completed', [{ playerId: player.id }]);
        await events.dispatchPersisted(event);
    }

    const mission = await store.get('missions', 'test-mission');
    assert.equal(mission.progress, 2);
    assert.ok(mission.completedAt);
    assert.ok((await store.list('xpTransactions')).some(item =>
        item.source === 'mission-completion' && item.playerId === player.id));
    store.close();
});

test('existing completed sessions do not receive retroactive progression', async () => {
    const { Database, EventBus, Gamification, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const events = new EventBus(store);
    const player = await store.createPlayer('Lee');
    const { session } = await store.startSession('half-it', {}, [player]);
    const oldCompletion = await store.finishSession(session.id, 'completed', [{
        playerId: player.id,
        score: 500,
        highscore: true
    }]);
    const gamification = new Gamification(store, events);
    await gamification.init();

    assert.equal((await store.get('playerProgress', player.id)).totalXp, 0);
    assert.equal((await store.get('processedGamificationEvents', oldCompletion.eventId)), null);
    store.close();
});

test('practice actions count actual throws and exclude undone darts', async () => {
    const { Database, EventBus, Gamification, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const events = new EventBus(store);
    const player = await store.createPlayer('Jo');
    const gamification = new Gamification(store, events);
    await gamification.init();
    const { session } = await store.startSession('pro-practice', {}, [player]);
    await events.publish('dart.thrown', session.id, {
        actionId: 'action-double',
        playerId: player.id,
        label: 'D20',
        points: 40,
        order: 1
    }, { eventId: 'test-dart-double' });
    await events.publish('dart.thrown', session.id, {
        actionId: 'action-undone',
        playerId: player.id,
        label: 'T20',
        points: 60,
        order: 2
    }, { eventId: 'test-dart-undone' });
    await events.publish('dart.corrected', session.id, {
        actionId: 'action-undone',
        action: 'undo'
    }, { eventId: 'test-dart-correction' });
    await events.publish('dart.thrown', session.id, {
        actionId: 'unknown-target-miss', playerId: player.id,
        label: null, points: null, onTarget: false, order: 2
    }, { eventId: 'test-unknown-target-miss' });
    const completion = await store.finishSession(session.id, 'completed', [{
        playerId: player.id,
        score: 0,
        mode: 'training'
    }], 'training.completed');
    await events.dispatchPersisted(completion);

    const summary = (await store.list('gamificationSessions'))[0];
    assert.equal(summary.knownDarts, 2);
    assert.equal(summary.doubles, 1);
    assert.equal(summary.triples, 0);
    store.close();
});

test('correcting a completed visit updates records without revoking earned XP', async () => {
    const { Database, EventBus, Gamification, Domain, indexedDB } = createHarness();
    const store = await Database.Store.open({ indexedDB, storage: memoryStorage() });
    const events = new EventBus(store);
    const player = await store.createPlayer('Bo');
    const gamification = new Gamification(store, events);
    await gamification.init();
    const { session } = await store.startSession('x01', {}, [player]);
    const visit = {
        id: Domain.newId(),
        sessionId: session.id,
        playerId: player.id,
        game: 'x01',
        detail: 'darts',
        scoreSource: 'recorded',
        visitPoints: 180,
        scoreBefore: 301,
        scoreAfter: 121,
        outcome: 'scored',
        dartsThrown: 3,
        darts: [
            { number: 20, multiplier: 3, points: 60 },
            { number: 20, multiplier: 3, points: 60 },
            { number: 20, multiplier: 3, points: 60 }
        ]
    };
    await store.recordVisit(visit);
    const completed = await store.finishSession(session.id, 'completed', [{ playerId: player.id }]);
    await events.dispatchPersisted(completed);
    const xpBefore = (await store.get('playerProgress', player.id)).totalXp;

    const correction = await store.correctVisit({
        ...visit,
        detail: 'visit',
        visitPoints: 60,
        dartsThrown: null,
        darts: []
    });
    await events.dispatchPersisted(correction);

    const bestVisit = (await store.list('personalRecords'))
        .find(record => record.playerId === player.id && record.recordKey === 'highestVisit');
    const sessionSummary = (await store.list('gamificationSessions'))
        .find(record => record.playerId === player.id);
    assert.equal(bestVisit.value, 60);
    assert.equal(sessionSummary.triples, 0);
    assert.equal((await store.get('playerProgress', player.id)).totalXp, xpBefore);
    store.close();
});

