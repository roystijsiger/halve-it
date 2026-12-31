const test = require('node:test');
const assert = require('node:assert/strict');
const practice = require('../www/js/pro-practice');
const checkout = require('../www/js/checkout-engine');

function throwLabels(state, labels, now = 0) {
    labels.forEach(label => practice.throwDart(state, checkout.getDart(label), now));
}

test('Bunting converts three-dart averages to whole turns and rejects invalid input', () => {
    assert.equal(practice.turnsForAverage(60), 8);
    assert.equal(practice.turnsForAverage(100), 5);
    assert.equal(practice.turnsForAverage(180), 3);
    assert.throws(() => practice.turnsForAverage(0), RangeError);
    assert.throws(() => practice.turnsForAverage(181), RangeError);
});

test('Bunting accepts the final dart, counts busts as ended turns and restores undo', () => {
    const state = practice.create('bunting', { average: 180, format: 3, sets: 1 });
    throwLabels(state, ['T20', 'T20', 'T20', 'T20', 'T20', 'T20', 'T20', 'T19', 'D12']);
    assert.equal(state.wins, 1);
    assert.match(state.message, /9 pijlen/);
    assert.equal(state.remaining, 501);
    assert.equal(practice.undo(state), true);
    assert.equal(state.remaining, 24);
    assert.equal(state.slots, 8);
    throwLabels(state, ['S20']);
    assert.equal(state.losses, 1);
    assert.match(state.message, /restscore is 4/);

    state.remaining = 40;
    state.visitStart = 40;
    throwLabels(state, ['T20']);
    assert.equal(state.remaining, 40);
    assert.equal(state.slots, 3);
    assert.equal(state.legDarts, 1);
});

test('121 Banker rotates players and restores the most recent three-dart banker', () => {
    const state = practice.create('banker', { players: 2 });
    throwLabels(state, ['T20', 'T11', 'D14']);
    assert.equal(state.target, 122);
    assert.equal(state.banker, 121);
    assert.equal(state.player, 1);
    throwLabels(state, Array(9).fill('Miss'));
    assert.equal(state.target, 121);
    assert.equal(state.player, 0);
    throwLabels(state, ['T20', 'T20']);
    assert.equal(state.remaining, 121);
    assert.equal(state.slots, 3);
    assert.equal(state.player, 1);
});

test('121 Banker supports solo play, a custom limit and bust on a partial final turn', () => {
    const state = practice.create('banker', { players: 1, dartLimit: 10 });
    throwLabels(state, ['T20', 'S1', 'S20', ...Array(6).fill('Miss')]);
    assert.equal(state.slots, 9);
    assert.equal(state.player, 0);
    throwLabels(state, ['T20']);
    assert.equal(state.target, 121);
    assert.equal(state.slots, 0);
    assert.match(state.message, /Niet uitgegooid/);
    assert.throws(() => practice.create('banker', { players: 1, dartLimit: 2 }), RangeError);
});

test('121 Banker accepts a checkout on the final custom-limit dart', () => {
    const state = practice.create('banker', { players: 1, dartLimit: 10 });
    throwLabels(state, [...Array(9).fill('Miss'), 'T20']);
    assert.equal(state.target, 121);
    assert.equal(state.slots, 0);
    const finish = practice.create('banker', { players: 1, dartLimit: 4 });
    throwLabels(finish, ['T20', 'S1', 'S20', 'D20']);
    assert.equal(finish.target, 122);
    assert.equal(finish.banker, 121);
});

test('121 Banker continues beyond 170 and Bunting tracks sets', () => {
    const banker = practice.create('banker', { players: 2 });
    banker.target = 170;
    banker.remaining = 170;
    banker.visitStart = 170;
    throwLabels(banker, ['T20', 'T20', 'DBull']);
    assert.equal(banker.target, 171);
    assert.equal(banker.done, false);

    const match = practice.create('bunting', { average: 180, format: 3, sets: 3 });
    const finish = ['T20', 'T20', 'T20', 'T20', 'T20', 'T20', 'T20', 'T19', 'D12'];
    throwLabels(match, finish);
    throwLabels(match, finish);
    assert.deepEqual(match.sets, [1, 0]);
    assert.equal(match.done, false);
    assert.equal(match.wins, 0);
    throwLabels(match, finish);
    throwLabels(match, finish);
    assert.equal(match.done, true);
    assert.deepEqual(match.sets, [2, 0]);
});

test('Bob’s 27 applies hits, missed-visit penalties and elimination', () => {
    const state = practice.create('bob');
    throwLabels(state, ['D1', 'D1', 'Miss', 'Miss', 'Miss', 'Miss']);
    assert.equal(state.score, 27);
    assert.equal(state.target, 3);
    throwLabels(state, Array(12).fill('Miss'));
    assert.equal(state.done, true);
    assert.equal(state.score, -9);
});

test('Bob’s 27 practice variant continues below zero and undo restores the final dart', () => {
    const state = practice.create('bob', { continueBelowZero: true });
    throwLabels(state, ['D1', ...Array(59).fill('Miss')]);
    assert.equal(state.done, false);
    assert.equal(state.target, 21);
    assert.equal(state.totalHits, 1);
    throwLabels(state, ['DBull', 'Miss', 'Miss']);
    assert.equal(state.done, true);
    assert.equal(state.targetsAttempted, 21);
    assert.equal(state.totalHits, 2);
    assert.equal(state.darts, 63);
    assert.equal(practice.undo(state), true);
    assert.equal(state.done, false);
    assert.equal(state.target, 21);
    assert.equal(state.totalHits, 2);
    assert.equal(state.darts, 62);
});

test('Around the Clock applies target types, required hits, bull finish and undo', () => {
    const state = practice.create('around-clock', {
        targetType: 'double', requiredHits: 2, bullFinish: true
    }, 1000);
    throwLabels(state, ['S1', 'D1', 'D1', 'T2'], 2000);
    assert.equal(state.target, 2);
    assert.deepEqual(state.targetStats[0], { target: 1, darts: 3, hits: 2 });
    assert.deepEqual(state.targetStats[1], { target: 2, darts: 1, hits: 0 });
    assert.equal(practice.undo(state), true);
    assert.equal(state.targetStats[1].darts, 0);
    for (let number = 2; number <= 20; number++) {
        throwLabels(state, [`D${number}`, `D${number}`], 3000);
    }
    throwLabels(state, ['Bull', 'DBull', 'DBull'], 4000);
    assert.equal(state.done, true);
    assert.equal(state.completedAllTargets, true);
    assert.equal(state.totalHits, 42);
    assert.equal(state.darts, 44);
    assert.equal(state.endedAt - state.startedAt, 3000);
});

test('Around the Clock handles variants, limits and deadline without inventing darts', () => {
    const any = practice.create('around-clock', { targetType: 'any', dartLimit: 2 }, 1000);
    throwLabels(any, ['T1', 'D2'], 2000);
    assert.equal(any.target, 3);
    assert.equal(any.done, true);
    assert.equal(any.completedAllTargets, false);
    assert.equal(practice.undo(any), true);
    assert.equal(any.done, false);
    assert.equal(any.target, 2);

    for (const [type, wrong, right] of [
        ['single', 'D1', 'S1'], ['double', 'S1', 'D1'], ['triple', 'S1', 'T1']
    ]) {
        const state = practice.create('around-clock', { targetType: type }, 1000);
        throwLabels(state, [wrong, right], 2000);
        assert.equal(state.target, 2);
        assert.equal(state.totalHits, 1);
    }
    const timed = practice.create('around-clock', { targetType: 'any', minutes: 1 }, 1000);
    throwLabels(timed, ['S1'], 61000);
    assert.equal(timed.darts, 0);
    assert.equal(timed.endedAt, 61000);
    assert.equal(timed.completedAllTargets, false);
    assert.throws(() => practice.create('around-clock', { targetType: 'invalid' }), RangeError);
    assert.throws(() => practice.create('around-clock', { targetType: 'any', requiredHits: 0 }), RangeError);
});

test('Catch 40 scores actual checkout darts, applies busts and restores undo', () => {
    const state = practice.create('catch-40');
    throwLabels(state, ['T15', 'D8']);
    assert.deepEqual(state.attempts[0], { target: 61, darts: 2, success: true, points: 3 });
    throwLabels(state, ['S2', 'S20', 'D20']);
    assert.deepEqual(state.attempts[1], { target: 62, darts: 3, success: true, points: 2 });
    throwLabels(state, ['T20']);
    assert.equal(state.remaining, 3);
    throwLabels(state, ['S2']);
    assert.equal(state.remaining, 63);
    assert.equal(state.slots, 3);
    throwLabels(state, ['S13', 'DBull']);
    assert.deepEqual(state.attempts[2], { target: 63, darts: 4, success: true, points: 1 });
    assert.equal(practice.undo(state), true);
    assert.equal(state.target, 63);
    assert.equal(state.score, 5);
    assert.equal(state.remaining, 50);

    const afterBust = practice.create('catch-40');
    throwLabels(afterBust, ['T20', 'S1', 'S20', 'D20']);
    assert.deepEqual(afterBust.attempts[0], { target: 61, darts: 4, success: true, points: 1 });
});

test('Catch 40 plays all targets and awards the special 99 checkout', () => {
    const state = practice.create('catch-40');
    throwLabels(state, Array(38 * 6).fill('Miss'));
    assert.equal(state.target, 99);
    throwLabels(state, ['T19', 'S10', 'D16']);
    assert.deepEqual(state.attempts[38], { target: 99, darts: 3, success: true, points: 3 });
    throwLabels(state, ['T20', 'D20']);
    assert.equal(state.done, true);
    assert.equal(state.target, 101);
    assert.equal(state.attempts.length, 40);
    assert.equal(state.score, 6);
});

test('121 Challenge locks three-dart finishes and returns to the lock after failure', () => {
    const state = practice.create('challenge-121', { maximumAttempts: 4 });
    throwLabels(state, ['T20', 'T11', 'D14']);
    assert.equal(state.target, 122);
    assert.equal(state.banker, 121);
    throwLabels(state, ['T18', 'T18', 'D7']);
    assert.equal(state.target, 123);
    assert.equal(state.banker, 122);
    throwLabels(state, Array(9).fill('Miss'));
    assert.equal(state.target, 122);
    assert.equal(state.score, 122);
    assert.equal(state.done, false);
    assert.equal(practice.undo(state), true);
    assert.equal(state.target, 123);
    assert.equal(state.slots, 8);
    throwLabels(state, ['Miss', ...Array(9).fill('Miss')]);
    assert.equal(state.done, true);
    assert.equal(state.goalReached, false);
    assert.equal(state.attempts.length, 4);
});

test('121 Challenge accepts configurable goals, last-dart finishes and busts', () => {
    const state = practice.create('challenge-121', {
        initialTarget: 40, maximumTarget: 41, dartLimit: 3, maximumAttempts: 2
    });
    throwLabels(state, ['Miss', 'Miss', 'D20', 'S1', 'D20']);
    assert.equal(state.done, true);
    assert.equal(state.goalReached, true);
    assert.equal(state.score, 41);
    assert.equal(state.banker, 41);
    const bust = practice.create('challenge-121', {
        initialTarget: 40, maximumTarget: 40, dartLimit: 2, maximumAttempts: 1
    });
    throwLabels(bust, ['T20']);
    assert.equal(bust.done, true);
    assert.equal(bust.goalReached, false);
    assert.equal(bust.attempts[0].darts, 1);
    assert.throws(() => practice.create('challenge-121', { initialTarget: 122, maximumTarget: 121 }), RangeError);
});

test('JDC Challenge tracks Shanghai bonuses, doubles and stage transitions', () => {
    const state = practice.create('jdc-challenge');
    throwLabels(state, ['S10', 'D10', 'T10']);
    assert.equal(state.score, 160);
    assert.equal(state.shanghaiBonuses, 1);
    throwLabels(state, Array(15).fill('Miss'));
    assert.equal(state.stage, 2);
    assert.equal(state.target, 1);
    throwLabels(state, ['D1', ...Array(19).fill('Miss'), 'DBull']);
    assert.equal(state.stage, 3);
    assert.equal(state.target, 16);
    assert.deepEqual(state.stageScores, [160, 150, 0]);
    throwLabels(state, ['S16', 'D16', 'T16', ...Array(12).fill('Miss')]);
    assert.equal(state.done, true);
    assert.equal(state.darts, 54);
    assert.equal(state.score, 506);
    assert.deepEqual(state.stageScores, [160, 150, 196]);
    assert.equal(state.shanghaiBonuses, 2);
    assert.equal(practice.undo(state), true);
    assert.equal(state.done, false);
    assert.equal(state.darts, 53);
});

test('JDC Challenge ignores non-target hits and only awards Shanghai for all three segment types', () => {
    const state = practice.create('jdc-challenge');
    throwLabels(state, ['S10', 'S10', 'D11']);
    assert.equal(state.score, 20);
    assert.equal(state.shanghaiBonuses, 0);
    throwLabels(state, Array(15).fill('Miss'));
    throwLabels(state, ['D2', ...Array(19).fill('Miss'), 'Bull']);
    assert.equal(state.stageScores[1], 0);
});

test('Scoring Challenge handles presets, target restrictions and partial final visits', () => {
    const any = practice.create('scoring-challenge', { dartLimit: 30, scoringTarget: 'any' });
    throwLabels(any, Array(30).fill('T20'));
    assert.equal(any.done, true);
    assert.equal(any.score, 1800);
    assert.equal(any.scoringVisits.length, 10);
    const twenties = practice.create('scoring-challenge', { dartLimit: 100, scoringTarget: '20' });
    throwLabels(twenties, ['T19', 'D20', ...Array(97).fill('Miss'), 'T20']);
    assert.equal(twenties.score, 100);
    assert.equal(twenties.targetHits, 2);
    assert.equal(twenties.scoringVisits.length, 34);
    assert.deepEqual(twenties.scoringVisits[33], { score: 60, darts: 1 });
    assert.equal(twenties.done, true);
    const nineteens = practice.create('scoring-challenge', { dartLimit: 60, scoringTarget: '19' });
    throwLabels(nineteens, ['T20', 'T19']);
    assert.equal(nineteens.score, 57);
    assert.throws(() => practice.create('scoring-challenge', { dartLimit: 31, scoringTarget: 'any' }), RangeError);
});

test('Scoring Challenge fixes random targets for the session and restores them on undo', () => {
    const random = Math.random;
    Math.random = () => 0;
    try {
        const state = practice.create('scoring-challenge', { dartLimit: 30, scoringTarget: 'random' });
        throwLabels(state, ['T1', 'S20', 'Miss']);
        assert.equal(state.score, 3);
        assert.equal(state.targetHits, 1);
        assert.equal(state.scoringTargets[1], 1);
        assert.equal(practice.undo(state), true);
        assert.equal(state.darts, 2);
        assert.equal(state.scoringTargets[1], 1);
        throwLabels(state, ['S1']);
        assert.equal(state.score, 4);
    } finally {
        Math.random = random;
    }
});

test('Double Doubles requires two in one three-dart visit', () => {
    const state = practice.create('doubles');
    throwLabels(state, ['D1', 'Miss', 'Miss']);
    assert.equal(state.target, 1);
    throwLabels(state, ['D1', 'D1', 'Miss']);
    assert.equal(state.target, 2);
});

test('easier Double Doubles uses the configured hit count and dart window', () => {
    const easy = practice.create('doubles', { requiredHits: 1, targetLimit: 3 });
    throwLabels(easy, ['D1', 'Miss', 'Miss']);
    assert.equal(easy.target, 2);
    const advanced = practice.create('doubles', { requiredHits: 2, targetLimit: 6 });
    throwLabels(advanced, ['D1', 'Miss', 'Miss', 'D1', 'Miss', 'Miss']);
    assert.equal(advanced.target, 2);
    assert.equal(advanced.targetDarts, 0);
    throwLabels(advanced, Array(6).fill('Miss'));
    assert.equal(advanced.target, 2);
});

test('scoring goals and Bob start scores change outcomes', () => {
    const scoring = practice.create('scoring', { goal: 400 });
    throwLabels(scoring, [...Array(7).fill('T20'), ...Array(23).fill('Miss')]);
    assert.equal(scoring.done, true);
    assert.match(scoring.message, /Doel bereikt/);
    const twenties = practice.create('twenties', { goal: 40 });
    throwLabels(twenties, ['S20', 'D20']);
    assert.equal(twenties.done, true);
    const bob = practice.create('bob', { startScore: 100 });
    throwLabels(bob, Array(15).fill('Miss'));
    assert.equal(bob.score, 70);
    assert.equal(bob.done, false);
});

test('score thresholds count any valid three-dart visit and reset streaks', () => {
    const streak = practice.create('streak', { threshold: 40 });
    throwLabels(streak, ['S20', 'S20', 'Miss', 'S20', 'S20', 'S20']);
    assert.equal(streak.done, true);
    const timer = practice.create('timed180', { threshold: 60, minutes: 2 }, 1000);
    throwLabels(timer, ['S20', 'S20', 'S20', 'S20', 'S19', 'S20'], 1001);
    assert.equal(timer.score, 1);
    assert.equal(timer.deadline, 121000);
    throwLabels(timer, ['Miss'], 121000);
    assert.equal(timer.done, true);
    assert.throws(() => practice.create('timedBull', { minutes: 0 }), RangeError);
});

test('scoring, twenties, golf and consecutive maximums apply their own rules', () => {
    const scoring = practice.create('scoring');
    throwLabels(scoring, Array(30).fill('T20'));
    assert.equal(scoring.score, 1800);
    assert.equal(scoring.done, true);
    const twenties = practice.create('twenties');
    throwLabels(twenties, ['T19', 'S20', 'D20', 'T20']);
    assert.equal(twenties.score, 120);
    const golf = practice.create('golf');
    throwLabels(golf, ['S1', 'D1', 'T1', 'Miss', 'Miss', 'Miss']);
    assert.equal(golf.score, 1);
    assert.equal(golf.target, 3);
    const streak = practice.create('streak');
    throwLabels(streak, ['T20', 'T20', 'T20', 'T20', 'T20', 'S20']);
    assert.equal(streak.score, 0);
    throwLabels(streak, Array(6).fill('T20'));
    assert.equal(streak.done, true);
});

test('timed practices stop at the deadline without recording extra darts', () => {
    const state = practice.create('timedBull', {}, 1000);
    throwLabels(state, ['Bull', 'DBull'], 1001);
    assert.equal(state.outerBull, 1);
    assert.equal(state.innerBull, 1);
    throwLabels(state, ['DBull'], 1201000);
    assert.equal(state.done, true);
    assert.equal(state.darts, 2);
});

test('double race enforces distinct targets and rewards three hits with another turn', () => {
    const state = practice.create('race');
    for (const label of ['D1', 'D2', 'D3']) {
        practice.throwDart(state, checkout.getDart(label), 0, label);
    }
    assert.equal(state.player, 0);
    assert.equal(state.open[0].length, 18);
    practice.throwDart(state, checkout.getDart('Miss'), 0, 'D4');
    assert.throws(() => practice.throwDart(state, checkout.getDart('D4'), 0, 'D4'), RangeError);
    practice.throwDart(state, checkout.getDart('Miss'), 0, 'D5');
    practice.throwDart(state, checkout.getDart('Miss'), 0, 'D6');
    assert.equal(state.player, 1);
});

test('bot plays a legal visit after the player and alternates the leg starter', () => {
    const random = Math.random;
    Math.random = () => 0;
    try {
        const state = practice.create('bot', { format: 3, sets: 1, botLevel: 0.45 });
        throwLabels(state, ['T20', 'T20', 'T20']);
        assert.equal(state.botRemaining, 321);
        throwLabels(state, ['T20', 'T20', 'T20', 'T20', 'T19', 'D12']);
        assert.equal(state.wins, 1);
        assert.equal(state.remaining, 501);
        assert.equal(state.botRemaining, 321);
    } finally {
        Math.random = random;
    }
});
