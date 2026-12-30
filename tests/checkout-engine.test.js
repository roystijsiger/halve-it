const test = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../www/js/checkout-engine');

const labels = route => route && route.map(dart => dart.label);
const targets = [
    { label: 'Miss', points: 0, isDouble: false },
    { label: 'Bull', points: 25, isDouble: false },
    { label: 'DBull', points: 50, isDouble: true }
];
for (let n = 1; n <= 20; n++) {
    targets.push({ label: `S${n}`, points: n, isDouble: false });
    targets.push({ label: `D${n}`, points: n * 2, isDouble: true });
    targets.push({ label: `T${n}`, points: n * 3, isDouble: false });
}
const finishers = targets.filter(dart => dart.isDouble);

function referenceRoutes(score, count) {
    const result = [];
    function visit(remaining, left, prefix) {
        for (const dart of finishers) {
            if (dart.points === remaining) result.push([...prefix, dart.label].join('|'));
        }
        if (left > 1) {
            for (const dart of targets) {
                if (remaining - dart.points >= 2) visit(remaining - dart.points, left - 1, [...prefix, dart.label]);
            }
        }
    }
    visit(score, count, []);
    return result.sort();
}

test('all scores and dart counts enumerate every legal route and recommend only legal routes', () => {
    for (let score = 2; score <= 170; score++) {
        for (let count = 1; count <= 3; count++) {
            const expected = referenceRoutes(score, count);
            const routes = engine.getAllValidCheckouts(score, count);
            assert.deepEqual(routes.map(route => labels(route).join('|')).sort(), expected, `${score}/${count}`);
            assert.equal(engine.isCheckable(score, count), expected.length > 0, `${score}/${count}`);
            const recommended = engine.getRecommendedCheckout(score, count);
            assert.equal(Boolean(recommended), expected.length > 0, `${score}/${count}`);
            if (recommended) assert.equal(engine.validateCheckout(score, count, recommended).valid, true, `${score}/${count}`);
        }
    }
});

test('known checkouts, bogeys and realistic alternatives', () => {
    assert.deepEqual(labels(engine.getRecommendedCheckout(170, 3)), ['T20', 'T20', 'DBull']);
    assert.deepEqual(labels(engine.getRecommendedCheckout(40, 3)), ['D20']);
    assert.deepEqual(labels(engine.getRecommendedCheckout(110, 2)), ['T20', 'DBull']);
    assert.equal(engine.isCheckable(169, 3), false);
    assert.deepEqual(Array.from({ length: 169 }, (_, index) => index + 2).filter(engine.isBogey),
        [159, 162, 163, 165, 166, 168, 169]);
    for (const count of [2, 3]) {
        for (const route of [['T20', 'D10'], ['T16', 'D16']]) {
            assert.ok(['PREFERRED', 'ALTERNATIVE'].includes(engine.evaluateCheckout(80, count, route).classification));
        }
    }
    assert.ok(['PREFERRED', 'ALTERNATIVE'].includes(engine.evaluateCheckout(110, 3, ['T20', 'S10', 'D20']).classification));
    assert.equal(engine.evaluateCheckout(50, 3, ['DBull']).classification, 'RISKY');
});

test('avoids suspicious unnecessary bull routes from the package chart', () => {
    for (const score of [50, 90, 101, 110, 130, 132, 135, 141]) {
        const route = engine.getRecommendedCheckout(score, 3);
        assert.ok(route.every(dart => dart.segment !== 'bull' && dart.segment !== 'doubleBull'), String(score));
    }
    assert.deepEqual(labels(engine.getRecommendedCheckout(61, 3)), ['T15', 'D8']);
    assert.deepEqual(labels(engine.getRecommendedCheckout(63, 3)), ['T13', 'D12']);
    assert.deepEqual(labels(engine.getRecommendedCheckout(126, 3)), ['T19', 'T19', 'D6']);
    assert.deepEqual(labels(engine.getRecommendedCheckout(77, 3)), ['T19', 'D10']);
});

test('rejects invalid finishes and busts including an early checkout', () => {
    for (const [score, count, route] of [
        [40, 1, ['S20']], [40, 1, ['T20']], [40, 2, ['S19', 'D10']],
        [40, 2, ['D20', 'Miss']], [40, 1, ['S20', 'D10']],
        [40, 2, ['S20', 'S20']], [40, 2, ['T13', 'D1']], [40, 2, ['T21', 'D1']]
    ]) {
        assert.equal(engine.evaluateCheckout(score, count, route).classification, 'INVALID');
    }
});

test('recovery respects the actual hit, available darts and bust rules', () => {
    const recovery = engine.getRecoveryOptions(126, 3, 'S19');
    assert.equal(recovery.remaining, 107);
    assert.deepEqual(labels(recovery.route), ['T19', 'DBull']);
    assert.equal(engine.getRecoveryOptions(126, 2, 'S19').route, null);
    assert.deepEqual(engine.getRecoveryOptions(40, 2, 'T20'), { outcome: 'BUST', remaining: 40, route: null });
    assert.deepEqual(engine.getRecoveryOptions(40, 2, 'D20'), { outcome: 'CHECKOUT', remaining: 0, route: [] });
    assert.equal(engine.getRecoveryOptions(40, 1, 'Miss').route, null);
});

test('preferred doubles and validated manual overrides influence recommendations', () => {
    assert.equal(labels(engine.getRecommendedCheckout(80, 2)).at(-1), 'D16');
    assert.equal(labels(engine.getRecommendedCheckout(80, 2, { preferredDoubles: ['D10'] })).at(-1), 'D10');
    const preferences = { overrides: { '80/2': ['T20', 'D10'] } };
    assert.deepEqual(labels(engine.getRecommendedCheckout(80, 2, preferences)), ['T20', 'D10']);
    assert.equal(engine.evaluateCheckout(80, 2, ['T20', 'D10'], preferences).classification, 'PREFERRED');
    assert.throws(() => engine.getRecommendedCheckout(80, 2, { overrides: { 80: ['S20', 'D20'] } }), RangeError);
    assert.throws(() => engine.getRecommendedCheckout(80, 2, { preferredDoubles: ['T20'] }), TypeError);
});

test('does not expose mutable cached routes or accept forged dart scores', () => {
    const routes = engine.getAllValidCheckouts(40, 1);
    routes[0].pop();
    assert.deepEqual(labels(engine.getRecommendedCheckout(40, 1)), ['D20']);
    assert.equal(engine.validateCheckout(40, 1, [{ label: 'S20', points: 40, isDouble: true }]).valid, false);
});
