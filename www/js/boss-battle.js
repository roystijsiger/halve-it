const DartLabBossBattle = (() => {
    const checkoutEngine = typeof module !== 'undefined' && module.exports
        ? require('./checkout-engine') : CheckoutEngine;
    const bosses = Object.freeze([
        Object.freeze({ id: 'guardian', name: 'The Rookie Guardian', mechanic: 'number', health: 100, attack: 12, description: 'Raak het aangegeven nummer, ongeacht het segment.' }),
        Object.freeze({ id: 'knight', name: 'The Double Knight', mechanic: 'double', health: 100, attack: 15, description: 'Alleen de aangegeven dubbel doet schade.' }),
        Object.freeze({ id: 'titan', name: 'The Triple Titan', mechanic: 'triple', health: 120, attack: 15, description: 'Alleen de aangegeven triple doet schade.' }),
        Object.freeze({ id: 'king', name: 'The Checkout King', mechanic: 'checkout', health: 100, attack: 18, description: 'Voltooi de checkout binnen drie pijlen met double-out.' }),
        Object.freeze({ id: 'shifter', name: 'The Shifting Sentinel', mechanic: 'shifting', health: 100, attack: 15, description: 'Het kwetsbare segment wisselt per beurt tussen single, dubbel en triple.' })
    ]);
    const presets = Object.freeze({
        beginner: Object.freeze({ playerHealth: 120, bossHealthPercent: 80, attackPercent: 80, checkout: 40 }),
        amateur: Object.freeze({ playerHealth: 110, bossHealthPercent: 90, attackPercent: 90, checkout: 60 }),
        intermediate: Object.freeze({ playerHealth: 100, bossHealthPercent: 100, attackPercent: 100, checkout: 80 }),
        advanced: Object.freeze({ playerHealth: 90, bossHealthPercent: 110, attackPercent: 110, checkout: 100 }),
        professional: Object.freeze({ playerHealth: 80, bossHealthPercent: 120, attackPercent: 120, checkout: 120 })
    });
    const damage = Object.freeze({ single: 10, double: 25, triple: 40, checkout: 50 });
    const dartLimit = 3;

    function targetFor(state) {
        const number = 20 - ((state.round - 1) % 20);
        const mechanic = state.mechanic === 'shifting'
            ? ['single', 'double', 'triple'][(state.round - 1) % 3] : state.mechanic;
        const label = mechanic === 'number' ? `Raak ${number}`
            : mechanic === 'checkout' ? `Checkout ${state.checkoutRemaining}`
                : `Raak ${mechanic === 'single' ? 'S' : mechanic === 'double' ? 'D' : 'T'}${number}`;
        return { number, mechanic, label };
    }

    function create({ bossId, difficulty } = {}) {
        const boss = bosses.find(item => item.id === bossId);
        const preset = presets[difficulty];
        if (!boss || !preset) throw new RangeError('Kies een bestaande baas en moeilijkheid.');
        const bossHealth = Math.ceil(boss.health * preset.bossHealthPercent / 100);
        const state = {
            mode: 'boss-battle', bossId, bossName: boss.name, mechanic: boss.mechanic, difficulty,
            bossHealth, startingBossHealth: bossHealth, playerHealth: preset.playerHealth,
            startingPlayerHealth: preset.playerHealth,
            attackDamage: Math.ceil(boss.attack * preset.attackPercent / 100),
            checkoutStart: preset.checkout, checkoutRemaining: preset.checkout,
            dartLimit, round: 1, darts: 0, hits: 0, damageDealt: 0, attacks: 0,
            roundMisses: 0, visit: [], history: [], done: false, won: false, message: ''
        };
        state.challenge = targetFor(state);
        return state;
    }

    function throwDart(state, dart) {
        if (state.done) throw new Error('Het gevecht is afgelopen.');
        if (!dart || typeof dart.label !== 'string' || !Number.isInteger(dart.points)) {
            throw new TypeError('Ongeldige pijl.');
        }
        state.history.push(JSON.stringify({ ...state, history: [] }));
        state.darts++;
        state.visit.push(dart.label);
        let dealt = 0;
        let endRound = false;
        if (state.mechanic === 'checkout') {
            const remaining = state.checkoutRemaining - dart.points;
            if (remaining < 0 || remaining === 1 ||
                (remaining === 0 && !checkoutEngine.validateCheckout(state.checkoutStart, dartLimit, state.visit).valid)) {
                state.roundMisses++;
                endRound = true;
                state.message = 'Bust: de baas valt aan.';
            } else if (remaining === 0) {
                state.checkoutRemaining = 0;
                state.hits++;
                dealt = damage.checkout;
                endRound = true;
            } else {
                state.checkoutRemaining = remaining;
                endRound = state.visit.length === dartLimit;
                if (endRound) state.roundMisses++;
            }
        } else {
            const target = state.challenge;
            const hit = dart.number === target.number &&
                (target.mechanic === 'number' || dart.segment === target.mechanic);
            if (hit) {
                dealt = damage[dart.segment];
                state.hits++;
            } else state.roundMisses++;
            endRound = state.visit.length === dartLimit;
        }
        if (dealt) {
            const applied = Math.min(dealt, state.bossHealth);
            state.bossHealth -= applied;
            state.damageDealt += applied;
            state.message = `${applied} schade toegebracht.`;
        } else if (!endRound) {
            state.message = '';
        }
        if (state.bossHealth === 0) {
            state.done = true;
            state.won = true;
            state.message = `${state.bossName} verslagen!`;
        } else if (endRound) {
            if (state.roundMisses) {
                state.playerHealth = Math.max(0, state.playerHealth - state.attackDamage);
                state.attacks++;
                state.message = `De baas valt aan: ${state.attackDamage} schade.`;
            }
            if (state.playerHealth === 0) {
                state.done = true;
                state.message = 'Je gezondheid is op. De baas wint.';
            } else {
                state.round++;
                state.visit = [];
                state.roundMisses = 0;
                state.checkoutRemaining = state.checkoutStart;
            }
        }
        state.challenge = targetFor(state);
    }

    return Object.freeze({ bosses, presets, damage, create, throwDart });
})();

if (typeof window !== 'undefined') window.DartLabBossBattle = DartLabBossBattle;
if (typeof module !== 'undefined' && module.exports) module.exports = DartLabBossBattle;
