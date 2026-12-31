const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function createApp() {
    const data = new Map();
    const messages = [];
    const element = { hidden: false, disabled: false, classList: { toggle() {} }, setAttribute() {} };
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
    `);
    const visit = app.run('Statistics.getVisits()[0]');
    assert.equal(visit.outcome, 'bust');
    assert.equal(visit.darts.length, 2);
    assert.deepEqual({ ...visit.darts[1].coordinates }, { x: 200, y: 100 });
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

test('Half-It bord staat bij doelopdrachten alleen passende vakken en MISS toe', () => {
    const app = createApp();
    app.run(`
        game = new HalfItGame();
        game.initGame(['Ana'], 'easy');
        game.currentRoundIndex = 3;
        game.specialMissions[0] = { type: 'even' };
        window.specialThrows = [null, null, null];
        specialBoardIndex = 0;
        halfItBoardMode = true;
        checkAllThrowsFilled = () => {};
        updateHalfItBoardEnabled = () => {};
        selectHalfItBoardDart({ label: 'D1', points: 2 });
    `);
    assert.equal(app.run('window.specialThrows[0]'), null);
    assert.match(app.messages[0], /MISS/);
    app.run(`
        selectHalfItBoardDart({ label: 'D2', points: 4 });
        selectHalfItBoardDart({ label: 'Miss', points: 0 });
    `);
    assert.equal(app.run('window.specialThrows[0].number'), 2);
    assert.equal(app.run('window.specialThrows[1].number'), 0);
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
