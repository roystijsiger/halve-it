const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const bot = require('../www/js/x01-bot');
const checkout = require('../www/js/checkout-engine');

function seeded(seed) {
    return () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    };
}

test('seeded bot visits contain legal darts and obey bust and double-out rules', () => {
    const configs = Object.keys(bot.presets).map(difficulty => bot.configuration(difficulty));
    configs.push({ ...bot.configuration('beginner'), throwModel: 'adjacent-triples-v1' });
    for (const config of configs) {
        const random = seeded(42);
        for (let score = 2; score <= 180; score++) {
            for (let iteration = 0; iteration < 3; iteration++) {
                const result = bot.visit(score, config, random);
                assert.ok(result.darts.length >= 1 && result.darts.length <= 3);
                assert.equal(result.points, result.darts.reduce((sum, dart) => sum + dart.points, 0));
                let remaining = score;
                result.darts.forEach((dart, index) => {
                    assert.equal(checkout.getDart(dart.label), dart);
                    remaining -= dart.points;
                    if (index < result.darts.length - 1) assert.ok(remaining >= 2);
                });
                if (result.outcome === 'bust') {
                    assert.ok(remaining < 0 || remaining === 1 ||
                        (remaining === 0 && !result.darts.at(-1).isDouble));
                    assert.equal(result.remaining, score);
                } else if (result.outcome === 'checkout') {
                    assert.equal(result.remaining, 0);
                    assert.equal(checkout.validateCheckout(score, 3, result.darts).valid, true);
                } else {
                    assert.equal(result.darts.length, 3);
                    assert.equal(result.remaining, remaining);
                    assert.ok(remaining >= 2);
                }
            }
        }
    }
    assert.deepEqual(bot.visit(83, bot.configuration('advanced'), seeded(7)),
        bot.visit(83, bot.configuration('advanced'), seeded(7)));
});

test('simulated 501 legs finish and presets produce progressively higher averages', () => {
    let previous = 0;
    for (const difficulty of Object.keys(bot.presets)) {
        const config = bot.configuration(difficulty);
        const random = seeded(123456);
        let points = 0;
        let darts = 0;
        for (let leg = 0; leg < 80; leg++) {
            let score = 501;
            let finished = false;
            for (let turn = 0; turn < 200; turn++) {
                const result = bot.visit(score, config, random);
                darts += result.darts.length;
                if (result.outcome !== 'bust') points += result.points;
                score = result.remaining;
                if (result.outcome === 'checkout') {
                    finished = true;
                    break;
                }
            }
            assert.equal(finished, true);
        }
        const average = points * 3 / darts;
        assert.ok(average > previous, `${difficulty}: ${average} <= ${previous}`);
        assert.ok(Math.abs(average - config.targetAverage) < 10,
            `${difficulty}: ${average} differs from ${config.targetAverage}`);
        previous = average;
    }
});

test('custom bot settings affect its scoring configuration and reject incompatible averages', () => {
    const options = {
        targetAverage: 60, tripleAccuracy: 0.2, doubleAccuracy: 0.25,
        consistency: 0.6, variance: 0.1, checkoutStrategy: 'standard', preferredDouble: 'D16'
    };
    const config = bot.customConfiguration(options);
    assert.equal(config.singleAccuracy, 0.4);
    assert.deepEqual(config.preferredDoubles, ['D16']);
    assert.throws(() => bot.customConfiguration({ ...options, targetAverage: 20 }), RangeError);
    assert.throws(() => bot.customConfiguration({ ...options, preferredDouble: 'T20' }), RangeError);
});

test('a missed single target does not count as a hit on the same single', () => {
    const config = { ...bot.configuration('beginner'), consistency: 0, variance: 0 };
    const random = () => 0.5;
    const result = bot.visit(3, config, random);
    assert.notEqual(result.darts[0].label, 'S1');
});

test('career triple misses can land in adjacent triples or singles', () => {
    const config = { ...bot.configuration('beginner'), variance: 0, throwModel: 'adjacent-triples-v1' };
    const firstDart = (roll, direction, settings = config) => {
        const values = [0.5, roll, direction, 0, 0];
        return bot.visit(301, settings, () => values.shift()).darts[0].label;
    };
    assert.equal(firstDart(0.49, 0.1), 'T1');
    assert.equal(firstDart(0.49, 0.9), 'T5');
    assert.equal(firstDart(0.7, 0.1), 'S1');
    assert.equal(firstDart(0.7, 0.9), 'S5');
    assert.equal(firstDart(0.999, 0.1), 'Miss');
    const legacy = { ...config };
    delete legacy.throwModel;
    assert.equal(firstDart(0.49, 0.1, legacy), 'S1');
    assert.throws(() => bot.validate({ ...config, throwModel: 'unknown' }), RangeError);
});

function controller() {
    const callbacks = new Map();
    const delays = new Map();
    let timerId = 0;
    let recorded = 0;
    const elements = new Map();
    const document = {
        getElementById(id) {
            if (!elements.has(id)) elements.set(id, {
                classList: { contains: value => value === 'active', add() {}, remove() {} },
                hidden: false,
                disabled: false
            });
            return elements.get(id);
        }
    };
    const context = {
        document, window: {}, X01Bot: bot,
        setTimeout(callback, delay) { callbacks.set(++timerId, callback); delays.set(timerId, delay); return timerId; },
        clearTimeout(id) { callbacks.delete(id); delays.delete(id); },
        Statistics: { recordVisit() { recorded++; } },
        Caller: { score() {}, start() {}, whenFinished: () => Promise.resolve() },
        showToast() {}, console
    };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'www', 'js', 'x01.js'), 'utf8'), context);
    const game = new context.window.X01Game();
    game.players = [
        { name: 'Human', playerId: 'human', remaining: 301, legs: 0, sets: 0 },
        { name: 'Bot', playerId: null, kind: 'ai', remaining: 301, legs: 0, sets: 0,
            bot: { difficulty: 'beginner', config: bot.configuration('beginner'), delay: 1000 } }
    ];
    game.currentPlayerIndex = 1;
    game.statisticsGameId = 'session';
    game.renderMatch = () => {};
    game.resetVisitInput = () => {};
    game.setInputMode = () => {};
    game.setStatus = () => {};
    game.persistCheckpoint = () => Promise.resolve(true);
    return { game, callbacks, delays, context, recorded: () => recorded };
}

test('resuming a career match preserves its saved throwing model', () => {
    for (const throwModel of [undefined, 'adjacent-triples-v1']) {
        const { game, context } = controller();
        if (throwModel) game.players[1].bot.config.throwModel = throwModel;
        const state = JSON.parse(JSON.stringify(game.checkpointState()));
        game.showScreen = () => {};
        game.scheduleOpponentTurn = () => {};
        context.window.scrollTo = () => {};
        game.resume({ id: 'session', metadata: { career: { playerId: 'human' } } }, { state });
        assert.equal(game.players[1].bot.config.throwModel, throwModel);
    }
});

test('bot turns lock input, cancel safely and do not enter human statistics', async () => {
    const { game, callbacks, recorded } = controller();
    assert.equal(game.isLocked, true);
    game.scheduleOpponentTurn();
    game.scheduleOpponentTurn();
    await Promise.resolve();
    assert.equal(callbacks.size, 1);
    const old = [...callbacks.values()][0];
    game.cancelOpponentTurn();
    assert.equal(callbacks.size, 0);
    game.scheduleOpponentTurn();
    await Promise.resolve();
    old();
    assert.equal(game.players[1].remaining, 301);
    assert.notEqual(game.opponentTimer, null);
    const callback = [...callbacks.values()][0];
    callbacks.clear();
    callback();
    await Promise.resolve();
    assert.equal(game.currentPlayerIndex, 0);
    assert.equal(game.isLocked, false);
    assert.equal(recorded(), 0);
    assert.match(game.players[1].lastVisit, / · /);
});

test('bot waits for the caller before starting its configured delay', async () => {
    const { game, callbacks, delays, context } = controller();
    let finishCaller;
    context.Caller.whenFinished = () => new Promise(resolve => { finishCaller = resolve; });
    game.scheduleOpponentTurn();
    game.scheduleOpponentTurn();
    assert.equal(callbacks.size, 0);
    assert.equal(game.players[1].remaining, 301);

    finishCaller();
    await Promise.resolve();
    assert.equal(callbacks.size, 1);
    assert.equal([...delays.values()][0], 1000);
});

test('direct bot turns still wait for the caller but add no timer delay', async () => {
    const { game, callbacks, delays } = controller();
    game.players[1].bot.delay = 0;
    game.scheduleOpponentTurn();
    await Promise.resolve();
    assert.equal(callbacks.size, 1);
    assert.equal([...delays.values()][0], 0);
});

test('cancelling while the caller speaks cannot revive an old bot turn', async () => {
    const { game, callbacks, context } = controller();
    const finish = [];
    context.Caller.whenFinished = () => new Promise(resolve => { finish.push(resolve); });
    game.scheduleOpponentTurn();
    game.cancelOpponentTurn();
    game.scheduleOpponentTurn();
    finish[0]();
    await Promise.resolve();
    assert.equal(callbacks.size, 0);
    finish[1]();
    await Promise.resolve();
    assert.equal(callbacks.size, 1);
});

test('a bot winner is recorded without marking the human as winner', async () => {
    const { game, context } = controller();
    let results;
    context.dartLabStore = {
        async recordLeg() { return {}; },
        async finishSession(session, status, value) { results = value; return {}; }
    };
    context.dartLabEvents = { async dispatchPersisted() {} };
    context.refreshActiveSessions = async () => {};
    game.finished = true;
    game.format = { sets: 1 };
    game.players[1].legs = 1;
    await game.persistCompletedLeg(game.players[1]);
    assert.equal(results.find(result => result.name === 'Human').won, false);
    assert.equal(results.find(result => result.name === 'Bot').won, true);
});

test('career averages use actual darts, count busts as zero and flag unknown visits', () => {
    const { game } = controller();
    game.careerMatch = { matchId: 'career' };
    game.players.forEach(player => { player.careerStats = { points: 0, darts: 0, complete: true }; });
    game.recordCareerVisit(80, 'scored', null, 3);
    game.recordCareerVisit(60, 'bust', null, 2);
    assert.deepEqual({ ...game.players[1].careerStats }, { points: 80, darts: 5, complete: true });

    game.currentPlayerIndex = 0;
    game.inputMode = 'keyboard';
    game.keyboardDarts = [
        { label: 'S20', points: 20, isDouble: false },
        { label: 'D20', points: 40, isDouble: true }, null
    ];
    game.recordCareerVisit(60, 'checkout', null, null);
    game.inputMode = 'manual';
    game.recordCareerVisit(80, 'scored', null, null);
    game.recordCareerVisit(40, 'checkout', { dartsUsed: 1 }, null);
    assert.deepEqual({ ...game.players[0].careerStats }, { points: 100, darts: 3, complete: false });
    assert.deepEqual(JSON.parse(JSON.stringify(game.checkpointState())).players[1].careerStats,
        { points: 80, darts: 5, complete: true });
});

test('a career bot turn records its actual darts and stores the result at completion', async () => {
    const { game, callbacks, context } = controller();
    game.careerMatch = { matchId: 'career' };
    game.players.forEach(player => { player.careerStats = { points: 0, darts: 0, complete: true }; });
    context.X01Bot = { visit: () => ({
        darts: [{ label: 'T20' }, { label: 'S20' }, { label: 'Miss' }],
        points: 80, remaining: 221, outcome: 'scored'
    }) };
    game.scheduleOpponentTurn();
    await Promise.resolve();
    [...callbacks.values()][0]();
    await Promise.resolve();
    assert.deepEqual({ ...game.players[1].careerStats }, { points: 80, darts: 3, complete: true });
    let results;
    context.dartLabStore = {
        async recordLeg() { return {}; },
        async finishSession(session, status, value) { results = value; return {}; }
    };
    context.dartLabEvents = { async dispatchPersisted() {} };
    context.refreshActiveSessions = async () => {};
    game.finished = true;
    game.format = { sets: 1 };
    game.players[1].legs = 2;
    await game.persistCompletedLeg(game.players[1]);
    assert.deepEqual({ ...results.find(result => result.name === 'Bot').careerStats },
        { points: 80, darts: 3, complete: true });
});
