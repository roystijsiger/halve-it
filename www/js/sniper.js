const DartLabSniper = (() => {
    const presets = Object.freeze({
        beginner: Object.freeze({ darts: 3, targets: Object.freeze(['number', 'single']) }),
        amateur: Object.freeze({ darts: 3, targets: Object.freeze(['number', 'single', 'double']) }),
        intermediate: Object.freeze({ darts: 3, targets: Object.freeze(['single', 'double', 'triple']) }),
        advanced: Object.freeze({ darts: 2, targets: Object.freeze(['single', 'double', 'triple', 'bullseye']) }),
        professional: Object.freeze({ darts: 1, targets: Object.freeze(['double', 'triple', 'bullseye', 'single']) })
    });
    const targetLimits = Object.freeze([10, 20, 30]);
    const pointsPerHit = 100;

    function challengeFor(target, preset) {
        const type = preset.targets[(target - 1) % preset.targets.length];
        const number = 20 - ((target - 1) % 20);
        const label = type === 'number' ? `Raak ${number}`
            : type === 'single' ? `Raak S${number}`
                : type === 'double' ? `Raak D${number}`
                    : type === 'triple' ? `Raak T${number}` : 'Raak bullseye';
        return { type, number: type === 'bullseye' ? 50 : number, label };
    }

    function create({ difficulty, targetLimit } = {}) {
        const preset = presets[difficulty];
        if (!preset || !targetLimits.includes(targetLimit)) {
            throw new RangeError('Kies een geldige moeilijkheid en aantal doelen.');
        }
        return {
            mode: 'sniper', difficulty, targetLimit, dartLimit: preset.darts,
            target: 1, completedTargets: 0, successfulTargets: 0,
            score: 0, darts: 0, visit: [], targetResults: [], history: [],
            done: false, message: '', challenge: challengeFor(1, preset)
        };
    }

    function throwDart(state, dart) {
        if (state.done) throw new Error('Sniper is afgelopen.');
        if (!dart || typeof dart.label !== 'string' || !Number.isInteger(dart.points)) {
            throw new TypeError('Ongeldige pijl.');
        }
        state.history.push(JSON.stringify({ ...state, history: [] }));
        state.darts++;
        state.visit.push(dart.label);
        const challenge = state.challenge;
        const hit = challenge.type === 'number' ? dart.number === challenge.number
            : challenge.type === 'bullseye' ? dart.segment === 'doubleBull'
                : dart.number === challenge.number && dart.segment === challenge.type;
        if (!hit && state.visit.length < state.dartLimit) {
            state.message = '';
            return;
        }
        state.completedTargets++;
        state.targetResults.push({ target: { ...challenge }, darts: state.visit.slice(), hit });
        if (hit) {
            state.successfulTargets++;
            state.score += pointsPerHit;
            state.message = `Doel geraakt: +${pointsPerHit} punten!`;
        } else state.message = 'Doel gemist.';
        if (state.completedTargets === state.targetLimit) {
            state.done = true;
            state.message += ' Sniper voltooid!';
            return;
        }
        state.target++;
        state.visit = [];
        state.challenge = challengeFor(state.target, presets[state.difficulty]);
    }

    return Object.freeze({ presets, targetLimits, pointsPerHit, create, throwDart });
})();

if (typeof window !== 'undefined') window.DartLabSniper = DartLabSniper;
if (typeof module !== 'undefined' && module.exports) module.exports = DartLabSniper;
