const test = require('node:test');
const assert = require('node:assert/strict');
const catalog = require('../www/js/game-catalog.js');

test('game catalog registers only implemented games with unique launch routes', () => {
    const ids = catalog.map(game => game.id);
    const launchButtons = catalog.map(game => game.launchButtonId);

    assert.deepEqual([...ids].sort(), [
        'around-clock',
        'bob-27',
        'boss-battle',
        'capture-board',
        'career',
        'catch-40',
        'challenge-121',
        'checkout-trainer',
        'combo-rush',
        'half-it',
        'jdc-challenge',
        'pro-practice',
        'scoring-challenge',
        'sniper',
        'survival',
        'time-attack',
        'tower-climb',
        'treasure-hunt',
        'x01'
    ]);
    assert.equal(new Set(ids).size, ids.length);
    assert.equal(new Set(launchButtons).size, launchButtons.length);
    catalog.forEach(game => {
        assert.ok(['play', 'training', 'arcade'].includes(game.category));
        assert.ok(game.name && game.description && game.icon);
        assert.ok(game.playerCounts.length > 0);
        assert.ok(game.configurations.length > 0);
        assert.ok(game.estimatedMinutes[0] > 0);
        assert.ok(game.estimatedMinutes[1] >= game.estimatedMinutes[0]);
        assert.ok(game.launchButtonId);
    });
});
