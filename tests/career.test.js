const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { IDBFactory } = require('fake-indexeddb');
const { webcrypto } = require('node:crypto');
const career = require('../www/js/career');
const bots = require('../www/js/x01-bot');

function complete(state, won) {
    const pending = { ...state, pendingSessionId: `session-${state.nextMatchId}` };
    return career.applyResult(pending, pending.pendingSessionId, won ? 2 : 1, won ? 1 : 2);
}

test('season presets play the selected league and a complete knockout tournament', () => {
    for (const [length, rules] of Object.entries(career.SEASONS)) {
        let state = career.create('player-id', length, 42);
        for (let round = 0; round < rules.leagueRounds; round++) state = complete(state, true);
        assert.equal(state.phase, 'tournament');
        assert.equal(state.tournament.rounds[0].length, rules.tournamentPlayers / 2);
        while (state.phase !== 'season-complete') state = complete(state, true);
        assert.equal(state.tournament.winner, career.HUMAN);
        assert.ok(state.trophies.some(trophy => trophy.type === 'tournament'));
        assert.equal(state.history.filter(entry => entry.type === 'match').length,
            rules.leagueRounds + Math.log2(rules.tournamentPlayers));
        assert.equal(state.nextMatchId, null);
        assert.ok(state.league.flat().every(match => match.homeLegs !== null));
        assert.ok(state.tournament.rounds.flat().every(match => match.homeLegs !== null));
        assert.equal(career.nextSeason(state).tier, 1);
        assert.equal(career.nextSeason(state, 'long').league.length, 10);
    }
});

test('loss ends tournament participation, simulates a winner and never pays a result twice', () => {
    let state = career.create('p', 'short', 7);
    for (let round = 0; round < 3; round++) state = complete(state, false);
    const pending = { ...state, pendingSessionId: 'session' };
    state = career.applyResult(pending, 'session', 0, 2);
    assert.equal(state.phase, 'season-complete');
    assert.notEqual(state.tournament.winner, career.HUMAN);
    assert.equal(state.history.filter(entry => entry.type === 'match').length, 4);
    assert.throws(() => career.applyResult(state, 'session', 0, 2), /geldige uitslag/);
    assert.equal(career.nextSeason(state).tier, 0);
    assert.deepEqual(complete(career.create('p', 'short', 7), false),
        complete(career.create('p', 'short', 7), false));
});

test('opponents have distinct valid scoring and double profiles at each tier', () => {
    for (let tier = 0; tier < career.TIERS.length; tier++) {
        const configurations = Array.from({ length: 15 }, (_, index) => career.opponentConfig(tier, index));
        configurations.forEach(config => assert.doesNotThrow(() => bots.validate(config)));
        assert.equal(new Set(configurations.map(config => config.targetAverage)).size, 15);
        assert.ok(new Set(configurations.map(config => config.doubleAccuracy.toFixed(3))).size >= 10);
        assert.ok(new Set(configurations.map(config => config.preferredDoubles[0])).size > 1);
    }
});

test('representative bots produce averages in their indicative tour ranges', () => {
    const ranges = [[25, 40], [40, 50], [50, 60], [60, 75], [75, 90], [90, 120]];
    ranges.forEach(([minimum, maximum], tier) => {
        let seed = 121;
        const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
        const config = career.opponentConfig(tier, 1);
        let darts = 0;
        let points = 0;
        for (let leg = 0; leg < 300; leg++) {
            let remaining = career.TIERS[tier].score;
            let finished = false;
            for (let turn = 0; turn < 1000; turn++) {
                const visit = bots.visit(remaining, config, random);
                darts += visit.darts.length;
                if (visit.outcome !== 'bust') points += remaining - visit.remaining;
                remaining = visit.remaining;
                if (visit.outcome === 'checkout') {
                    finished = true;
                    break;
                }
            }
            assert.equal(finished, true);
        }
        const average = points * 3 / darts;
        assert.ok(average >= minimum && average <= maximum,
            `${career.TIERS[tier].name}: ${average.toFixed(1)} outside ${minimum}–${maximum}`);
    });
});

test('career session reservation and crash recovery are atomic and profile-isolated', async () => {
    const context = vm.createContext({ console, crypto: webcrypto, structuredClone, window: {},
        Date, Uint8Array, Map, Set, Promise, DartLabCareer: career });
    for (const file of ['domain.js', 'database.js', 'career-ui.js']) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'www', 'js', file), 'utf8'), context);
    }
    const Database = vm.runInContext('DartLabDatabase', context);
    const Controller = vm.runInContext('DartLabCareerController', context);
    const store = await Database.Store.open({ indexedDB: new IDBFactory(),
        storage: { getItem() { return null; }, setItem() {}, removeItem() {} } });
    const player = await store.createPlayer('Ana');
    const other = await store.createPlayer('Bo');
    const state = career.create(player.id, 'short', 12);
    const otherState = career.create(other.id, 'long', 13);
    assert.equal(await store.saveCareer(state, null), true);
    assert.equal(await store.saveCareer(otherState, null), true);
    assert.equal(await store.saveCareer(state, null), false);
    const metadata = { career: { playerId: player.id, matchId: state.nextMatchId, revision: 0 } };
    const participants = [player, { kind: 'ai', displayName: 'Bot' }];
    const attempts = await Promise.allSettled([
        store.startSession('x01', metadata, participants),
        store.startSession('x01', metadata, participants)
    ]);
    assert.equal(attempts.filter(result => result.status === 'fulfilled').length, 1);
    const session = attempts.find(result => result.status === 'fulfilled').value.session;
    assert.equal((await store.list('gameSessions')).length, 1);
    assert.equal((await store.get('settings', `career:${player.id}`)).value.pendingSessionId, session.id);
    await store.finishSession(session.id, 'completed', [
        { playerId: player.id, legs: 2, won: true },
        { playerId: null, legs: 1, won: false }
    ]);
    const controller = new Controller(store);
    const [first, retry] = await Promise.all([
        controller.reconcile(player.id), controller.reconcile(player.id)
    ]);
    assert.equal(first.history.length, 1);
    assert.equal(retry.history.length, 1);
    assert.equal((await controller.reconcile(player.id)).rankingPoints, 10);
    assert.equal((await store.get('settings', `career:${other.id}`)).value.history.length, 0);
    assert.equal((await store.list('visits')).length, 0);
    const backup = await store.exportData();
    assert.ok(backup.data.settings.some(item => item.key === `career:${player.id}`));

    const pending = await store.startSession('x01', { career: {
        playerId: player.id, matchId: first.nextMatchId, revision: first.revision
    } }, participants);
    await store.finishSession(pending.session.id, 'abandoned', [], 'game.abandoned');
    const recovered = await controller.reconcile(player.id);
    assert.equal(recovered.pendingSessionId, null);
    assert.equal(recovered.nextMatchId, first.nextMatchId);
    assert.equal(recovered.history.length, 1);
    await store.deletePlayer(player.id);
    assert.equal(await store.get('settings', `career:${player.id}`), null);
    assert.ok(await store.get('settings', `career:${other.id}`));
    store.close();
});
