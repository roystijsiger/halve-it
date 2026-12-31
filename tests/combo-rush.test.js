const test = require('node:test');
const assert = require('node:assert/strict');
const combo = require('../www/js/combo-rush');
const practice = require('../www/js/pro-practice');
const checkout = require('../www/js/checkout-engine');

function throwLabels(state, labels) {
    labels.forEach(label => combo.throwDart(state, checkout.getDart(label)));
}

test('Combo Rush increases points and multiplier, resets on failure and supports undo', () => {
    const state = combo.create({ difficulty: 'beginner', roundLimit: 10 });
    throwLabels(state, ['S20', 'S20', 'S10', 'S18', 'T20', 'S16']);
    assert.equal(state.completedRounds, 5);
    assert.equal(state.streak, 5);
    assert.equal(state.multiplier, 5);
    assert.equal(state.highestMultiplier, 5);
    assert.equal(state.score, 1500);
    throwLabels(state, ['Miss', 'Miss', 'Miss']);
    assert.equal(state.streak, 0);
    assert.equal(state.multiplier, 1);
    assert.equal(state.longestStreak, 5);
    assert.equal(practice.undo(state), true);
    assert.equal(state.streak, 5);
    assert.equal(state.multiplier, 5);
    assert.deepEqual(state.visit, ['Miss', 'Miss']);
    throwLabels(state, ['T20']);
    assert.equal(state.score, 2000);
    assert.equal(state.highestMultiplier, 5);
});

test('difficulty changes target precision, dart limit and multiplier growth', () => {
    const state = combo.create({ difficulty: 'professional', roundLimit: 20 });
    assert.equal(state.dartLimit, 2);
    assert.equal(state.challenge.label, 'Raak D20');
    throwLabels(state, ['S20', 'D20']);
    assert.equal(state.successes, 1);
    throwLabels(state, ['T20', 'T10']);
    assert.equal(state.successes, 2);
    assert.equal(state.challenge.label, 'Raak T18');
    throwLabels(state, ['T20', 'T18']);
    assert.equal(state.successes, 3);
    assert.equal(state.multiplier, 1);
    throwLabels(state, ['S17']);
    assert.equal(state.multiplier, 2);
    assert.equal(state.score, 500);
});

test('sessions end after the selected rounds and restore partial visits', () => {
    let state = combo.create({ difficulty: 'beginner', roundLimit: 10 });
    throwLabels(state, ['Miss', 'Miss']);
    state = JSON.parse(JSON.stringify(state));
    throwLabels(state, ['Miss']);
    assert.equal(state.completedRounds, 1);
    while (!state.done) throwLabels(state, ['Miss', 'Miss', 'Miss']);
    assert.equal(state.completedRounds, 10);
    assert.equal(state.darts, 30);
    assert.equal(state.score, 0);
    assert.throws(() => throwLabels(state, ['S20']), /afgelopen/);
    assert.throws(() => combo.create({ difficulty: 'adaptive', roundLimit: 10 }), RangeError);
    assert.throws(() => combo.create({ difficulty: 'beginner', roundLimit: 9 }), RangeError);
});
