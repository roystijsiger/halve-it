const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function createApp() {
    const data = new Map();
    const messages = [];
    const element = { hidden: false, disabled: false, classList: { toggle() {}, add() {}, remove() {} }, setAttribute() {} };
    const context = vm.createContext({
        console: { ...console, error() {} },
        window: { addEventListener() {}, scrollTo() {} },
        document: { addEventListener() {}, getElementById() { return element; } },
        localStorage: {
            getItem(key) { return data.get(key) || null; },
            setItem(key, value) { data.set(key, value); },
            removeItem(key) { data.delete(key); }
        },
        Caller: { score() {}, start() {} },
        CheckoutEngine: require('../www/js/checkout-engine.js'),
        CheckoutTrainer: class {},
        showToast(message) { messages.push(message); }
    });
    for (const file of ['players.js', 'statistics.js', 'game.js', 'x01.js', 'app.js']) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'www', 'js', file), 'utf8'), context);
    }
    vm.runInContext(`
        showToast = message => messages.push(message);
        var originalUpdateGameScreen = updateGameScreen;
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
        x.renderInput = () => {};
        x.inputMode = 'manual';
        x.endTurn(60, false, 40, '');
        x.inputMode = 'keyboard';
        x.keyboardDarts = [
            { label: 'T20', points: 60, isDouble: false },
            { label: 'S1', points: 1, isDouble: false },
            { label: 'S2', points: 2, isDouble: false }
        ];
        x.submitKeyboardVisit();
        x.answerCheckoutQuestion('skip');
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

test('X01 verwerkt een bustpijl direct en bewaart alleen daadwerkelijk ingevoerde pijlen', () => {
    for (const mode of ['keyboard', 'dartboard']) {
        const app = createApp();
        app.run(`
            var x = new X01Game();
            x.players = [{ name: 'Ana', remaining: 40 }, { name: 'Bob', remaining: 100 }];
            x.renderMatch = () => {};
            x.renderInput = () => {};
            x.setStatus = () => {};
            x.inputMode = '${mode}';
            x.selectDart({ label: 'S20', points: 20, isDouble: false });
            x.selectDart({ label: 'T20', points: 60, isDouble: false, coordinates: { x: 200, y: 100 } });
            x.answerCheckoutQuestion('skip');
        `);
        const visit = app.run('Statistics.getVisits()[0]');
        assert.equal(visit.outcome, 'bust');
        assert.equal(visit.visitPoints, 80);
        assert.equal(visit.scoreBefore, 40);
        assert.equal(visit.scoreAfter, 40);
        assert.deepEqual(Array.from(visit.darts, dart => dart.label), ['S20', 'T20']);
        assert.equal(app.run('x.currentPlayerIndex'), 1);
        assert.equal(app.run('x.players[0].remaining'), 40);
    }
});

test('X01 verwerkt ook direct bust bij 1 over of nul zonder dubbel', () => {
    for (const remaining of [20, 21]) {
        const app = createApp();
        app.run(`
            var x = new X01Game();
            x.players = [{ name: 'Ana', remaining: ${remaining} }, { name: 'Bob', remaining: 100 }];
            x.renderMatch = () => {};
            x.renderInput = () => {};
            x.inputMode = 'keyboard';
            x.selectDart({ label: 'S20', points: 20, isDouble: false });
            x.answerCheckoutQuestion('skip');
        `);
        assert.equal(app.run('Statistics.getVisits()[0].outcome'), 'bust');
        assert.equal(app.run('x.players[0].remaining'), remaining);
        assert.equal(app.run('x.currentPlayerIndex'), 1);
    }
});

test('X01 BUST-knop verzint geen ontbrekende score of pijlen', () => {
    for (const mode of ['manual', 'keyboard', 'dartboard']) {
        const app = createApp();
        app.run(`
            Statistics.store = { recordVisit: async () => ({ inserted: true }) };
            Statistics.visitsCache = [];
            var x = new X01Game();
            x.players = [{ name: 'Ana', remaining: 40 }, { name: 'Bob', remaining: 100 }];
            x.statisticsGameId = 'x01-bust';
            x.renderMatch = () => {};
            x.renderInput = () => {};
            x.inputMode = '${mode}';
            if (x.inputMode === 'manual') x.manualScore = '20';
            else x.keyboardDarts = [{ label: 'S20', points: 20, isDouble: false }, null, null];
            x.declareBust();
            x.answerCheckoutQuestion('skip');
        `);
        const visit = app.run('Statistics.getVisits()[0]');
        assert.equal(visit.outcome, 'bust');
        assert.equal(visit.scoreSource, 'unknown');
        assert.equal(visit.visitPoints, null);
        assert.equal(visit.dartsThrown, null);
        assert.equal(visit.detail, mode === 'manual' ? 'visit' : 'partial');
        assert.equal(visit.darts.length, mode === 'manual' ? 0 : 1);
        assert.equal(visit.scoreAfter, 40);
        assert.equal(app.run('x.players[0].lastVisit'), 'BUST');
        assert.equal(app.run('x.currentPlayerIndex'), 1);
    }
});

test('X01 BUST-knop overschrijft geen checkout of tegenstandersbeurt', () => {
    const app = createApp();
    app.run(`
        var x = new X01Game();
        x.players = [{ name: 'Ana', remaining: 40 }, { name: 'Bob', remaining: 100 }];
        x.inputMode = 'keyboard';
        x.keyboardDarts = [{ label: 'D20', points: 40, isDouble: true }, null, null];
        x.declareBust();
    `);
    assert.equal(app.run('Statistics.getVisits().length'), 0);
    assert.equal(app.run('x.currentPlayerIndex'), 0);
    app.run(`
        x.keyboardDarts = [null, null, null];
        x.players[0].kind = 'ai';
        x.declareBust();
    `);
    assert.equal(app.run('Statistics.getVisits().length'), 0);
    assert.equal(app.run('x.currentPlayerIndex'), 0);
});

test('X01 toont wedstrijdvorm compact maar met de juiste leg- en setregels', () => {
    const app = createApp();
    assert.equal(app.run(`X01Game.describeMatchFormat({ mode: 'firstTo', sets: 2, legs: 5 })`),
        'First to 2 sets · 5 legs/set');
    assert.equal(app.run(`X01Game.describeMatchFormat({ mode: 'bestOf', sets: 3, legs: 5 })`),
        'Best of 3 sets · best of 5 legs/set');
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
        x.renderInput = () => {};
        x.inputMode = 'keyboard';
        x.keyboardDarts = [{ label: 'D20', points: 40, isDouble: true }, null, null];
        x.submitKeyboardVisit();
    `);
    const visit = app.run('Statistics.getVisits()[0]');
    assert.equal(app.run('x.pendingCheckout'), null);
    assert.equal(visit.outcome, 'checkout');
    assert.equal(visit.darts.length, 1);
    assert.equal(visit.checkoutAttempts, 1);
    assert.equal(visit.scoreAfter, 0);
    assert.equal(app.run('Statistics.summarize(Statistics.getVisits()).unknownDartVisits'), 0);
});

test('X01 bewaart bordlocaties alleen voor werkelijk gebruikte pijlen', () => {
    const app = createApp();
    app.run(`
        var x = new X01Game();
        x.players = [{ name: 'Ana', remaining: 40 }, { name: 'Bob', remaining: 100 }];
        x.renderMatch = () => {};
        x.renderInput = () => {};
        x.inputMode = 'dartboard';
        x.keyboardDarts = [
            { label: 'S20', points: 20, isDouble: false, coordinates: { x: 200, y: 150 } },
            { label: 'T20', points: 60, isDouble: false, coordinates: { x: 200, y: 100 } },
            { label: 'S1', points: 1, isDouble: false, coordinates: { x: 220, y: 150 } }
        ];
        x.submitKeyboardVisit();
        x.answerCheckoutQuestion('skip');
    `);
    const visit = app.run('Statistics.getVisits()[0]');
    assert.equal(visit.outcome, 'bust');
    assert.equal(visit.darts.length, 2);
    assert.deepEqual({ ...visit.darts[1].coordinates }, { x: 200, y: 100 });
});

test('X01 vraagt alleen naar het totale pijlaantal als dubbelpogingen dat niet bepalen', () => {
    const app = createApp();
    app.run(`
        var x = new X01Game();
        x.players = [{ name: 'Ana', remaining: 40, legs: 0, sets: 0 }, { name: 'Bob', remaining: 100, legs: 0, sets: 0 }];
        x.statisticsGameId = 'finish';
        x.renderMatch = () => {};
        x.renderInput = () => {};
        x.persistCompletedLeg = () => {};
        x.manualScore = '40';
        x.submitManualScore();
        x.confirmManualFinish(true);
    `);
    assert.equal(app.run('x.pendingCheckout.stage'), 'attempts');
    app.run(`x.answerCheckoutQuestion('0');`);
    assert.equal(app.run('Statistics.getVisits().length'), 0);
    app.run(`x.answerCheckoutQuestion('2');`);
    assert.equal(app.run('x.pendingCheckout.stage'), 'darts');
    assert.deepEqual(Array.from(app.run(`X01Game.possibleCheckoutDartCounts(40, 2)`)), [2, 3]);
    app.run(`x.answerCheckoutQuestion('1');`);
    assert.equal(app.run('Statistics.getVisits().length'), 0);
    app.run(`x.answerCheckoutQuestion('3'); x.answerCheckoutQuestion('2');`);
    const visit = app.run('Statistics.getVisits()[0]');
    assert.equal(visit.dartsThrown, 3);
    assert.equal(visit.checkoutAttempts, 2);
    assert.equal(visit.checkoutOpportunity, true);
    assert.equal(app.run('Statistics.getVisits().length'), 1);
    assert.equal(app.run('Statistics.summarize(Statistics.getVisits()).checkout.attempts'), 2);
});

test('X01 leidt totaal en dubbelpogingen alleen af als ze eenduidig zijn', () => {
    const app = createApp();
    app.run(`
        var x = new X01Game();
        x.players = [{name:'Ana', remaining:60, legs:0, sets:0}, {name:'Bob', remaining:100, legs:0, sets:0}];
        x.renderMatch = () => {}; x.renderInput = () => {}; x.persistCompletedLeg = () => {};
        x.careerMatch = {matchId:'career'};
        x.players[0].careerStats = {points:0, darts:0, complete:true};
        x.manualScore = '60'; x.submitManualScore(); x.confirmManualFinish(true);
    `);
    assert.equal(app.run('x.pendingCheckout.stage'), 'attempts');
    app.run(`x.answerCheckoutQuestion('2');`);
    assert.equal(app.run('x.pendingCheckout'), null);
    assert.equal(app.run('Statistics.getVisits()[0].dartsThrown'), 3);
    assert.equal(app.run('Statistics.getVisits()[0].checkoutAttempts'), 2);
    assert.equal(app.run('x.players[0].careerStats.darts'), 3);

    app.run(`
        var y = new X01Game();
        y.players = [{name:'Ana', remaining:170, legs:0, sets:0}, {name:'Bob', remaining:100, legs:0, sets:0}];
        y.renderMatch = () => {}; y.renderInput = () => {}; y.persistCompletedLeg = () => {};
        y.manualScore = '170'; y.submitManualScore(); y.confirmManualFinish(true);
    `);
    assert.equal(app.run('y.pendingCheckout'), null);
    assert.equal(app.run('Statistics.getVisits()[1].dartsThrown'), 3);
    assert.equal(app.run('Statistics.getVisits()[1].checkoutAttempts'), 1);
});

test('X01 bewaart onbekende antwoorden en hervat een openstaande totaalvraag', () => {
    const app = createApp();
    app.run(`
        var x = new X01Game();
        x.players = [{name:'Ana', remaining:40, legs:0, sets:0}, {name:'Bob', remaining:100, legs:0, sets:0}];
        x.startingScore = 301; x.statisticsGameId = 'resume-finish';
        x.renderMatch = () => {}; x.renderInput = () => {}; x.persistCompletedLeg = () => {};
        x.manualScore = '40'; x.submitManualScore(); x.confirmManualFinish(true);
        x.answerCheckoutQuestion('skip');
        var state = JSON.parse(JSON.stringify(x.checkpointState()));
        var y = new X01Game();
        y.renderMatch = () => {}; y.renderInput = () => {}; y.showScreen = () => {};
        y.setInputMode = () => {}; y.scheduleOpponentTurn = () => {}; y.persistCompletedLeg = () => {};
        y.resume({id:'resume-finish'}, {state});
    `);
    assert.equal(app.run('y.pendingCheckout.stage'), 'darts');
    assert.equal(app.run('y.pendingCheckout.attempts'), null);
    app.run(`y.answerCheckoutQuestion('2'); y.answerCheckoutQuestion('2');`);
    const visit = app.run('Statistics.getVisits()[0]');
    assert.equal(visit.dartsThrown, 2);
    assert.equal(visit.checkoutAttempts, null);
    assert.equal(app.run('Statistics.getVisits().length'), 1);
});

test('X01 blijft oudere checkpoints met de oorspronkelijke vraagvolgorde verwerken', () => {
    const app = createApp();
    app.run(`
        var x = new X01Game();
        x.players = [{name:'Ana', remaining:40, legs:0, sets:0}, {name:'Bob', remaining:100, legs:0, sets:0}];
        x.startingScore = 301; x.statisticsGameId = 'legacy-finish';
        x.renderMatch = () => {}; x.renderInput = () => {}; x.persistCompletedLeg = () => {};
        x.pendingCheckout = {stage:'darts', points:40, outcome:'checkout', remaining:0,
            message:'', dartsUsed:null, maxAttempts:3, visitId:'legacy-visit'};
        var state = JSON.parse(JSON.stringify(x.checkpointState()));
        var y = new X01Game();
        y.renderMatch = () => {}; y.renderInput = () => {}; y.showScreen = () => {};
        y.setInputMode = () => {}; y.scheduleOpponentTurn = () => {}; y.persistCompletedLeg = () => {};
        y.resume({id:'legacy-finish'}, {state});
        y.answerCheckoutQuestion('2');
    `);
    assert.equal(app.run('y.pendingCheckout.stage'), 'attempts');
    app.run(`y.answerCheckoutQuestion('1');`);
    assert.equal(app.run('Statistics.getVisits()[0].dartsThrown'), 2);
    assert.equal(app.run('Statistics.getVisits()[0].checkoutAttempts'), 1);
});

test('X01 respecteert echte pijlvolgorde, bull en mogelijke aantallen', () => {
    const app = createApp();
    app.run(`
        var x = new X01Game();
        x.players = [{ name: 'Ana', remaining: 100, legs: 0, sets: 0 }, { name: 'Bob', remaining: 100, legs: 0, sets: 0 }];
        x.renderMatch = () => {};
        x.renderInput = () => {};
        x.persistCompletedLeg = () => {};
        x.inputMode = 'dartboard';
        x.keyboardDarts = [
            { label: 'T20', points: 60, isDouble: false },
            { label: 'S20', points: 20, isDouble: false },
            { label: 'D10', points: 20, isDouble: true }
        ];
        x.submitKeyboardVisit();
    `);
    assert.equal(app.run('x.pendingCheckout.maxAttempts'), 2);
    app.run(`x.answerCheckoutQuestion('3');`);
    assert.equal(app.run('Statistics.getVisits().length'), 0);
    app.run(`x.answerCheckoutQuestion('1');`);
    assert.equal(app.run('Statistics.getVisits()[0].checkoutAttempts'), 1);
    assert.equal(app.run(`X01Game.possibleCheckoutAttempts(50, 'checkout', 50,
        Object.assign([{label:'DBull', points:50, isDouble:true}], {complete:true}))`), 1);
});

test('X01 vraagt alleen naar een mogelijke finishdubbel en houdt nul en onbekend apart', () => {
    const app = createApp();
    const cases = app.run(`[
        X01Game.possibleCheckoutAttempts(171, 'scored', 60, []),
        X01Game.possibleCheckoutAttempts(169, 'scored', 60, []),
        X01Game.possibleCheckoutAttempts(100, 'scored', 0, []),
        X01Game.possibleCheckoutAttempts(100, 'scored', 60, []),
        X01Game.possibleCheckoutAttempts(170, 'scored', 137, Object.assign([
            {points:60,isDouble:false}, {points:57,isDouble:false}, {points:20,isDouble:false}
        ], {complete:true}))
    ]`);
    assert.deepEqual(Array.from(cases), [0, 0, 0, 2, 0]);
    app.run(`
        var x = new X01Game();
        x.players = [{ name: 'Ana', remaining: 40 }, { name: 'Bob', remaining: 100 }];
        x.renderMatch = () => {}; x.renderInput = () => {};
        x.manualScore = '0'; x.submitManualScore();
        x.answerCheckoutQuestion('0');
        x.currentPlayerIndex = 0;
        x.manualScore = '0'; x.submitManualScore();
        x.answerCheckoutQuestion('skip');
    `);
    const visits = app.run('Statistics.getVisits()');
    assert.equal(visits[0].checkoutAttempts, 0);
    assert.equal(visits[1].checkoutAttempts, null);
    const summary = app.run('Statistics.summarize(Statistics.getVisits()).checkout');
    assert.equal(summary.recordedVisits, 1);
    assert.equal(summary.skippedVisits, 1);
    assert.equal(summary.attempts, 0);
});

test('X01 hervat een open checkoutvraag en registreert een herhaalde beurt niet tweemaal', () => {
    const app = createApp();
    app.run(`
        var x = new X01Game();
        x.players = [{ name: 'Ana', remaining: 40, legs: 0, sets: 0 }, { name: 'Bob', remaining: 100, legs: 0, sets: 0 }];
        x.statisticsGameId = 'resume'; x.startingScore = 301;
        x.renderMatch = () => {}; x.renderInput = () => {};
        x.manualScore = '0'; x.submitManualScore();
        var state = JSON.parse(JSON.stringify(x.checkpointState()));
        x.answerCheckoutQuestion('2');
        var y = new X01Game();
        y.renderMatch = () => {}; y.renderInput = () => {}; y.showScreen = () => {};
        y.setInputMode = () => {}; y.scheduleOpponentTurn = () => {};
        y.resume({id:'resume'}, {state});
    `);
    assert.equal(app.run('y.pendingCheckout.stage'), 'attempts');
    assert.equal(app.run('y.isLocked'), true);
    app.run(`y.answerCheckoutQuestion('2');`);
    assert.equal(app.run('Statistics.getVisits().length'), 1);
    assert.equal(app.run('y.currentPlayerIndex'), 1);
    app.run(`
        delete state.pendingCheckout;
        var old = new X01Game();
        old.pendingCheckout = {stage:'attempts'};
        old.renderMatch = () => {}; old.showScreen = () => {};
        old.setInputMode = () => {}; old.scheduleOpponentTurn = () => {};
        old.resume({id:'old'}, {state});
    `);
    assert.equal(app.run('old.pendingCheckout'), null);
    app.run(`state.pendingCheckout = {stage:'darts', outcome:'checkout', points:null,
        remaining:0, message:'', visitId:'bad', dartsUsed:null, maxAttempts:3};`);
    assert.throws(() => app.run(`old.resume({id:'invalid'}, {state})`), /ongeldig/);
});

test('X01 weigert onmogelijke finishes en telt een directe bust als geregistreerde poging', () => {
    const app = createApp();
    app.run(`
        var x = new X01Game();
        x.players = [{name:'Ana', remaining:169}, {name:'Bob', remaining:100}];
        x.renderMatch = () => {}; x.renderInput = () => {};
        x.manualScore = '169'; x.submitManualScore(); x.confirmManualFinish(true);
    `);
    assert.match(app.run('x.statusMessage'), /niet met drie pijlen/);
    assert.equal(app.run('x.pendingManualScore'), 169);
    app.run(`
        x.pendingManualScore = null; x.players[0].remaining = 40;
        x.inputMode = 'keyboard';
        x.selectDart({label:'T20', points:60, isDouble:false});
    `);
    assert.equal(app.run('x.pendingCheckout.maxAttempts'), 1);
    app.run(`x.answerCheckoutQuestion('2');`);
    assert.equal(app.run('Statistics.getVisits().length'), 0);
    app.run(`x.answerCheckoutQuestion('1');`);
    assert.equal(app.run('Statistics.getVisits()[0].outcome'), 'bust');
    assert.equal(app.run('Statistics.getVisits()[0].checkoutAttempts'), 1);
    assert.equal(app.run('x.currentPlayerIndex'), 1);
});

test('X01-checkoutpercentage gebruikt uitsluitend volledig ingevulde menselijke beurten', () => {
    const app = createApp();
    const summary = app.run(`Statistics.summarize([
        {game:'x01', darts:[], visitPoints:40, outcome:'checkout', checkoutOpportunity:true, checkoutAttempts:2},
        {game:'x01', darts:[], visitPoints:0, outcome:'scored', checkoutOpportunity:true, checkoutAttempts:1},
        {game:'x01', darts:[], visitPoints:40, outcome:'checkout', checkoutOpportunity:true, checkoutAttempts:null},
        {game:'x01', darts:[], visitPoints:40, outcome:'checkout'},
        {game:'half-it', darts:[], visitPoints:40, outcome:'checkout', checkoutOpportunity:true, checkoutAttempts:1}
    ]).checkout`);
    assert.equal(summary.successes, 1);
    assert.equal(summary.attempts, 3);
    assert.equal(summary.recordedVisits, 2);
    assert.equal(summary.skippedVisits, 1);
    assert.equal(summary.untrackedVisits, 1);
});

test('Half-It registreert daadwerkelijke bordtreffers naast het doel zonder extra score', () => {
    const app = createApp();
    app.run(`
        game = new HalfItGame();
        game.initGame(['Ana'], 'easy');
        halfItBoardMode = true;
        updateThrowDisplay = () => {};
        selectHalfItBoardDart({ label: 'T20', points: 60, coordinates: { x: 200, y: 100 } });
        selectHalfItBoardDart({ label: 'S1', points: 1, coordinates: { x: 220, y: 100 } });
        selectHalfItBoardDart({ label: 'Miss', points: 0 });
        currentThrowIndex = 0;
        selectHalfItBoardDart({ label: 'T20', points: 60, coordinates: { x: 200, y: 100 } });
        confirmThrows();
    `);
    const visit = app.run('Statistics.getVisits()[0]');
    assert.equal(visit.visitPoints, 60);
    assert.equal(visit.scoreAfter, 60);
    assert.equal(visit.darts[1].number, 1);
    assert.equal(visit.darts[1].onTarget, false);
    assert.deepEqual({ ...visit.darts[1].coordinates }, { x: 220, y: 100 });
    assert.equal('coordinates' in visit.darts[2], false);
});

test('Half-It slaat locaties voor bull en speciale opdrachten op en overschrijft oude invoer', () => {
    const app = createApp();
    app.run(`
        game = new HalfItGame();
        game.initGame(['Ana'], 'easy');
        game.currentRoundIndex = 14;
        halfItBoardMode = true;
        updateThrowDisplay = () => {};
        selectHalfItBoardDart({ label: 'DBull', points: 50, coordinates: { x: 200, y: 200 } });
        currentThrowIndex = 0;
        addThrow(25);
        selectHalfItBoardDart({ label: 'Bull', points: 25, coordinates: { x: 200, y: 210 } });
        selectHalfItBoardDart({ label: 'Miss', points: 0 });
        confirmThrows();
    `);
    const bull = app.run('Statistics.getVisits()[0]');
    assert.equal(bull.visitPoints, 50);
    assert.equal('coordinates' in bull.darts[0], false);
    assert.deepEqual({ ...bull.darts[1].coordinates }, { x: 200, y: 210 });

    app.run(`
        game.initGame(['Ana'], 'easy');
        game.currentRoundIndex = 3;
        game.specialMissions[0] = { type: 'specific_double', number: 20 };
        window.specialThrows = [null, null, null];
        specialBoardIndex = 0;
        checkAllThrowsFilled = () => {};
        updateHalfItBoardEnabled = () => {};
        selectHalfItBoardDart({ label: 'D20', points: 40, coordinates: { x: 200, y: 35 } });
        selectHalfItBoardDart({ label: 'Miss', points: 0 });
        selectHalfItBoardDart({ label: 'D20', points: 40, coordinates: { x: 200, y: 35 } });
        processSpecialResult(true);
    `);
    const special = app.run('Statistics.getVisits()[1]');
    assert.equal(special.outcome, 'scored');
    assert.equal(special.scoreAfter, 80);
    assert.deepEqual({ ...special.darts[0].coordinates }, { x: 200, y: 35 });
});

test('recente pijlen tellen ook pijlen zonder locatie en negeren onbekende worpen', () => {
    const app = createApp();
    const result = app.run(`Statistics.recentDarts([
        { darts: [{ position: 1, coordinates: { x: 1, y: 2 } }, null] },
        { darts: [{ position: 2 }, { position: 3, coordinates: { x: 3, y: 4 } }] }
    ], 2)`);
    assert.deepEqual(Array.from(result, dart => dart.position), [2, 3]);
});

test('heatmap begrenst de selectie vóór het filteren op beschikbare locaties', () => {
    const app = createApp();
    const result = app.run(`
        var image;
        var canvas = { width: 100, height: 100, getContext: () => ({
            createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
            putImageData: value => { image = value; }
        }) };
        var summary = {};
        document.getElementById = id => ({
            heatmapLimit: { value: '2' }, heatmapCanvas: canvas, heatmapSummary: summary
        }[id]);
        renderHeatmap([{ darts: [
            { coordinates: { x: 200, y: 100 } },
            { coordinates: { x: 399, y: 399 } },
            { onTarget: false }
        ] }]);
        ({ text: summary.textContent, painted: image.data.some(value => value !== 0) });
    `);
    assert.match(result.text, /^0 van 2 pijlen op de kaart; 1 zonder locatie, 1 buiten het scorebord/);
    assert.equal(result.painted, false);
});

test('Half-It bord neemt bij wisselen de eerstvolgende lege speciale worp', () => {
    const app = createApp();
    const index = app.run(`
        game = new HalfItGame();
        game.initGame(['Ana'], 'easy');
        game.currentRoundIndex = 3;
        window.specialThrows = [{ number: 20 }, null, null];
        document.getElementById = () => ({ classList: { toggle() {} }, setAttribute() {} });
        document.querySelector = () => ({ style: {} });
        updateHalfItBoardEnabled = () => {};
        setHalfItBoardMode(true);
        specialBoardIndex;
    `);
    assert.equal(index, 1);
});

test('Half-It toont de juiste bevestigingsknoppen en zet de bordmodus per ronde', () => {
    const app = createApp();
    const result = app.run(`
        var elements = new Map();
        function getElement(id) {
            if (!elements.has(id)) elements.set(id, {
                style: {},
                classList: {
                    states: {},
                    toggle(name, enabled) { this.states[name] = enabled; },
                    add() {}, remove() {}
                },
                setAttribute() {},
                querySelectorAll() { return []; }
            });
            return elements.get(id);
        }
        document.getElementById = getElement;
        document.querySelector = () => getElement('throw-buttons');
        updateGameScreen = originalUpdateGameScreen;
        game = new HalfItGame();
        game.initGame(['Ana'], 'easy');
        game.players[0].inputMode = 'dartboard';
        updateThrowDisplay = () => {};
        updateNextRoundPreview = () => {};
        setupSpecialMissionInput = () => {};
        updateGameScreen();
        var normalHidden = getElement('halfItSpecialButtons').hidden;
        var boardMode = getElement('gameScreen').classList.states['dartboard-mode'];
        game.currentRoundIndex = 3;
        updateGameScreen();
        ({ normalHidden, boardMode, specialHidden: getElement('halfItSpecialButtons').hidden });
    `);
    assert.equal(result.normalHidden, true);
    assert.equal(result.boardMode, true);
    assert.equal(result.specialHidden, false);
});

test('Half-It kleurdoelen komen overeen met het getekende bord inclusief bull', () => {
    const app = createApp();
    assert.equal(app.run("new HalfItGame().checkColorMatch(20, 2, 'red')"), true);
    assert.equal(app.run("new HalfItGame().checkColorMatch(5, 1, 'white')"), true);
    assert.equal(app.run("new HalfItGame().checkColorMatch(5, 3, 'green')"), true);
    assert.equal(app.run("new HalfItGame().checkColorMatch(25, 1, 'green')"), true);
    assert.equal(app.run("new HalfItGame().checkColorMatch(25, 2, 'red')"), true);
});

test('Half-It bord bewaart ook treffers buiten het doel met hun locatie', () => {
    const app = createApp();
    app.run(`
        game = new HalfItGame();
        game.initGame(['Ana'], 'easy');
        game.currentRoundIndex = 3;
        game.specialMissions[0] = { type: 'even' };
        game.players[0].score = 100;
        window.specialThrows = [null, null, null];
        specialBoardIndex = 0;
        halfItBoardMode = true;
        checkAllThrowsFilled = () => {};
        updateHalfItBoardEnabled = () => {};
        selectHalfItBoardDart({ label: 'D1', points: 2, coordinates: { x: 220, y: 40 } });
    `);
    assert.equal(app.run('window.specialThrows[0].number'), 1);
    assert.equal(app.run('window.specialThrows[0].onTarget'), false);
    app.run(`
        selectHalfItBoardDart({ label: 'D2', points: 4 });
        selectHalfItBoardDart({ label: 'Miss', points: 0 });
    `);
    assert.equal(app.run('window.specialThrows[1].number'), 2);
    assert.equal(app.run('window.specialThrows[2].number'), 0);
    assert.equal(app.run('window.specialThrows[2].onTarget'), false);
    app.run(`processSpecialResult(true);`);
    const visit = app.run('Statistics.getVisits()[0]');
    assert.equal(visit.scoreAfter, 104);
    assert.deepEqual({ ...visit.darts[0].coordinates }, { x: 220, y: 40 });
    assert.deepEqual(Array.from(visit.darts, dart => dart.onTarget), [false, true, false]);
    assert.equal(app.run("isHalfItSpecialTarget({ type: 'odd' }, 0, 'D1')"), true);
    assert.equal(app.run("isHalfItSpecialTarget({ type: 'even' }, 0, 'Bull')"), false);
    assert.equal(app.run("isHalfItSpecialTarget({ type: 'color', color: 'green' }, 0, 'Bull')"), true);
    assert.equal(app.run("isHalfItSpecialTarget({ type: 'color', color: 'green' }, 0, 'DBull')"), false);
    assert.equal(app.run("isHalfItSpecialTarget({ type: 'sequence', sequence: ['red', 'green', 'red'] }, 1, 'Bull')"), true);
    assert.equal(app.run("isHalfItSpecialTarget({ type: 'sequence', sequence: ['red', 'green', 'red'] }, 0, 'Bull')"), false);
    assert.equal(app.run("isHalfItSpecialTarget({ type: 'doubles', count: 1 }, 0, 'DBull')"), true);
    assert.equal(app.run("isHalfItSpecialTarget({ type: 'triples', count: 1 }, 0, 'D20')"), false);
    assert.equal(app.run("isHalfItSpecialTarget({ type: 'specific_double', number: 20 }, 0, 'D19')"), false);
    assert.equal(app.run("isHalfItSpecialTarget({ type: 'specific_triple', number: 20 }, 0, 'T20')"), true);
    const keyboard = app.run("generateKeyboardHTML({ type: 'specific_double', number: 20 }, 0)");
    assert.match(keyboard, /disabled>D19<\/button>/);
    assert.match(keyboard, /"[^>]*>D20<\/button>/);
    assert.doesNotMatch(keyboard, /disabled>D20<\/button>/);
    assert.equal(app.run(`game.validateSpecialMission([
        {number:25,multiplier:1,points:25}, {number:0,multiplier:0,points:0},
        {number:0,multiplier:0,points:0}
    ], {type:'odd'}).success`), false);
});

test('X01 onthoudt per speler de keuze bij beurtwissel, nieuwe leg en nieuw spel', () => {
    const app = createApp();
    const result = app.run(`
        var x = new X01Game();
        x.players = [
            { name: 'Ana', remaining: 301, inputMode: 'manual' },
            { name: 'Bob', remaining: 301, inputMode: 'manual' }
        ];
        x.renderInput = () => {};
        x.renderMatch = () => {};
        x.selectInputMode('dartboard');
        x.endTurn(0, false, 301, '');
        var bobDefault = x.inputMode;
        x.selectInputMode('keyboard');
        x.endTurn(0, false, 301, '');
        var anaAgain = x.inputMode;
        x.legStarterIndex = 0;
        x.startLeg();
        ({
            bobDefault, anaAgain, nextLeg: x.inputMode,
            anaSaved: PlayerNames.getInputMode(' ANA ', 'x01'),
            bobSaved: PlayerNames.getInputMode('Bob', 'x01'),
            otherGame: PlayerNames.getInputMode('Ana', 'half-it')
        });
    `);
    assert.equal(result.bobDefault, 'manual');
    assert.equal(result.anaAgain, 'dartboard');
    assert.equal(result.nextLeg, 'keyboard');
    assert.equal(result.anaSaved, 'dartboard');
    assert.equal(result.bobSaved, 'keyboard');
    assert.equal(result.otherGame, null);
});

test('Half-It laadt en bewaart de invoermethode onafhankelijk per speler', () => {
    const app = createApp();
    const result = app.run(`
        PlayerNames.saveInputMode('Ana', 'half-it', 'dartboard');
        game = new HalfItGame();
        game.initGame(['Ana', 'Bob'], 'easy');
        showScreen = () => {};
        updateGameScreen = () => {};
        startGame();
        var initial = game.players.map(player => player.inputMode);
        setHalfItBoardMode = () => {};
        game.currentPlayerIndex = 1;
        selectHalfItBoardMode(true);
        ({ initial, ana: game.players[0].inputMode, bob: PlayerNames.getInputMode('Bob', 'half-it') });
    `);
    assert.deepEqual(Array.from(result.initial), ['dartboard', 'buttons']);
    assert.equal(result.ana, 'dartboard');
    assert.equal(result.bob, 'dartboard');
});

test('beschadigde invoervoorkeuren worden niet overschreven en fouten worden gemeld', () => {
    const app = createApp();
    app.data.set('halfItPlayerInputModes', '{');
    app.run("PlayerNames.saveInputMode('Ana', 'x01', 'dartboard')");
    assert.equal(app.data.get('halfItPlayerInputModes'), '{');
    assert.equal(app.messages.length, 1);
});

test('Beschadigde opslag wordt niet overschreven en opslagfouten worden gemeld', () => {
    const app = createApp();
    app.data.set('halfItStatistics', '{');
    app.run("Statistics.recordVisit({ darts: [] })");
    assert.equal(app.data.get('halfItStatistics'), '{');
    assert.equal(app.messages.length, 1);
});
