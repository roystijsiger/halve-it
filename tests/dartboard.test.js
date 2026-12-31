const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Dartboard = require('../www/js/dartboard');

function point(radius, degrees) {
    const angle = degrees * Math.PI / 180;
    return [200 + radius * Math.sin(angle), 200 - radius * Math.cos(angle)];
}

test('maps all board sectors and scoring rings to darts', () => {
    Dartboard.NUMBERS.forEach((number, index) => {
        for (const [radius, prefix, multiplier] of [[50, 'S', 1], [103, 'T', 3], [130, 'S', 1], [166, 'D', 2]]) {
            assert.deepEqual(Dartboard.hit(...point(radius, index * 18)), {
                label: `${prefix}${number}`, points: number * multiplier, isDouble: multiplier === 2
            });

        }
    });
    assert.deepEqual(Dartboard.hit(200, 200), { label: 'DBull', points: 50, isDouble: true });
    assert.deepEqual(Dartboard.hit(200, 210), { label: 'Bull', points: 25, isDouble: false });
    assert.deepEqual(Dartboard.hit(200, 371), { label: 'Miss', points: 0, isDouble: false });
    assert.equal(Dartboard.hit(...point(100, 8.9)).label, 'T20');
    assert.equal(Dartboard.hit(...point(100, 9.1)).label, 'T1');
    assert.equal(Dartboard.hit(200, 101).label, 'T20');
    assert.equal(Dartboard.hit(200, 92).label, 'S20');
});

test('target filter dims and restores segments on both board and magnifier', () => {
    const makeSegment = label => ({
        getAttribute: () => label,
        classList: { toggle(name, value) { this[name] = value; } }
    });
    const main = [makeSegment('S1'), makeSegment('D2')];
    const zoom = [makeSegment('S1'), makeSegment('D2')];
    const board = Object.create(Dartboard.prototype);
    board.board = { querySelectorAll: () => main };
    board.zoom = { querySelectorAll: () => zoom };
    board.setTargetFilter(label => label === 'D2');
    assert.equal(main[0].classList['dartboard-off-target'], true);
    assert.equal(main[1].classList['dartboard-off-target'], false);
    assert.equal(zoom[0].classList['dartboard-off-target'], true);
    board.setTargetFilter(null);
    assert.equal(main[0].classList['dartboard-off-target'], false);
    assert.equal(zoom[0].classList['dartboard-off-target'], false);
});

test('dragging tracks the pointer and cancellation does not add a dart', () => {
    const board = Object.create(Dartboard.prototype);
    let captured = false;
    let selected;
    board.board = {
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }),
        setPointerCapture: () => { captured = true; },
        hasPointerCapture: () => captured,
        releasePointerCapture: () => { captured = false; }
    };
    board.wrap = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }) };
    board.loupe = { hidden: true, offsetWidth: 120, style: {} };
    board.zoom = { setAttribute: (name, value) => { board.viewBox = value; } };
    board.preview = {};
    board.enabled = true;
    board.onSelect = dart => { selected = dart; };
    const event = (x, y) => ({ isPrimary: true, button: 0, pointerId: 1, clientX: x, clientY: y });

    board.start(event(200, 100));
    board.move(event(230, 130));
    assert.equal(board.viewBox, '182 82 96 96');
    assert.equal(board.loupe.hidden, false);
    board.finish(event(230, 130));
    assert.equal(selected.label, 'S1');
    assert.deepEqual(selected.coordinates, { x: 230, y: 130 });
    assert.equal(board.loupe.hidden, true);

    selected = null;
    board.start(event(200, 200));
    board.cancel();
    board.finish(event(200, 200));
    assert.equal(selected, null);
});

test('dartboard and keyboard share darts, checkout rules and recorded details', () => {
    const elements = new Map();
    const document = {
        getElementById(id) {
            if (!elements.has(id)) elements.set(id, {
                classList: { toggle() {} },
                setAttribute() {},
                hidden: false,
                disabled: false
            });
            return elements.get(id);
        }
    };
    let visit;
    const context = {
        document,
        window: {},
        Statistics: { recordVisit: value => { visit = value; } }
    };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'www', 'js', 'x01.js'), 'utf8'), context);
    const game = new context.window.X01Game();
    game.players = [{ name: 'Test', remaining: 40 }];
    game.renderInput = () => {};
    game.setStatus = () => {};
    game.setInputMode('dartboard');
    game.selectDart(Dartboard.hit(...point(50, 0)));
    game.selectDart(Dartboard.hit(...point(50, 18)));
    assert.equal(game.evaluateKeyboardDarts().type, 'continue');
    game.setInputMode('keyboard');
    assert.equal(game.keyboardDarts[0].label, 'S20');
    game.clearLast();
    game.setInputMode('dartboard');
    game.selectDart(Dartboard.hit(...point(166, 108)));
    assert.equal(game.evaluateKeyboardDarts().type, 'checkout');
    game.recordVisit(40, 'checkout', 0);
    assert.equal(visit.detail, 'darts');
    assert.deepEqual(Array.from(visit.darts, dart => dart.label), ['S20', 'D10']);
});

test('X01 enables the persistent action bar only for dartboard input', () => {
    const elements = new Map();
    const makeElement = () => ({
        classList: {
            states: {},
            toggle(name, enabled) { this.states[name] = enabled; }
        },
        firstChild: {},
        setAttribute() {}
    });
    const document = {
        getElementById(id) {
            if (!elements.has(id)) elements.set(id, makeElement());
            return elements.get(id);
        },
        querySelector: () => makeElement(),
        querySelectorAll: () => []
    };
    const context = { document, window: {} };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'www', 'js', 'x01.js'), 'utf8'), context);
    const game = new context.window.X01Game();
    game.inputMode = 'dartboard';
    game.renderInput();
    assert.equal(document.getElementById('x01InputPanel').classList.states['dartboard-mode'], true);
    game.inputMode = 'keyboard';
    game.renderInput();
    assert.equal(document.getElementById('x01InputPanel').classList.states['dartboard-mode'], false);
});
