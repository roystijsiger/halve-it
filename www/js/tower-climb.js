const DartLabTowerClimb = (() => {
    const checkoutEngine = typeof module !== 'undefined' && module.exports
        ? require('./checkout-engine') : CheckoutEngine;
    const presets = Object.freeze({
        beginner: Object.freeze({ lives: 5, tier: 0 }),
        amateur: Object.freeze({ lives: 4, tier: 1 }),
        intermediate: Object.freeze({ lives: 3, tier: 2 }),
        advanced: Object.freeze({ lives: 3, tier: 3 }),
        professional: Object.freeze({ lives: 2, tier: 4 })
    });
    const floorLimits = Object.freeze([0, 10, 25, 50]);
    const checkoutTargets = Object.freeze([40, 60, 80, 100, 120]);
    const dartLimit = 3;

    function challengeFor(floor, difficulty) {
        const tier = Math.min(4, presets[difficulty].tier + Math.floor((floor - 1) / 5));
        const cycle = Math.floor((floor - 1) / 5);
        const number = 20 - (cycle % 20);
        const otherNumber = number === 1 ? 20 : number - 1;
        const type = ['number', 'score', 'pair', 'double', 'checkout'][(floor - 1) % 5];
        const minimumScore = 40 + tier * 15;
        const checkout = checkoutTargets[tier];
        const label = type === 'number' ? `Raak ${number}`
            : type === 'score' ? `Scoor minimaal ${minimumScore}`
                : type === 'pair' ? `Raak ${number} en ${otherNumber}`
                    : type === 'double' ? 'Raak een dubbel' : `Checkout ${checkout}`;
        return { type, tier: tier + 1, number, otherNumber, minimumScore, checkout, label };
    }

    function create({ difficulty, floorLimit } = {}) {
        const preset = presets[difficulty];
        if (!preset || !floorLimits.includes(floorLimit)) throw new RangeError('Kies een geldige moeilijkheid en torenlengte.');
        return {
            mode: 'tower-climb', difficulty, floorLimit, dartLimit,
            startingLives: preset.lives, lives: preset.lives,
            floor: 1, highestFloor: 1, completedFloors: 0, failedChallenges: 0,
            darts: 0, visit: [], visitTotal: 0, hitNumbers: [], checkoutRemaining: null,
            history: [], done: false, won: false, message: '',
            challenge: challengeFor(1, difficulty)
        };
    }

    function throwDart(state, dart) {
        if (state.done) throw new Error('De toren is afgelopen.');
        if (!dart || typeof dart.label !== 'string' || !Number.isInteger(dart.points)) {
            throw new TypeError('Ongeldige pijl.');
        }
        state.history.push(JSON.stringify({ ...state, history: [] }));
        state.darts++;
        state.visit.push(dart.label);
        state.visitTotal += dart.points;
        const challenge = state.challenge;
        let success = false;
        let bust = false;
        if (challenge.type === 'number') success = dart.number === challenge.number;
        else if (challenge.type === 'score') success = state.visitTotal >= challenge.minimumScore;
        else if (challenge.type === 'pair') {
            if ([challenge.number, challenge.otherNumber].includes(dart.number) &&
                !state.hitNumbers.includes(dart.number)) state.hitNumbers.push(dart.number);
            success = state.hitNumbers.length === 2;
        } else if (challenge.type === 'double') success = dart.isDouble;
        else {
            const remaining = (state.checkoutRemaining === null ? challenge.checkout : state.checkoutRemaining) - dart.points;
            bust = remaining < 0 || remaining === 1 ||
                (remaining === 0 && !checkoutEngine.validateCheckout(challenge.checkout, dartLimit, state.visit).valid);
            if (!bust) state.checkoutRemaining = remaining;
            success = !bust && remaining === 0;
        }
        if (!success && !bust && state.visit.length < dartLimit) {
            state.message = '';
            return;
        }
        if (success) {
            state.completedFloors++;
            state.message = `Verdieping ${state.floor} gehaald!`;
            if (state.floorLimit && state.floor === state.floorLimit) {
                state.done = true;
                state.won = true;
                state.message = 'Toren voltooid!';
                return;
            }
            state.floor++;
            state.highestFloor = state.floor;
            state.challenge = challengeFor(state.floor, state.difficulty);
        } else {
            state.failedChallenges++;
            state.lives--;
            state.message = bust ? 'Bust: één leven verloren.' : 'Opdracht gemist: één leven verloren.';
            if (state.lives === 0) {
                state.done = true;
                state.message += ' Geen levens meer.';
                return;
            }
        }
        state.visit = [];
        state.visitTotal = 0;
        state.hitNumbers = [];
        state.checkoutRemaining = null;
    }

    return Object.freeze({ presets, floorLimits, challengeFor, create, throwDart });
})();

if (typeof window !== 'undefined') window.DartLabTowerClimb = DartLabTowerClimb;
if (typeof module !== 'undefined' && module.exports) module.exports = DartLabTowerClimb;
