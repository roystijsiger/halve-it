const DartLabComboRush = (() => {
    const presets = Object.freeze({
        beginner: Object.freeze({ darts: 3, tier: 0, successesPerLevel: 1, minimumScore: 30 }),
        amateur: Object.freeze({ darts: 3, tier: 1, successesPerLevel: 1, minimumScore: 45 }),
        intermediate: Object.freeze({ darts: 3, tier: 2, successesPerLevel: 2, minimumScore: 60 }),
        advanced: Object.freeze({ darts: 2, tier: 3, successesPerLevel: 2, minimumScore: 60 }),
        professional: Object.freeze({ darts: 2, tier: 4, successesPerLevel: 3, minimumScore: 90 })
    });
    const roundLimits = Object.freeze([10, 20, 30]);
    const basePoints = 100;
    const maxMultiplier = 5;

    function challengeFor(round, config) {
        const pools = [
            ['number', 'score'],
            ['number', 'score', 'double'],
            ['number', 'score', 'double', 'triple'],
            ['number', 'score', 'double', 'triple'],
            ['double', 'score', 'triple', 'number']
        ];
        const types = pools[config.tier];
        const type = types[(round - 1) % types.length];
        const number = 20 - ((round - 1) % 20);
        const specific = config.tier >= 3;
        const label = type === 'number' ? `Raak ${number}`
            : type === 'score' ? `Scoor minimaal ${config.minimumScore}`
                : type === 'double' ? (specific ? `Raak D${number}` : 'Raak een dubbel')
                    : specific ? `Raak T${number}` : 'Raak een triple';
        return { type, number, specific, minimumScore: config.minimumScore, label };
    }

    function create({ difficulty, roundLimit } = {}) {
        const preset = presets[difficulty];
        if (!preset || !roundLimits.includes(roundLimit)) {
            throw new RangeError('Kies een geldige moeilijkheid en speelduur.');
        }
        return {
            mode: 'combo-rush', difficulty, roundLimit, dartLimit: preset.darts,
            successesPerLevel: preset.successesPerLevel, round: 1, completedRounds: 0,
            score: 0, successes: 0, streak: 0, longestStreak: 0,
            multiplier: 1, highestMultiplier: 1, darts: 0,
            visit: [], visitTotal: 0, history: [], done: false, message: '',
            challenge: challengeFor(1, preset)
        };
    }

    function throwDart(state, dart) {
        if (state.done) throw new Error('Combo Rush is afgelopen.');
        if (!dart || typeof dart.label !== 'string' || !Number.isInteger(dart.points)) {
            throw new TypeError('Ongeldige pijl.');
        }
        state.history.push(JSON.stringify({ ...state, history: [] }));
        state.darts++;
        state.visit.push(dart.label);
        state.visitTotal += dart.points;
        const challenge = state.challenge;
        const success = challenge.type === 'number' ? dart.number === challenge.number
            : challenge.type === 'score' ? state.visitTotal >= challenge.minimumScore
                : challenge.type === 'double'
                    ? dart.isDouble && (!challenge.specific || dart.number === challenge.number)
                    : dart.segment === 'triple' && (!challenge.specific || dart.number === challenge.number);
        if (!success && state.visit.length < state.dartLimit) {
            state.message = '';
            return;
        }
        state.completedRounds++;
        if (success) {
            state.successes++;
            state.streak++;
            state.longestStreak = Math.max(state.longestStreak, state.streak);
            state.multiplier = Math.min(maxMultiplier, 1 + Math.floor((state.streak - 1) / state.successesPerLevel));
            state.highestMultiplier = Math.max(state.highestMultiplier, state.multiplier);
            const points = basePoints * state.multiplier;
            state.score += points;
            state.message = `Opdracht gehaald: +${points} punten!`;
        } else {
            state.streak = 0;
            state.multiplier = 1;
            state.message = 'Opdracht gemist: combo terug naar 1x.';
        }
        if (state.completedRounds === state.roundLimit) {
            state.done = true;
            state.message += ' Combo Rush voltooid!';
            return;
        }
        state.round++;
        state.visit = [];
        state.visitTotal = 0;
        state.challenge = challengeFor(state.round, presets[state.difficulty]);
    }

    return Object.freeze({ presets, roundLimits, basePoints, maxMultiplier, create, throwDart });
})();

if (typeof window !== 'undefined') window.DartLabComboRush = DartLabComboRush;
if (typeof module !== 'undefined' && module.exports) module.exports = DartLabComboRush;
