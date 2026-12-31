const test = require('node:test');
const assert = require('node:assert/strict');
const capture = require('../www/js/capture-board');
const practice = require('../www/js/pro-practice');
const checkout = require('../www/js/checkout-engine');

function throwLabels(state, ...labels) {
    labels.forEach(label => capture.throwDart(state, checkout.getDart(label)));
}

test('capture strength, defence and contested transfers use actual segments', () => {
    const state = capture.create({ threshold: 5, ending: 'rounds', roundLimit: 5 });
    throwLabels(state, 'S20', 'D20', 'D20');
    assert.deepEqual(state.board[19], { owner: 0, controller: 0, strength: 5 });
    assert.deepEqual(capture.scores(state), [1, 0]);
    throwLabels(state, 'T20');
    assert.deepEqual(state.board[19], { owner: 0, controller: 0, strength: 2 });
    throwLabels(state, 'T20');
    assert.deepEqual(state.board[19], { owner: null, controller: 1, strength: 1 });
    throwLabels(state, 'T20');
    assert.deepEqual(state.board[19], { owner: null, controller: 1, strength: 4 });
    throwLabels(state, 'S20');
    assert.deepEqual(state.board[19], { owner: null, controller: 1, strength: 3 });
    assert.equal(practice.undo(state), true);
    assert.deepEqual(state.board[19], { owner: null, controller: 1, strength: 4 });
    assert.equal(state.player, 0);
    assert.equal(state.dartsByPlayer[0], 3);
    throwLabels(state, 'Miss', 'Bull', 'DBull');
    assert.deepEqual(state.board[19], { owner: null, controller: 1, strength: 4 });
    throwLabels(state, 'S20');
    assert.deepEqual(state.board[19], { owner: 1, controller: 1, strength: 5 });
    assert.deepEqual(capture.scores(state), [0, 1]);
});

test('round limit gives both players complete turns and permits ties', () => {
    let state = capture.create({ threshold: 3, ending: 'rounds', roundLimit: 5 });
    throwLabels(state, 'T1', 'Miss', 'Miss');
    state = JSON.parse(JSON.stringify(state));
    for (let i = 3; i < 29; i++) throwLabels(state, 'Miss');
    assert.equal(state.done, false);
    assert.equal(state.player, 1);
    throwLabels(state, 'T2');
    assert.equal(state.done, true);
    assert.equal(state.winner, null);
    assert.deepEqual(capture.scores(state), [1, 1]);
    assert.deepEqual(state.dartsByPlayer, [15, 15]);
    assert.throws(() => throwLabels(state, 'Miss'), /afgelopen/);
});

test('target and full-board endings finish only when their condition is met', () => {
    const target = capture.create({ threshold: 3, ending: 'target', targetLimit: 5 });
    throwLabels(target, 'T1', 'T2', 'T3', 'Miss', 'Miss', 'Miss', 'T4', 'T5');
    assert.equal(target.done, true);
    assert.equal(target.winner, 0);
    assert.deepEqual(capture.scores(target), [5, 0]);

    const full = capture.create({ threshold: 3, ending: 'full' });
    for (let number = 1; number <= 20; number++) throwLabels(full, `T${number}`);
    assert.equal(full.done, true);
    assert.deepEqual(capture.scores(full), [11, 9]);
    assert.equal(full.winner, 0);
});

test('invalid configurations and darts are rejected', () => {
    assert.throws(() => capture.create({ threshold: 4, ending: 'full' }), RangeError);
    assert.throws(() => capture.create({ threshold: 3, ending: 'rounds', roundLimit: 3 }), RangeError);
    assert.throws(() => capture.create({ threshold: 3, ending: 'target', targetLimit: 21 }), RangeError);
    const state = capture.create({ threshold: 3, ending: 'full' });
    assert.throws(() => capture.throwDart(state, null), TypeError);
    assert.equal(state.darts, 0);
});
