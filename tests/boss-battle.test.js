const test = require('node:test');
const assert = require('node:assert/strict');
const battle = require('../www/js/boss-battle');
const practice = require('../www/js/pro-practice');
const checkout = require('../www/js/checkout-engine');

function throwLabels(state, labels) {
    labels.forEach(label => battle.throwDart(state, checkout.getDart(label)));
}

test('bosses apply different vulnerable segments and attacks, and undo restores a visit', () => {
    assert.equal(battle.bosses.length, 5);
    for (const [bossId, labels, expectedDamage] of [
        ['guardian', ['S20', 'D20', 'T20'], 75],
        ['knight', ['S20', 'D20', 'T20'], 25],
        ['titan', ['S20', 'D20', 'T20'], 40],
        ['shifter', ['S20', 'D20', 'T20'], 10]
    ]) {
        const state = battle.create({ bossId, difficulty: 'intermediate' });
        throwLabels(state, labels);
        assert.equal(state.damageDealt, expectedDamage);
        assert.equal(state.attacks, bossId === 'guardian' ? 0 : 1);
        assert.equal(state.round, 2);
        assert.equal(practice.undo(state), true);
        assert.equal(state.round, 1);
        assert.equal(state.visit.length, 2);
        assert.equal(state.attacks, 0);
    }
    const shifting = battle.create({ bossId: 'shifter', difficulty: 'beginner' });
    throwLabels(shifting, ['S20', 'S20', 'S20']);
    assert.equal(shifting.challenge.mechanic, 'double');
    assert.equal(shifting.challenge.number, 19);
});

test('checkout boss requires double-out and attacks on bust or failed attempt', () => {
    const state = battle.create({ bossId: 'king', difficulty: 'beginner' });
    throwLabels(state, ['S20', 'S20']);
    assert.equal(state.damageDealt, 0);
    assert.equal(state.attacks, 1);
    assert.equal(state.checkoutRemaining, 40);
    throwLabels(state, ['D20']);
    assert.equal(state.damageDealt, 50);
    assert.equal(state.checkoutRemaining, 40);
    assert.equal(state.round, 3);
    throwLabels(state, ['D20']);
    assert.equal(state.done, true);
    assert.equal(state.won, true);
    assert.throws(() => battle.throwDart(state, checkout.getDart('D20')), /afgelopen/);
});

test('difficulty changes configuration and the player loses after repeated failed rounds', () => {
    const beginner = battle.create({ bossId: 'guardian', difficulty: 'beginner' });
    const professional = battle.create({ bossId: 'guardian', difficulty: 'professional' });
    assert.ok(beginner.playerHealth > professional.playerHealth);
    assert.ok(beginner.bossHealth < professional.bossHealth);
    while (!professional.done) throwLabels(professional, ['Miss', 'Miss', 'Miss']);
    assert.equal(professional.playerHealth, 0);
    assert.equal(professional.won, false);
    assert.throws(() => battle.create({ bossId: 'unknown', difficulty: 'beginner' }), RangeError);
    assert.throws(() => battle.create({ bossId: 'guardian', difficulty: 'adaptive' }), RangeError);
});
