const DartLabTimeAttack = (() => {
    const presets = Object.freeze({
        beginner: Object.freeze({ targets: ['number'] }),
        amateur: Object.freeze({ targets: ['number', 'single'] }),
        intermediate: Object.freeze({ targets: ['single', 'double'] }),
        advanced: Object.freeze({ targets: ['single', 'double', 'triple'] }),
        professional: Object.freeze({ targets: ['double', 'triple', 'bullseye'] })
    });
    const durations = Object.freeze([2, 5, 10]);

    function challengeFor(index, difficulty) {
        const types = presets[difficulty].targets;
        const type = types[index % types.length];
        const number = 20 - index % 20;
        const label = type === 'number' ? `Raak ${number}` : type === 'single' ? `Raak S${number}`
            : type === 'double' ? `Raak D${number}` : type === 'triple' ? `Raak T${number}` : 'Raak bullseye';
        return { type, number: type === 'bullseye' ? 50 : number, label };
    }

    function create({ difficulty, minutes, now = Date.now() } = {}) {
        if (!Object.prototype.hasOwnProperty.call(presets, difficulty) || !durations.includes(minutes) ||
            !Number.isFinite(now)) throw new RangeError('Kies een geldige moeilijkheid en tijdsduur.');
        return {
            mode: 'time-attack', difficulty, minutes, deadline: now + minutes * 60000,
            remainingMs: minutes * 60000, paused: false, done: false,
            completedTargets: 0, darts: 0, score: 0, visit: [], history: [], message: '',
            challenge: challengeFor(0, difficulty)
        };
    }

    function remaining(state, now = Date.now()) {
        return Math.max(0, state.paused ? state.remainingMs : state.deadline - now);
    }

    function pause(state, now = Date.now()) {
        if (state.done || state.paused) throw new Error('De timer kan niet worden gepauzeerd.');
        state.remainingMs = remaining(state, now);
        if (!state.remainingMs) return false;
        state.deadline = null;
        state.paused = true;
        return true;
    }

    function resume(state, now = Date.now()) {
        if (state.done || !state.paused) throw new Error('De timer kan niet worden hervat.');
        state.deadline = now + state.remainingMs;
        state.paused = false;
    }

    function throwDart(state, dart, now = Date.now()) {
        if (state.done || (!state.paused && remaining(state, now) === 0)) throw new Error('De tijd is om.');
        if (!dart || typeof dart.label !== 'string' || !Number.isInteger(dart.points)) throw new TypeError('Ongeldige pijl.');
        state.history.push(JSON.stringify({ ...state, history: [] }));
        state.darts++;
        state.visit.push(dart.label);
        if (state.visit.length > 3) state.visit.shift();
        const challenge = state.challenge;
        const hit = challenge.type === 'number' ? dart.number === challenge.number
            : challenge.type === 'bullseye' ? dart.segment === 'doubleBull'
                : dart.number === challenge.number && dart.segment === challenge.type;
        state.message = '';
        if (hit) {
            state.completedTargets++;
            state.score += 100;
            state.challenge = challengeFor(state.completedTargets, state.difficulty);
            state.message = 'Doel geraakt: +100 punten!';
        }
    }

    return Object.freeze({ presets, durations, create, remaining, pause, resume, throwDart });
})();

if (typeof window !== 'undefined') window.DartLabTimeAttack = DartLabTimeAttack;
if (typeof module !== 'undefined' && module.exports) module.exports = DartLabTimeAttack;
