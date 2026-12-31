const test = require('node:test');
const assert = require('node:assert/strict');
const sniper = require('../www/js/sniper');
const practice = require('../www/js/pro-practice');
const checkout = require('../www/js/checkout-engine');

function throwLabels(state, ...labels) {
    labels.forEach(label => sniper.throwDart(state, checkout.getDart(label)));
}

test('targets distinguish numbers, exact segments and bullseye', () => {
    const beginner = sniper.create({ difficulty: 'beginner', targetLimit: 10 });
    throwLabels(beginner, 'T20');
    assert.equal(beginner.successfulTargets, 1);
    assert.equal(beginner.challenge.label, 'Raak S19');
    throwLabels(beginner, 'D19', 'T19', 'S19');
    assert.deepEqual(beginner.targetResults[1].darts, ['D19', 'T19', 'S19']);
    assert.equal(beginner.successfulTargets, 2);

    const advanced = sniper.create({ difficulty: 'advanced', targetLimit: 10 });
    throwLabels(advanced, 'D20', 'S20', 'S19', 'D19', 'S18', 'T18');
    assert.equal(advanced.successfulTargets, 3);
    assert.equal(advanced.challenge.label, 'Raak bullseye');
    throwLabels(advanced, 'Bull', 'DBull');
    assert.deepEqual(advanced.targetResults[3].darts, ['Bull', 'DBull']);
    assert.equal(advanced.targetResults[3].hit, true);
    assert.equal(advanced.darts, 8);
    assert.equal(advanced.successfulTargets * 100 / advanced.darts, 50);
});

test('missed targets advance only after the dart limit and undo restores state', () => {
    const state = sniper.create({ difficulty: 'amateur', targetLimit: 10 });
    throwLabels(state, 'Miss', 'S1');
    assert.equal(state.completedTargets, 0);
    throwLabels(state, 'Miss');
    assert.equal(state.completedTargets, 1);
    assert.equal(state.targetResults[0].hit, false);
    assert.equal(state.score, 0);
    assert.equal(practice.undo(state), true);
    assert.equal(state.completedTargets, 0);
    assert.deepEqual(state.visit, ['Miss', 'S1']);
    throwLabels(state, 'D20');
    assert.equal(state.score, 100);
    assert.equal(state.targetResults[0].hit, true);
    assert.equal(state.darts, 3);
});

test('partial sessions survive serialization and finish at the selected target count', () => {
    let state = sniper.create({ difficulty: 'beginner', targetLimit: 10 });
    throwLabels(state, 'Miss', 'Miss');
    state = JSON.parse(JSON.stringify(state));
    throwLabels(state, 'Miss');
    while (!state.done) throwLabels(state, 'Miss', 'Miss', 'Miss');
    assert.equal(state.completedTargets, 10);
    assert.equal(state.targetResults.length, 10);
    assert.equal(state.darts, 30);
    assert.equal(state.score, 0);
    assert.throws(() => throwLabels(state, 'S20'), /afgelopen/);
    assert.throws(() => sniper.create({ difficulty: 'adaptive', targetLimit: 10 }), RangeError);
    assert.throws(() => sniper.create({ difficulty: 'beginner', targetLimit: 9 }), RangeError);
    assert.throws(() => sniper.throwDart(sniper.create({ difficulty: 'professional', targetLimit: 10 }), null), TypeError);
});
