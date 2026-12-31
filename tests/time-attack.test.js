const test = require('node:test');
const assert = require('node:assert/strict');
const game = require('../www/js/time-attack');
const practice = require('../www/js/pro-practice');
const checkout = require('../www/js/checkout-engine');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('time attack counts exact hits and permits score entry while paused', () => {
    let state = game.create({ difficulty: 'amateur', minutes: 2, now: 1000 });
    game.throwDart(state, checkout.getDart('T20'), 2000);
    assert.equal(state.completedTargets, 1);
    assert.equal(state.challenge.label, 'Raak S19');
    game.throwDart(state, checkout.getDart('D19'), 3000);
    assert.equal(state.completedTargets, 1);
    assert.equal(game.pause(state, 11000), true);
    assert.equal(game.remaining(state, 100000), 110000);
    game.throwDart(state, checkout.getDart('S19'), 100000);
    assert.equal(state.completedTargets, 2);
    assert.equal(state.darts, 3);
    state = JSON.parse(JSON.stringify(state));
    game.resume(state, 101000);
    assert.equal(state.deadline, 211000);
    assert.equal(game.remaining(state, 201000), 10000);
    assert.throws(() => game.throwDart(state, checkout.getDart('Miss'), 211000), /tijd/);
});

test('paused clocks retain time through undo and reject invalid settings', () => {
    const state = game.create({ difficulty: 'professional', minutes: 5, now: 0 });
    assert.equal(state.challenge.label, 'Raak D20');
    game.throwDart(state, checkout.getDart('D20'), 1000);
    assert.equal(game.pause(state, 2000), true);
    const clock = { paused: state.paused, remainingMs: state.remainingMs, deadline: state.deadline };
    assert.equal(practice.undo(state), true);
    Object.assign(state, clock);
    assert.equal(state.completedTargets, 0);
    assert.equal(game.remaining(state, 999999), 298000);
    assert.throws(() => game.create({ difficulty: 'adaptive', minutes: 2 }), RangeError);
    assert.throws(() => game.create({ difficulty: 'beginner', minutes: 3 }), RangeError);
    const expired = game.create({ difficulty: 'beginner', minutes: 2, now: 0 });
    assert.equal(game.pause(expired, 120000), false);
});

test('controller ticks do not finish a paused timer', async () => {
    const source = fs.readFileSync(path.join(__dirname, '..', 'www', 'js', 'pro-practice.js'), 'utf8');
    const context = vm.createContext({ Date, setInterval, clearInterval });
    vm.runInContext(`${source}\nthis.Controller = ProPractice;`, context);
    const controller = new context.Controller();
    controller.state = game.create({ difficulty: 'beginner', minutes: 2, now: Date.now() - 1000 });
    game.pause(controller.state);
    let completed = false;
    controller.finishSession = async () => { completed = true; };
    controller.renderGame = () => {};
    await controller.tick();
    assert.equal(completed, false);
    assert.equal(controller.state.done, false);
});

test('timed games show a prominent remaining clock and bull-only targets show only bull buttons', () => {
    const source = fs.readFileSync(path.join(__dirname, '..', 'www', 'js', 'pro-practice.js'), 'utf8');
    const elements = new Map();
    const document = {
        getElementById(id) {
            if (!elements.has(id)) elements.set(id, {
                hidden: false, parentElement: { hidden: false },
                classList: { toggle() {} }, setAttribute() {}
            });
            return elements.get(id);
        },
        querySelectorAll() { return []; }
    };
    const context = vm.createContext({
        document, DartLabTimeAttack: game, Date: { now: () => 11000 },
        setInterval, clearInterval
    });
    vm.runInContext(`${source}\nthis.Controller = ProPractice;`, context);
    const controller = new context.Controller();
    controller.state = practice.create('timedBull', { minutes: 1 }, 1000);
    controller.renderGame();
    assert.equal(elements.get('proTimer').hidden, false);
    assert.equal(elements.get('proTimerValue').textContent, '0:50');
    for (const id of ['proSingles', 'proDoubles', 'proTriples']) {
        assert.equal(elements.get(id).parentElement.hidden, true);
    }

    controller.state = practice.create('timed180', { minutes: 1, threshold: 60 }, 1000);
    controller.renderGame();
    for (const id of ['proSingles', 'proDoubles', 'proTriples']) {
        assert.equal(elements.get(id).parentElement.hidden, false);
    }

    controller.state = game.create({ difficulty: 'professional', minutes: 2, now: 1000 });
    game.pause(controller.state, 11000);
    controller.state.challenge = { type: 'bullseye', label: 'Raak bullseye' };
    controller.renderGame();
    assert.equal(elements.get('proTimerValue').textContent, '1:50');
    assert.equal(elements.get('proTimerState').textContent, 'Gepauzeerd');
    assert.equal(elements.get('proSurvivalInputModes').hidden, true);
    assert.equal(elements.get('proSingles').parentElement.hidden, true);

    controller.state.challenge = { type: 'double', label: 'Raak D20' };
    controller.renderGame();
    assert.equal(elements.get('proSurvivalInputModes').hidden, false);
    assert.equal(elements.get('proSingles').parentElement.hidden, false);
});

test('other games restrict input only during their bull-only round', () => {
    const source = fs.readFileSync(path.join(__dirname, '..', 'www', 'js', 'pro-practice.js'), 'utf8');
    const elements = new Map();
    const document = {
        getElementById(id) {
            if (!elements.has(id)) elements.set(id, {
                hidden: false, parentElement: { hidden: false },
                classList: { toggle() {} }, setAttribute() {}
            });
            return elements.get(id);
        },
        querySelectorAll() { return []; }
    };
    const context = vm.createContext({ document, DartLabTimeAttack: game, Date, setInterval, clearInterval });
    vm.runInContext(`${source}\nthis.Controller = ProPractice;`, context);
    const controller = new context.Controller();
    controller.state = practice.create('bob', { startScore: 100 });
    controller.renderGame();
    assert.equal(elements.get('proDoubles').parentElement.hidden, false);
    controller.state.target = 21;
    controller.renderGame();
    assert.equal(elements.get('proDoubles').parentElement.hidden, true);
    assert.equal(elements.get('proTimer').hidden, true);
    controller.state.target = 20;
    controller.renderGame();
    assert.equal(elements.get('proDoubles').parentElement.hidden, false);
});
