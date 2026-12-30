const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function createApp() {
    const data = new Map();
    const messages = [];
    const element = { hidden: false, disabled: false };
    const context = vm.createContext({
        console: { ...console, error() {} },
        window: { addEventListener() {} },
        document: { addEventListener() {}, getElementById() { return element; } },
        localStorage: {
            getItem(key) { return data.get(key) || null; },
            setItem(key, value) { data.set(key, value); },
            removeItem(key) { data.delete(key); }
        },
        Caller: { score() {}, start() {} },
        CheckoutTrainer: class {},
        showToast(message) { messages.push(message); }
    });
    for (const file of ['statistics.js', 'game.js', 'x01.js', 'app.js']) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'www', 'js', file), 'utf8'), context);
    }
    vm.runInContext(`
        showToast = message => messages.push(message);
        updateGameScreen = () => {};
        showResults = () => {};
    `, vm.createContext(Object.assign(context, { messages })));
    return { context, data, messages, run: code => vm.runInContext(code, context) };
}

test('Half-It bewaart doel, positie, gemiste doelen en beurttotaal', () => {
    const app = createApp();
    app.run(`
        game = new HalfItGame();
        game.initGame(['Ana'], 'easy');
        halfItStatisticsGameId = 'game-1';
        currentThrows = [3, 0, 1];
        confirmThrows();
    `);
    const visit = app.run('Statistics.getVisits()[0]');
    assert.equal(visit.gameId, 'game-1');
    assert.equal(visit.target, 20);
    assert.equal(visit.visitPoints, 80);
    assert.equal(visit.scoreAfter, 80);
    assert.deepEqual(Array.from(visit.darts, dart => dart.onTarget), [true, false, true]);
    assert.equal(visit.darts[1].number, null);
    assert.equal(visit.darts[1].points, null);
    const third = app.run('Statistics.summarize(Statistics.getVisits()).positions[2]');
    assert.equal(third.hits, 1);
    assert.equal(third.total, 1);
});

test('Half-It bewaart gedeeltelijke mislukte opdrachten zonder ontbrekende pijlen te verzinnen', () => {
    const app = createApp();
    app.run(`
        game = new HalfItGame();
        game.initGame(['Ana', 'Bob'], 'easy');
        game.currentRoundIndex = 3;
        game.players[0].score = 100;
        halfItStatisticsGameId = 'game-2';
        window.specialThrows = [{ number: 20, multiplier: 3, points: 60 }, null, { number: 10, multiplier: 1, points: 10 }];
        processSpecialResult(false);
    `);
    const visit = app.run('Statistics.getVisits()[0]');
    assert.equal(visit.detail, 'partial');
    assert.equal(visit.visitPoints, null);
    assert.equal(visit.scoreAfter, 50);
    assert.equal(visit.darts[1], null);
    assert.equal(visit.darts[2].position, 3);
    assert.equal(app.run('Statistics.summarize(Statistics.getVisits()).darts'), 2);
});

test('Half-It bullronde bewaart missers en de halvering zonder een geraakt vak te verzinnen', () => {
    const app = createApp();
    app.run(`
        game = new HalfItGame();
        game.initGame(['Ana'], 'easy');
        game.currentRoundIndex = 14;
        game.players[0].score = 101;
        currentThrows = [0, 0, 0];
        confirmThrows();
    `);
    const visit = app.run('Statistics.getVisits()[0]');
    assert.equal(visit.target, 'bull');
    assert.equal(visit.visitPoints, 0);
    assert.equal(visit.scoreAfter, 50);
    assert.equal(visit.outcome, 'halved');
    assert.equal(visit.darts[0].number, null);
    assert.equal(visit.darts[0].onTarget, false);
});

test('X01 bewaart totaalinvoer zonder pijlen en registreert alleen werkelijk gebruikte pijlen bij bust', () => {
    const app = createApp();
    app.run(`
        var x = new X01Game();
        x.players = [{ name: 'Ana', remaining: 100 }, { name: 'Bob', remaining: 40 }];
        x.statisticsGameId = 'x01-1';
        x.renderMatch = () => {};
        x.inputMode = 'manual';
        x.endTurn(60, false, 40, '');
        x.inputMode = 'keyboard';
        x.keyboardDarts = [
            { label: 'T20', points: 60, isDouble: false },
            { label: 'S1', points: 1, isDouble: false },
            { label: 'S2', points: 2, isDouble: false }
        ];
        x.submitKeyboardVisit();
    `);
    const visits = app.run('Statistics.getVisits()');
    assert.equal(visits.length, 2);
    assert.equal(visits[0].detail, 'visit');
    assert.equal(visits[0].darts.length, 0);
    assert.equal(visits[0].visitPoints, 60);
    assert.equal(visits[1].outcome, 'bust');
    assert.equal(visits[1].scoreBefore, 40);
    assert.equal(visits[1].scoreAfter, 40);
    assert.equal(visits[1].visitPoints, 60);
    assert.equal(visits[1].darts.length, 1);
    assert.equal(visits[1].darts[0].label, 'T20');
    assert.equal(app.run('Statistics.summarize(Statistics.getVisits()).unknownDartVisits'), 1);
});

test('X01 toont wedstrijdvorm compact maar met de juiste leg- en setregels', () => {
    const app = createApp();
    assert.equal(app.run(`X01Game.describeMatchFormat({ mode: 'firstTo', sets: 2, legs: 5 })`),
        'First to 2 sets · 5 legs per set');
    assert.equal(app.run(`X01Game.describeMatchFormat({ mode: 'bestOf', sets: 3, legs: 5 })`),
        'Best of 3 sets · best of 5 legs per set');
    assert.equal(app.run(`X01Game.describeMatchFormat({ mode: 'firstTo', sets: 1, legs: 1 })`),
        'First to 1 leg');
});

test('X01 bewaart een checkout met minder dan drie pijlen als volledige pijlgegevens', () => {
    const app = createApp();
    app.run(`
        var x = new X01Game();
        x.players = [{ name: 'Ana', remaining: 40, legs: 0, sets: 0 }, { name: 'Bob', remaining: 100, legs: 0, sets: 0 }];
        x.statisticsGameId = 'x01-2';
        x.renderMatch = () => {};
        x.inputMode = 'keyboard';
        x.keyboardDarts = [{ label: 'D20', points: 40, isDouble: true }, null, null];
        x.submitKeyboardVisit();
    `);
    const visit = app.run('Statistics.getVisits()[0]');
    assert.equal(visit.outcome, 'checkout');
    assert.equal(visit.darts.length, 1);
    assert.equal(visit.scoreAfter, 0);
    assert.equal(app.run('Statistics.summarize(Statistics.getVisits()).unknownDartVisits'), 0);
});

test('Beschadigde opslag wordt niet overschreven en opslagfouten worden gemeld', () => {
    const app = createApp();
    app.data.set('halfItStatistics', '{');
    app.run("Statistics.recordVisit({ darts: [] })");
    assert.equal(app.data.get('halfItStatistics'), '{');
    assert.equal(app.messages.length, 1);
});
