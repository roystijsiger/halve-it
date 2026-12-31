const test = require('node:test');
const assert = require('node:assert/strict');
const survival = require('../www/js/survival');
const practice = require('../www/js/pro-practice');
const checkout = require('../www/js/checkout-engine');

function throwLabels(state, labels) {
    labels.forEach(label => survival.throwDart(state, checkout.getDart(label)));
}

test('Survival advances on success, loses lives on failure and supports undo', () => {
    const state = survival.create({ difficulty: 'beginner', startingLives: 2 });
    throwLabels(state, ['S20']);
    assert.equal(state.round, 2);
    assert.equal(state.score, 1);
    throwLabels(state, ['S20', 'S5']);
    assert.equal(state.round, 3);
    assert.equal(state.longestStreak, 2);
    throwLabels(state, ['Miss', 'Miss', 'Miss']);
    assert.equal(state.lives, 1);
    assert.equal(state.round, 4);
    assert.equal(state.streak, 0);
    assert.equal(practice.undo(state), true);
    assert.equal(state.lives, 2);
    assert.equal(state.round, 3);
    assert.equal(state.visit.length, 2);
    throwLabels(state, ['Miss', 'Miss', 'Miss', 'Miss']);
    assert.equal(state.done, true);
    assert.equal(state.roundsCompleted, 4);
    assert.equal(state.successes, 2);
});

test('Survival increases difficulty and distinguishes doubles and triples', () => {
    const state = survival.create({ difficulty: 'professional', startingLives: 10 });
    assert.equal(state.dartLimit, 2);
    throwLabels(state, ['S20', 'T20', 'T20']);
    assert.equal(state.round, 3);
    assert.equal(state.challenge.type, 'double');
    const target = state.challenge.number;
    throwLabels(state, [`S${target}`, `D${target}`]);
    assert.equal(state.successes, 3);
    assert.equal(state.highestTier, 5);
    throwLabels(state, ['T20', 'T20']);
    assert.equal(state.challenge.type, 'triple');
    throwLabels(state, ['D20', 'T1']);
    assert.equal(state.successes, 5);

    const beginner = survival.create({ difficulty: 'beginner' });
    for (let round = 0; round < 5; round++) {
        const c = beginner.challenge;
        throwLabels(beginner, c.type === 'number' ? [`S${c.number}`] : ['T20']);
    }
    assert.equal(beginner.highestTier, 2);
    assert.throws(() => survival.create({ difficulty: 'adaptive' }), RangeError);
    assert.throws(() => survival.create({ difficulty: 'beginner', startingLives: 0 }), RangeError);
});
