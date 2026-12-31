const test = require('node:test');
const assert = require('node:assert/strict');
const tower = require('../www/js/tower-climb');
const practice = require('../www/js/pro-practice');
const checkout = require('../www/js/checkout-engine');

function throwLabels(state, labels) {
    labels.forEach(label => tower.throwDart(state, checkout.getDart(label)));
}

function completeFloor(state) {
    const challenge = state.challenge;
    if (challenge.type === 'number') throwLabels(state, [`S${challenge.number}`]);
    else if (challenge.type === 'score') {
        while (state.challenge === challenge) throwLabels(state, ['T20']);
    } else if (challenge.type === 'pair') throwLabels(state, [`S${challenge.number}`, `D${challenge.otherNumber}`]);
    else if (challenge.type === 'double') throwLabels(state, ['DBull']);
    else {
        const route = checkout.getRecommendedCheckout(challenge.checkout, 3);
        throwLabels(state, route.map(dart => dart.label));
    }
}

test('tower floors use distinct objectives, track failures and restore undo', () => {
    const state = tower.create({ difficulty: 'beginner', floorLimit: 10 });
    throwLabels(state, ['Miss', 'Miss', 'Miss']);
    assert.equal(state.floor, 1);
    assert.equal(state.lives, 4);
    assert.equal(state.failedChallenges, 1);
    assert.equal(practice.undo(state), true);
    assert.equal(state.lives, 5);
    assert.equal(state.visit.length, 2);
    throwLabels(state, ['S20']);
    assert.equal(state.floor, 2);
    throwLabels(state, ['S20', 'S20']);
    assert.equal(state.floor, 3);
    throwLabels(state, ['S20', 'D20']);
    assert.equal(state.floor, 3);
    throwLabels(state, ['S19']);
    assert.equal(state.floor, 4);
    throwLabels(state, ['Bull', 'DBull']);
    assert.equal(state.floor, 5);
    throwLabels(state, ['S20', 'S20']);
    assert.equal(state.floor, 5);
    assert.equal(state.failedChallenges, 1);
    assert.equal(state.lives, 4);
    throwLabels(state, ['D20']);
    assert.equal(state.floor, 6);
    assert.equal(state.completedFloors, 5);
    assert.equal(state.challenge.tier, 2);
});

test('fixed towers finish on their final floor and checkpoints preserve a partial attempt', () => {
    let state = tower.create({ difficulty: 'beginner', floorLimit: 10 });
    for (let i = 0; i < 9; i++) completeFloor(state);
    assert.equal(state.highestFloor, 10);
    assert.equal(state.done, false);
    state = JSON.parse(JSON.stringify(state));
    completeFloor(state);
    assert.equal(state.done, true);
    assert.equal(state.won, true);
    assert.equal(state.floor, 10);
    assert.equal(state.completedFloors, 10);
    assert.throws(() => throwLabels(state, ['S20']), /afgelopen/);
});

test('endless towers continue past floor 50 and difficulty changes challenge and lives', () => {
    const state = tower.create({ difficulty: 'professional', floorLimit: 0 });
    assert.equal(state.lives, 2);
    assert.equal(tower.challengeFor(2, 'professional').minimumScore, 100);
    assert.equal(tower.challengeFor(5, 'professional').checkout, 120);
    while (state.floor < 51) completeFloor(state);
    assert.equal(state.highestFloor, 51);
    assert.equal(state.completedFloors, 50);
    assert.equal(state.done, false);
    while (!state.done) throwLabels(state, ['Miss', 'Miss', 'Miss']);
    assert.equal(state.failedChallenges, 2);
    assert.equal(state.won, false);
    assert.throws(() => tower.create({ difficulty: 'adaptive', floorLimit: 10 }), RangeError);
    assert.throws(() => tower.create({ difficulty: 'beginner', floorLimit: 11 }), RangeError);
});
