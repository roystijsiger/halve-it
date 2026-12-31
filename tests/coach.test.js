const test = require('node:test');
const assert = require('node:assert/strict');
const coach = require('../www/js/coach');

const now = new Date('2026-07-20T12:00:00');
const date = '2026-07-15T12:00:00';
const session = (id, gameMode, extra = {}) => ({
    id, gameMode, status: 'completed', completedAt: date, metadata: {}, ...extra
});
const visit = (id, points, extra = {}) => ({
    id, playerId: 'player', sessionId: 'x01', game: 'x01', recordedAt: date,
    dartsThrown: 3, visitPoints: points, scoreSource: 'recorded', outcome: 'scored',
    detail: 'darts', darts: [], ...extra
});

test('coach reports insufficient data without inventing darts, targets or ratings', () => {
    const report = coach.analyze({
        playerId: 'player', now, sessions: [session('x01', 'x01')],
        visits: [
            visit('manual', 100, { dartsThrown: null, detail: 'visit' }),
            visit('other', 180, { playerId: 'other' }),
            visit('undone', 180, { voided: true }),
            visit('unknown', 180, { scoreSource: 'unknown' })
        ],
        results: [], events: []
    });
    assert.equal(report.rating, null);
    assert.equal(report.scoring.darts, 0);
    assert.equal(report.doubles.rate, null);
    assert.equal(report.routes.rate, null);
    assert.equal(report.personalized, false);
    assert.equal(report.plan.length, 3);
});

test('scoring, month comparisons and consistency use actual known darts and exclude bust points', () => {
    const visits = [
        ...Array.from({ length: 10 }, (_, index) => visit(`old-${index}`, 45, {
            recordedAt: '2026-06-15T12:00:00'
        })),
        ...Array.from({ length: 10 }, (_, index) => visit(`new-${index}`, 60)),
        visit('bust', 150, { outcome: 'bust' }),
        visit('unfinished', 180, { sessionId: 'active' })
    ];
    const report = coach.analyze({
        playerId: 'player', now, visits,
        sessions: [session('x01', 'x01'), session('active', 'x01', { status: 'active' })],
        results: [], events: []
    });
    assert.equal(report.monthly.previous.value, 45);
    assert.ok(Math.abs(report.monthly.current.value - 600 / 11) < 0.001);
    assert.equal(report.scoring.darts, 63);
    assert.ok(report.consistency.deviation > 0);
    assert.equal(report.components[0].name, 'scoring');
});

test('known training targets, undo and resumed throws drive specific advice', () => {
    const bobEvents = Array.from({ length: 18 }, (_, index) => ({
        type: 'dart.thrown', sessionId: 'bob', occurredAt: date,
        payload: { playerId: 'player', actionId: `a${index}`, order: index + 1,
            label: index === 0 ? 'D1' : 'Miss' }
    }));
    bobEvents.push({ type: 'dart.corrected', sessionId: 'bob',
        payload: { actionId: 'a0', action: 'undo' } });
    bobEvents.push({ type: 'dart.thrown', sessionId: 'bob', occurredAt: date,
        payload: { playerId: 'player', actionId: 'replacement', order: 1, label: 'Miss' } });
    const results = [
        { sessionId: 'clock-old', playerId: 'player', data: {
            mode: 'around-clock', targetType: 'double', targetStats: [{ target: 20, darts: 10, hits: 5 }]
        } },
        { sessionId: 'clock-new', playerId: 'player', data: {
            mode: 'around-clock', targetType: 'double', targetStats: [{ target: 20, darts: 10, hits: 2 }]
        } },
        { sessionId: 'routes', playerId: 'player', data: { questionCount: 10, correctCount: 4 } }
    ];
    const report = coach.analyze({
        playerId: 'player', now, visits: [visit('x', 60)],
        sessions: [session('x01', 'x01'), session('bob', 'pro-practice', { metadata: { engineMode: 'bob' } }),
            session('clock-old', 'pro-practice', { completedAt: '2026-06-15T12:00:00' }),
            session('clock-new', 'pro-practice'), session('routes', 'checkout-trainer')],
        results, events: bobEvents
    });
    assert.equal(report.doubles.attempts, 28);
    assert.equal(report.doubles.hits, 2);
    assert.equal(report.routes.rate, 0.4);
    assert.deepEqual(report.plan.map(item => item.game), ['bob-27', 'catch-40', 'checkout-trainer']);
    const d20 = report.segments.find(item => item.label === 'D20');
    assert.deepEqual(d20.recent, { attempts: 10, hits: 2 });
    assert.deepEqual(d20.previous, { attempts: 10, hits: 5 });
    assert.deepEqual(report.segments.find(item => item.label === 'D1').recent, { attempts: 3, hits: 0 });
});

test('a target miss with unknown hit location still counts as a Bob double attempt', () => {
    const events = [
        { type: 'dart.thrown', sessionId: 'bob', occurredAt: date,
            payload: { playerId: 'player', actionId: 'unknown', order: 1, label: null, points: null, onTarget: false } },
        { type: 'dart.thrown', sessionId: 'bob', occurredAt: date,
            payload: { playerId: 'player', actionId: 'hit', order: 2, label: 'D1' } },
        { type: 'dart.thrown', sessionId: 'bob', occurredAt: date,
            payload: { playerId: 'player', actionId: 'undone', order: 3, label: null, onTarget: false } },
        { type: 'dart.corrected', sessionId: 'bob', payload: { actionId: 'undone', action: 'undo' } },
        { type: 'dart.thrown', sessionId: 'bob', occurredAt: date,
            payload: { playerId: 'other', actionId: 'other', order: 3, label: null, onTarget: false } }
    ];
    const report = coach.analyze({
        playerId: 'player', now, visits: [], results: [], events,
        sessions: [session('bob', 'pro-practice', { metadata: { engineMode: 'bob' } })]
    });
    assert.deepEqual(report.segments.find(item => item.label === 'D1').recent, { attempts: 2, hits: 1 });
});

test('segment data remains separate by target type and skill rating uses available components', () => {
    const visits = Array.from({ length: 10 }, (_, index) => visit(`v${index}`, 60));
    visits.push(visit('half', 20, {
        game: 'half-it', sessionId: 'half', target: 20,
        darts: [{ onTarget: true }, { onTarget: false }, { onTarget: false }]
    }));
    const report = coach.analyze({
        playerId: 'player', now, visits,
        sessions: [session('x01', 'x01'), session('half', 'half-it'),
            session('clock', 'pro-practice'), session('routes', 'checkout-trainer')],
        results: [
            { sessionId: 'clock', playerId: 'player', data: {
                mode: 'around-clock', targetType: 'double', targetStats: [{ target: 20, darts: 20, hits: 10 }]
            } },
            { sessionId: 'routes', playerId: 'player', data: { questionCount: 20, correctCount: 16 } }
        ],
        events: []
    });
    assert.equal(report.segments.find(item => item.label === '20').recent.hits, 1);
    assert.equal(report.segments.find(item => item.label === 'D20').recent.hits, 10);
    assert.equal(report.rating, 61);
    assert.deepEqual(report.components.map(item => item.name), ['scoring', 'dubbels', 'routekeuze']);
});

test('measurement thresholds and time windows exclude insufficient and future samples', () => {
    const sessions = [session('x01', 'x01'), session('clock', 'pro-practice'),
        session('routes', 'checkout-trainer')];
    const visits = [
        ...Array.from({ length: 9 }, (_, index) => visit(`v${index}`, 60)),
        visit('future', 180, { recordedAt: '2026-07-21T12:00:00' }),
        visit('old', 180, { recordedAt: '2026-03-01T12:00:00' })
    ];
    const results = [
        { sessionId: 'clock', playerId: 'player', data: {
            mode: 'around-clock', targetType: 'double', targetStats: [{ target: 20, darts: 14, hits: 7 }]
        } },
        { sessionId: 'routes', playerId: 'player', data: { questionCount: 9, correctCount: 5 } }
    ];
    const report = coach.analyze({ playerId: 'player', now, visits, sessions, results, events: [] });
    assert.equal(report.scoring.value, null);
    assert.equal(report.scoring.visits, 9);
    assert.equal(report.doubles.rate, null);
    assert.equal(report.routes.rate, null);
    assert.equal(report.rating, null);
});

test('a weak numeric target remains actionable even if a double has a lower hit rate', () => {
    const visits = Array.from({ length: 3 }, (_, index) => visit(`h${index}`, 0, {
        game: 'half-it', sessionId: 'half', target: 20,
        darts: [{ onTarget: true }, { onTarget: false }, { onTarget: false }]
    }));
    const report = coach.analyze({
        playerId: 'player', now, visits, events: [],
        sessions: [session('half', 'half-it'), session('clock', 'pro-practice')],
        results: [{ sessionId: 'clock', playerId: 'player', data: {
            mode: 'around-clock', targetType: 'double', targetStats: [{ target: 1, darts: 9, hits: 0 }]
        } }]
    });
    assert.equal(report.weakest.label, '20');
    assert.equal(report.plan[0].game, 'around-clock');
    assert.match(report.plan[0].reason, /3 van 9/);
});
