const DartLabSurvival = (() => {
    const presets = Object.freeze({
        beginner: Object.freeze({ lives: 5, darts: 3, progression: 5 }),
        amateur: Object.freeze({ lives: 4, darts: 3, progression: 4 }),
        intermediate: Object.freeze({ lives: 3, darts: 3, progression: 4 }),
        advanced: Object.freeze({ lives: 3, darts: 2, progression: 3 }),
        professional: Object.freeze({ lives: 2, darts: 2, progression: 3 })
    });
    const levels = Object.keys(presets);

    function challengeFor(round, difficulty, progression) {
        const tier = Math.min(levels.length, levels.indexOf(difficulty) + 1 + Math.floor((round - 1) / progression));
        const types = tier === 1 ? ['number', 'score'] : ['number', 'score', 'double', 'score', 'triple'];
        const type = types[(round - 1) % types.length];
        const number = 20 - ((round - 1) % 20);
        const minimumScore = 25 + (tier - 1) * 15;
        const label = type === 'number' ? `Raak een ${number}`
            : type === 'score' ? `Scoor minimaal ${minimumScore}`
                : type === 'double' ? `Raak D${number}` : 'Raak een triple';
        return { tier, type, number, minimumScore, label };
    }

    function create({ difficulty, startingLives } = {}) {
        const preset = presets[difficulty];
        if (!preset) throw new RangeError('Onbekend moeilijkheidsniveau.');
        const lives = startingLives === undefined ? preset.lives : startingLives;
        if (!Number.isInteger(lives) || lives < 1 || lives > 10) throw new RangeError('Kies 1 tot 10 levens.');
        return {
            mode: 'survival', difficulty, startingLives: lives, lives,
            dartLimit: preset.darts, progression: preset.progression,
            round: 1, roundsCompleted: 0, successes: 0, streak: 0, longestStreak: 0,
            highestTier: levels.indexOf(difficulty) + 1, score: 0, darts: 0,
            visit: [], visitTotal: 0, history: [], done: false, message: '',
            challenge: challengeFor(1, difficulty, preset.progression)
        };
    }

    function throwDart(state, dart) {
        if (state.done) throw new Error('Het spel is afgelopen.');
        if (!dart || typeof dart.label !== 'string' || !Number.isFinite(dart.points)) {
            throw new TypeError('Ongeldige pijl.');
        }
        state.history.push(JSON.stringify({ ...state, history: [] }));
        state.darts++;
        state.visit.push(dart.label);
        state.visitTotal += dart.points;
        const challenge = state.challenge;
        const success = challenge.type === 'number' ? dart.number === challenge.number
            : challenge.type === 'score' ? state.visitTotal >= challenge.minimumScore
                : challenge.type === 'double' ? dart.label === `D${challenge.number}`
                    : dart.segment === 'triple';
        if (!success && state.visit.length < state.dartLimit) {
            state.message = '';
            return;
        }
        state.roundsCompleted++;
        if (success) {
            state.successes++;
            state.score++;
            state.streak++;
            state.longestStreak = Math.max(state.longestStreak, state.streak);
            state.message = 'Opdracht gehaald!';
        } else {
            state.lives--;
            state.streak = 0;
            state.message = 'Opdracht gemist: één leven verloren.';
        }
        if (state.lives === 0) {
            state.done = true;
            state.message += ' Geen levens meer.';
            return;
        }
        state.round++;
        state.visit = [];
        state.visitTotal = 0;
        state.challenge = challengeFor(state.round, state.difficulty, state.progression);
        state.highestTier = Math.max(state.highestTier, state.challenge.tier);
    }

    return Object.freeze({ presets, levels: Object.freeze(levels), create, throwDart });
})();

if (typeof window !== 'undefined') window.DartLabSurvival = DartLabSurvival;
if (typeof module !== 'undefined' && module.exports) module.exports = DartLabSurvival;
