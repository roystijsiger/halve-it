const DartLabTreasureHunt = (() => {
    const presets = Object.freeze({
        beginner: Object.freeze({ treasures: 4, darts: 24, clueRange: 1, segments: ['any'] }),
        amateur: Object.freeze({ treasures: 5, darts: 25, clueRange: 5, segments: ['any'] }),
        intermediate: Object.freeze({ treasures: 6, darts: 26, clueRange: 5, segments: ['any', 'single'] }),
        advanced: Object.freeze({ treasures: 7, darts: 28, clueRange: 5, segments: ['single', 'double'] }),
        professional: Object.freeze({ treasures: 8, darts: 30, clueRange: 10, segments: ['double', 'triple'] })
    });
    const rewards = Object.freeze(['bonus', 'darts', 'multiplier', 'clue']);

    function create({ difficulty, random = Math.random } = {}) {
        if (!Object.prototype.hasOwnProperty.call(presets, difficulty) || typeof random !== 'function') {
            throw new RangeError('Kies een geldige moeilijkheid.');
        }
        const preset = presets[difficulty];
        const numbers = Array.from({ length: 20 }, (_, index) => index + 1);
        for (let index = numbers.length - 1; index > 0; index--) {
            const value = random();
            if (!Number.isFinite(value) || value < 0 || value >= 1) throw new RangeError('Ongeldige willekeurige waarde.');
            const other = Math.floor(value * (index + 1));
            [numbers[index], numbers[other]] = [numbers[other], numbers[index]];
        }
        const treasures = numbers.slice(0, preset.treasures).map((number, index) => ({
            number,
            segment: preset.segments[index % preset.segments.length],
            reward: rewards[index % rewards.length]
        }));
        const state = {
            mode: 'treasure-hunt', difficulty, dartLimit: preset.darts,
            treasureLimit: preset.treasures, clueRange: preset.clueRange, treasures,
            found: 0, darts: 0, bonusDarts: 0, score: 0, multiplier: 1, reveal: false,
            visit: [], history: [], discoveries: [], done: false, message: '', challenge: null
        };
        updateChallenge(state);
        return state;
    }

    function updateChallenge(state) {
        const treasure = state.treasures[state.found];
        if (!treasure) {
            state.challenge = null;
            return;
        }
        const low = Math.floor((treasure.number - 1) / state.clueRange) * state.clueRange + 1;
        const high = Math.min(20, low + state.clueRange - 1);
        const number = state.reveal || low === high ? `${treasure.number}` : `${low}–${high}`;
        const segment = { any: 'Elk vak', single: 'Single', double: 'Dubbel', triple: 'Triple' }[treasure.segment];
        state.challenge = { label: `${segment} ${number}`, clue: number, segment: treasure.segment, index: state.found + 1 };
    }

    function throwDart(state, dart) {
        if (state.done) throw new Error('Treasure Hunt is afgelopen.');
        if (!dart || typeof dart.label !== 'string' || !Number.isInteger(dart.points)) throw new TypeError('Ongeldige pijl.');
        state.history.push(JSON.stringify({ ...state, history: [] }));
        state.darts++;
        state.visit.push(dart.label);
        if (state.visit.length > 3) state.visit.shift();
        const treasure = state.treasures[state.found];
        const hit = dart.number === treasure.number &&
            (treasure.segment === 'any' || dart.segment === treasure.segment);
        state.message = '';
        if (hit) {
            const earned = 100 * state.multiplier + (treasure.reward === 'bonus' ? 100 : 0);
            state.score += earned;
            state.multiplier = treasure.reward === 'multiplier' ? 2 : 1;
            state.reveal = treasure.reward === 'clue';
            if (treasure.reward === 'darts') state.bonusDarts += 2;
            state.discoveries.push({ ...treasure, dart: state.darts, earned });
            state.found++;
            const rewardLabel = { bonus: 'bonuspunten', darts: '2 extra pijlen', multiplier: '2x volgende schat', clue: 'volgende locatie onthuld' }[treasure.reward];
            const hasNext = state.found < state.treasureLimit;
            const showReward = hasNext || !['clue', 'multiplier'].includes(treasure.reward);
            state.message = `Schat gevonden: +${earned} punten${showReward ? ` · ${rewardLabel}` : ''}.`;
            updateChallenge(state);
        }
        if (state.found === state.treasureLimit || state.darts >= state.dartLimit + state.bonusDarts) {
            state.done = true;
            state.message += state.found === state.treasureLimit ? ' Alle schatten gevonden!' : ' Geen pijlen meer.';
        }
    }

    return Object.freeze({ presets, create, throwDart });
})();

if (typeof window !== 'undefined') window.DartLabTreasureHunt = DartLabTreasureHunt;
if (typeof module !== 'undefined' && module.exports) module.exports = DartLabTreasureHunt;
