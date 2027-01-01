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

function uiController() {
    class Element {
        constructor(tag) {
            this.tagName = tag;
            this.children = [];
            this.className = '';
            this.style = { setProperty() {} };
            this.classList = { add: name => { this.className += ` ${name}`; } };
        }
        append(...children) { this.children.push(...children); }
        appendChild(child) { this.children.push(child); return child; }
        setAttribute() {}
    }
    const context = vm.createContext({ document: { createElement: tag => new Element(tag) }, DartLabCareer: career });
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'www', 'js', 'career-ui.js'), 'utf8'), context);
    return new (vm.runInContext('DartLabCareerController', context))({});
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

test('career standings accumulate actual scored points and darts, without inventing legacy data', () => {
    let state = career.create('p', 'short', 42);
    state.pendingSessionId = 'match';
    const human = { points: 90, darts: 6, complete: false };
    const opponent = { points: 180, darts: 9, complete: true };
    state = career.applyResult(state, 'match', 2, 1, human, opponent);
    const played = state.league[0].find(match => match.home === career.HUMAN || match.away === career.HUMAN);
    const humanRow = career.standings(state).find(row => row.id === career.HUMAN);
    const rivalId = played.home === career.HUMAN ? played.away : played.home;
    const rivalRow = career.standings(state).find(row => row.id === rivalId);
    assert.equal(humanRow.scoredPoints, 90);
    assert.equal(humanRow.darts, 6);
    assert.equal(humanRow.averageComplete, false);
    assert.equal(rivalRow.scoredPoints, 180);
    assert.equal(rivalRow.darts, 9);
    assert.equal(rivalRow.averageComplete, true);
    const simulated = state.league[0].find(match => match !== played);
    assert.ok(simulated.homeStats.darts > 0 && simulated.awayStats.darts > 0);
    assert.equal(simulated.homeStats.complete, true);

    state.pendingSessionId = 'legacy';
    state = career.applyResult(state, 'legacy', 1, 2);
    const afterLegacy = career.standings(state).find(row => row.id === career.HUMAN);
    assert.equal(afterLegacy.darts, 6);
    assert.equal(afterLegacy.averageComplete, false);
    state.pendingSessionId = 'invalid';
    assert.throws(() => career.applyResult(state, 'invalid', 2, 0,
        { points: 5, darts: 0, complete: true }), /ongeldig/);
});

test('tournament brackets preserve actual winner pairings and show unknown future rounds', () => {
    const controller = uiController();
    const player = { displayName: 'Ana' };
    for (const length of ['short', 'long']) {
        let state = career.create('p', length, 42);
        for (let round = 0; round < career.SEASONS[length].leagueRounds; round++) state = complete(state, true);
        const columns = panel => panel.children[2].children[0].children;
        const cards = column => column.children[1].children.map(slot => slot.children[0]);
        const pending = columns(controller.renderTournament(state, player));
        assert.ok(cards(pending[1]).every(card => card.children[0].children[0].textContent === 'Nog te bepalen'));
        while (state.phase !== 'season-complete') state = complete(state, true);
        const finished = columns(controller.renderTournament(state, player));
        for (let round = 0; round < finished.length - 1; round++) {
            const previous = cards(finished[round]);
            const next = cards(finished[round + 1]);
            const winner = card => {
                const rows = card.children;
                return rows[Number(rows[0].children[2].textContent) > Number(rows[1].children[2].textContent) ? 0 : 1]
                    .children[0].textContent;
            };
            next.forEach((card, index) => {
                assert.deepEqual(card.children.map(row => row.children[0].textContent),
                    [winner(previous[index * 2]), winner(previous[index * 2 + 1])]);
            });
        }
    }
    assert.equal(controller.average({ points: 90, darts: 6, complete: false }), '45.0*');
    assert.equal(controller.average(null), '—');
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

test('career bots approach their targets in actual league and tournament matches', () => {
    for (let tier = 0; tier < career.TIERS.length; tier++) {
        const totals = Array.from({ length: 6 }, () => ({ points: 0, darts: 0, matches: 0 }));
        for (let seed = 521; seed <= 640; seed++) {
            let state = career.create('player', 'short', seed);
            state.tier = tier;
            for (let round = 0; round < 3; round++) state = complete(state, true);
            const matches = [...state.league.flat(), ...state.tournament.rounds[0]];
            for (const match of matches) {
                if (match.home === career.HUMAN || match.away === career.HUMAN) continue;
                for (const side of ['home', 'away']) {
                    const index = career.opponent(match[side]).index;
                    if (index >= totals.length) continue;
                    const stats = match[`${side}Stats`];
                    totals[index].points += stats.points;
                    totals[index].darts += stats.darts;
                    totals[index].matches++;
                }
            }
        }
        let scored = 0;
        let darts = 0;
        let expected = 0;
        totals.forEach((stats, index) => {
            const target = career.opponentConfig(tier, index).targetAverage;
            const average = 3 * stats.points / stats.darts;
            assert.ok(stats.matches >= 360);
            assert.ok(Math.abs(average - target) < 3.5,
                `${career.TIERS[tier].name}, speler ${index}: ${average.toFixed(1)} vs ${target}`);
            scored += stats.points;
            darts += stats.darts;
            expected += target * stats.darts;
        });
        const average = 3 * scored / darts;
        const target = expected / darts;
        assert.ok(Math.abs(average - target) < 1.5,
            `${career.TIERS[tier].name}: ${average.toFixed(1)} vs ${target.toFixed(1)}`);
    }
});

test('a Pub League bot can still throw an occasional 180', () => {
    const values = [0.5, 0, 0, 0];
    const result = bots.visit(301, career.opponentConfig(0, 1), () => values.shift());
    assert.equal(result.points, 180);
});

test('stronger career bots hit the aimed triple more and its neighbors less', () => {
    function sample(tier) {
        const config = career.opponentConfig(tier, 0);
        let seed = 1234;
        const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
        const counts = { target: 0, neighbors: 0 };
        for (let visit = 0; visit < 10000; visit++) {
            const label = bots.visit(301, config, random).darts[0].label;
            if (label === 'T20') counts.target++;
            if (['S1', 'S5', 'T1', 'T5'].includes(label)) counts.neighbors++;
        }
        return counts;
    }
    const pub = sample(0);
    const world = sample(5);
    assert.ok(world.target > pub.target);
    assert.ok(world.neighbors < pub.neighbors);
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
        { playerId: player.id, legs: 2, won: true, careerStats: { points: 301, darts: 21, complete: true } },
        { playerId: null, legs: 1, won: false, careerStats: { points: 250, darts: 18, complete: true } }
    ]);
    const controller = new Controller(store);
    const [first, retry] = await Promise.all([
        controller.reconcile(player.id), controller.reconcile(player.id)
    ]);
    assert.equal(first.history.length, 1);
    const recoveredMatch = first.league[0].find(match => match.home === career.HUMAN || match.away === career.HUMAN);
    assert.equal((recoveredMatch.home === career.HUMAN ? recoveredMatch.homeStats : recoveredMatch.awayStats).points, 301);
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
