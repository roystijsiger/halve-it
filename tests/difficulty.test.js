const test = require('node:test');
const assert = require('node:assert/strict');
const difficulty = require('../www/js/difficulty');

const session = { id: 'session', gameMode: 'x01', status: 'completed' };
const visit = (score, index, overrides = {}) => ({
    playerId: 'player', sessionId: 'session', game: 'x01', visitPoints: score,
    dartsThrown: 3, scoreSource: 'recorded', outcome: 'scored',
    recordedAt: new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString(), ...overrides
});
const recommend = (visits, options = {}) => difficulty.recommend({
    playerId: 'player', visits, sessions: [session], ...options
});

test('adaptive difficulty requires known darts and completed X01 visits', () => {
    const visits = Array.from({ length: 9 }, (_, i) => visit(60, i));
    visits.push(visit(180, 10, { dartsThrown: null }));
    visits.push(visit(180, 11, { playerId: 'other' }));
    visits.push(visit(180, 12, { sessionId: 'active' }));
    visits.push(visit(180, 13, { scoreSource: undefined }));
    const result = recommend(visits, {
        sessions: [session, { id: 'active', gameMode: 'x01', status: 'active' }]
    });
    assert.equal(result.difficulty, 'beginner');
    assert.equal(result.average, null);
    assert.equal(result.visits, 9);
});

test('adaptive difficulty uses configured thresholds and counts busts as zero', () => {
    for (const [average, expected] of [[34, 'beginner'], [35, 'amateur'], [50, 'intermediate'],
        [65, 'advanced'], [80, 'professional']]) {
        assert.equal(recommend(Array.from({ length: 10 }, (_, i) => visit(average, i))).difficulty, expected);
    }
    const visits = Array.from({ length: 10 }, (_, i) => visit(60, i));
    visits[0].outcome = 'bust';
    assert.equal(recommend(visits).average, 54);
});

test('recommendation uses recent data and changes by at most one preset', () => {
    const visits = Array.from({ length: 10 }, (_, i) => visit(0, i))
        .concat(Array.from({ length: 30 }, (_, i) => visit(100, i + 10)));
    const result = recommend(visits, { previousDifficulty: 'beginner' });
    assert.equal(result.visits, 30);
    assert.equal(result.average, 100);
    assert.equal(result.difficulty, 'amateur');
    assert.throws(() => recommend(visits, { previousDifficulty: 'invalid' }), RangeError);
});

test('stored adaptive advice is per-player and does not drift on an unchanged sample', async () => {
    let visits = Array.from({ length: 10 }, (_, i) => visit(20, i, { id: `v${i}` }));
    const settings = new Map();
    const store = {
        async list(name) { return name === 'visits' ? visits : [session]; },
        async get(name, key) { return settings.get(key); },
        async put(name, value) { settings.set(value.key, value); }
    };
    assert.equal((await difficulty.forPlayer(store, 'player', { persist: true })).difficulty, 'beginner');
    visits = visits.map(item => ({ ...item, visitPoints: 100 }));
    assert.equal((await difficulty.forPlayer(store, 'player', { persist: true })).difficulty, 'amateur');
    assert.equal((await difficulty.forPlayer(store, 'player', { persist: true })).difficulty, 'amateur');
    assert.equal((await difficulty.forPlayer(store, 'other')).difficulty, 'beginner');
    visits.push(visit(100, 11, { id: 'v11' }));
    assert.equal((await difficulty.forPlayer(store, 'player', { persist: true })).difficulty, 'intermediate');
    assert.equal(settings.size, 1);
});
