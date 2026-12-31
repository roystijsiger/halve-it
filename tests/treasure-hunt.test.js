const test = require('node:test');
const assert = require('node:assert/strict');
const treasure = require('../www/js/treasure-hunt');
const practice = require('../www/js/pro-practice');
const checkout = require('../www/js/checkout-engine');

function hit(state) {
    const target = state.treasures[state.found];
    const prefix = { any: 'S', single: 'S', double: 'D', triple: 'T' }[target.segment];
    treasure.throwDart(state, checkout.getDart(`${prefix}${target.number}`));
}

test('treasures are distinct, hidden behind clues, and reward actual hits', () => {
    const state = treasure.create({ difficulty: 'amateur', random: () => 0.5 });
    assert.equal(new Set(state.treasures.map(item => item.number)).size, 5);
    assert.match(state.challenge.clue, /–/);
    hit(state);
    assert.equal(state.score, 200);
    hit(state);
    assert.equal(state.bonusDarts, 2);
    hit(state);
    assert.equal(state.multiplier, 2);
    hit(state);
    assert.equal(state.score, 600);
    assert.equal(state.challenge.clue, String(state.treasures[4].number));
    hit(state);
    assert.equal(state.done, true);
    assert.equal(state.discoveries.length, 5);
    assert.equal(state.score, 800);
    assert.throws(() => treasure.throwDart(state, checkout.getDart('Miss')), /afgelopen/);
});

test('precision, undo and serialized sessions preserve the same hidden targets', () => {
    let state = treasure.create({ difficulty: 'professional', random: () => 0.5 });
    const original = JSON.stringify(state.treasures);
    const target = state.treasures[0];
    treasure.throwDart(state, checkout.getDart(`S${target.number}`));
    assert.equal(state.found, 0);
    hit(state);
    assert.equal(state.found, 1);
    assert.equal(practice.undo(state), true);
    assert.equal(state.found, 0);
    assert.equal(state.darts, 1);
    state = JSON.parse(JSON.stringify(state));
    assert.equal(JSON.stringify(state.treasures), original);
    hit(state);
    assert.equal(state.found, 1);
});

test('misses exhaust the dart limit without inventing finds', () => {
    const state = treasure.create({ difficulty: 'beginner', random: () => 0 });
    for (let i = 0; i < state.dartLimit; i++) treasure.throwDart(state, checkout.getDart('Miss'));
    assert.equal(state.done, true);
    assert.equal(state.found, 0);
    assert.equal(state.score, 0);
    assert.throws(() => treasure.create({ difficulty: 'adaptive' }), RangeError);
    assert.throws(() => treasure.create({ difficulty: 'beginner', random: () => 1 }), RangeError);
});
