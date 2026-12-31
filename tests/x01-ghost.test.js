const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Ghost = require('../www/js/x01-ghost');

function fixture() {
    const sessions = [{ id: 'session', gameMode: 'x01', status: 'completed', metadata: { startingScore: 301 } }];
    const sets = [{ id: 'set', sessionId: 'session', number: 1 }];
    const legs = [{
        id: 'leg', sessionId: 'session', setId: 'set', number: 1,
        status: 'completed', winnerPlayerId: 'player', completedAt: '2026-01-01T10:01:00.000Z'
    }];
    const common = {
        sessionId: 'session', playerId: 'player', game: 'x01', set: 1, leg: 1,
        scoreSource: 'recorded'
    };
    const visits = [
        { ...common, recordedAt: '2026-01-01T10:00:01.000Z', scoreBefore: 301,
            scoreAfter: 121, visitPoints: 180, outcome: 'scored', detail: 'visit', darts: [] },
        { ...common, recordedAt: '2026-01-01T10:00:02.000Z', scoreBefore: 121,
            scoreAfter: 121, visitPoints: 180, outcome: 'bust', detail: 'visit', darts: [] },
        { ...common, recordedAt: '2026-01-01T10:00:03.000Z', scoreBefore: 121,
            scoreAfter: 40, visitPoints: 81, outcome: 'scored', detail: 'visit', darts: [] },
        { ...common, recordedAt: '2026-01-01T10:00:04.000Z', scoreBefore: 40,
            scoreAfter: 0, visitPoints: 40, outcome: 'checkout', detail: 'darts',
            darts: [{ position: 1, label: 'D20', points: 40, isDouble: true }] }
    ];
    return { playerId: 'player', startingScore: 301, sessions, sets, legs, visits };
}

test('eligible winning legs replay recorded visits in order without inventing darts', () => {
    const data = fixture();
    data.visits.reverse();
    const candidates = Ghost.findCandidates(data);
    assert.equal(candidates.length, 1);
    assert.deepEqual(candidates[0].visits.map(visit => visit.visitPoints), [180, 180, 81, 40]);
    assert.deepEqual(candidates[0].visits.slice(0, 3).map(visit => visit.darts.length), [0, 0, 0]);
    assert.equal(candidates[0].visits[3].darts[0].label, 'D20');
    assert.equal(Ghost.findCandidates({ ...data, playerId: 'other' }).length, 0);
    assert.equal(Ghost.findCandidates({ ...data, startingScore: 501 }).length, 0);
    data.sessions[0].status = 'abandoned';
    assert.equal(Ghost.findCandidates(data).length, 0);
});

test('incomplete, ambiguous and inconsistent legs are excluded', () => {
    const missing = fixture();
    missing.visits.pop();
    assert.equal(Ghost.findCandidates(missing).length, 0);
    const tied = fixture();
    tied.visits[1].recordedAt = tied.visits[0].recordedAt;
    assert.equal(Ghost.findCandidates(tied).length, 0);
    const corrupted = fixture();
    corrupted.visits[3].darts[0].isDouble = false;
    assert.equal(Ghost.findCandidates(corrupted).length, 0);
    const gap = fixture();
    gap.visits[2].scoreAfter = 41;
    assert.equal(Ghost.findCandidates(gap).length, 0);
    const erased = fixture();
    erased.visits[2].voided = true;
    assert.equal(Ghost.findCandidates(erased).length, 0);
    const impossible = fixture();
    impossible.visits[0].visitPoints = 179;
    impossible.visits[0].scoreAfter = 122;
    impossible.visits[1].scoreBefore = 122;
    impossible.visits[1].scoreAfter = 122;
    impossible.visits[2].scoreBefore = 122;
    impossible.visits[2].visitPoints = 82;
    assert.equal(Ghost.findCandidates(impossible).length, 0);
    assert.equal(Ghost.validateVisits(301, [
        { scoreBefore: 301, scoreAfter: 180, visitPoints: 121, outcome: 'scored', detail: 'visit', darts: [] },
        { scoreBefore: 180, scoreAfter: 0, visitPoints: 180, outcome: 'checkout', detail: 'visit', darts: [] }
    ]), false);
    assert.equal(Ghost.validatePlayback({}, 301, 301), false);
});

test('scoreboard does not suggest unrecorded checkout darts for the ghost', () => {
    const elements = new Map();
    const document = {
        getElementById(id) {
            if (!elements.has(id)) elements.set(id, {
                textContent: 'old hint',
                setAttribute() {},
                classList: { toggle() {}, add() {}, remove() {} }
            });
            return elements.get(id);
        }
    };
    const context = { document, window: {} };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'www', 'js', 'x01.js'), 'utf8'), context);
    const game = new context.window.X01Game();
    game.players = [
        { name: 'Human', remaining: 121, legs: 0, sets: 0 },
        { name: 'Ghost', kind: 'ghost', remaining: 121, legs: 0, sets: 0 }
    ];
    const hints = [];
    game.renderCheckout = index => { hints.push(index); };
    game.renderInput = () => {};
    game.renderMatch();
    assert.deepEqual(hints, [0]);
    assert.equal(elements.get('x01Checkout1').textContent, '');
});

test('resumed ghost replays the next recorded visit and never records it as human statistics', async () => {
    const candidate = Ghost.findCandidates(fixture())[0];
    const callbacks = new Map();
    let timerId = 0;
    let recorded = 0;
    const elements = new Map();
    const document = {
        getElementById(id) {
            if (!elements.has(id)) elements.set(id, {
                classList: {
                    contains: value => value === 'active',
                    add() {}, remove() {}
                }
            });
            return elements.get(id);
        }
    };
    const context = {
        document, window: { scrollTo() {} }, X01Ghost: Ghost,
        setTimeout(callback) { callbacks.set(++timerId, callback); return timerId; },
        clearTimeout(id) { callbacks.delete(id); },
        Statistics: { recordVisit() { recorded++; } },
        Caller: { score() {}, start() {} }, showToast() {}, console
    };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'www', 'js', 'x01.js'), 'utf8'), context);
    const game = new context.window.X01Game();
    game.renderMatch = () => {};
    game.showScreen = () => {};
    game.resetVisitInput = () => {};
    game.setInputMode = () => {};
    game.setStatus = () => {};
    game.persistCheckpoint = () => Promise.resolve(true);
    game.persistCompletedLeg = () => {};
    game.legsToWinSet = 1;
    game.setsToWinMatch = 1;
    const state = {
        players: [
            { name: 'Human', playerId: 'player', remaining: 301, legs: 0, sets: 0 },
            { name: 'Ghost', kind: 'ghost', playerId: null, remaining: 121, legs: 0, sets: 0,
                ghost: { ...candidate, cursor: 1 } }
        ],
        startingScore: 301, currentPlayerIndex: 1, format: { mode: 'firstTo', legs: 1, sets: 1 },
        finished: false, legFinished: false, inputMode: 'manual', pendingManualScore: null,
        keyboardDarts: [null, null, null]
    };
    game.resume({ id: 'new-session' }, { state });
    assert.equal(game.isLocked, true);
    assert.equal(callbacks.size, 1);
    const callback = [...callbacks.values()][0];
    callbacks.clear();
    callback();
    await Promise.resolve();
    assert.equal(game.players[1].remaining, 121);
    assert.equal(game.players[1].ghost.cursor, 2);
    assert.equal(game.players[1].lastVisit, 'BUST (180)');
    assert.equal(game.currentPlayerIndex, 0);
    assert.equal(recorded, 0);
    game.currentPlayerIndex = 1;
    game.scheduleOpponentTurn();
    const next = [...callbacks.values()][0];
    callbacks.clear();
    next();
    await Promise.resolve();
    assert.equal(game.players[1].remaining, 40);
    assert.equal(game.players[1].ghost.cursor, 3);
    assert.equal(game.players[1].lastVisit, '81 punten');
    assert.equal(recorded, 0);
    game.currentPlayerIndex = 1;
    game.scheduleOpponentTurn();
    const finish = [...callbacks.values()][0];
    callbacks.clear();
    finish();
    assert.equal(game.finished, true);
    assert.equal(game.players[1].remaining, 0);
    assert.equal(game.players[1].lastVisit, 'D20 · 40 punten · finish');
    assert.equal(recorded, 0);
});
