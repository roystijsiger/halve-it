const DartLabCaptureBoard = (() => {
    const thresholds = Object.freeze([3, 5, 7]);
    const roundLimits = Object.freeze([5, 10, 20]);
    const targetLimits = Object.freeze([5, 10, 20]);
    const endings = Object.freeze(['rounds', 'target', 'full']);

    function create({ threshold, ending, roundLimit, targetLimit } = {}) {
        if (!thresholds.includes(threshold) || !endings.includes(ending) ||
            (ending === 'rounds' && !roundLimits.includes(roundLimit)) ||
            (ending === 'target' && !targetLimits.includes(targetLimit))) {
            throw new RangeError('Kies geldige spelregels voor Capture the Board.');
        }
        return {
            mode: 'capture-board', threshold, ending,
            roundLimit: ending === 'rounds' ? roundLimit : null,
            targetLimit: ending === 'target' ? targetLimit : null,
            board: Array.from({ length: 20 }, () => ({ owner: null, controller: null, strength: 0 })),
            player: 0, round: 1, visit: [], darts: 0, dartsByPlayer: [0, 0],
            captures: [0, 0], history: [], done: false, winner: null, message: ''
        };
    }

    function scores(state) {
        return [0, 1].map(player => state.board.filter(cell => cell.owner === player).length);
    }

    function throwDart(state, dart) {
        if (state.done) throw new Error('Capture the Board is afgelopen.');
        const values = { single: 1, double: 2, triple: 3 };
        if (!dart || typeof dart.label !== 'string' ||
            !(dart.segment === 'miss' || dart.segment === 'bull' || dart.segment === 'doubleBull' ||
                (values[dart.segment] && Number.isInteger(dart.number) && dart.number >= 1 && dart.number <= 20))) {
            throw new TypeError('Ongeldige pijl.');
        }
        state.history.push(JSON.stringify({ ...state, history: [] }));
        const player = state.player;
        state.darts++;
        state.dartsByPlayer[player]++;
        state.visit.push(dart.label);
        state.message = '';
        if (values[dart.segment]) {
            const cell = state.board[dart.number - 1];
            let strength = values[dart.segment];
            if (cell.controller !== null && cell.controller !== player) {
                const removed = Math.min(strength, cell.strength);
                cell.strength -= removed;
                strength -= removed;
                if (!cell.strength) {
                    cell.owner = null;
                    cell.controller = null;
                }
            }
            if (strength && (cell.controller === null || cell.controller === player)) {
                cell.controller = player;
                cell.strength = Math.min(state.threshold, cell.strength + strength);
                if (cell.strength === state.threshold && cell.owner !== player) {
                    cell.owner = player;
                    state.captures[player]++;
                    state.message = `Speler ${player + 1} verovert ${dart.number}!`;
                }
            }
        }
        const captured = scores(state);
        if ((state.ending === 'target' && captured[player] >= state.targetLimit) ||
            (state.ending === 'full' && captured[0] + captured[1] === 20)) {
            state.done = true;
        } else if (state.visit.length === 3) {
            if (player === 1 && state.ending === 'rounds' && state.round === state.roundLimit) {
                state.done = true;
            } else {
                state.player = 1 - player;
                if (state.player === 0) state.round++;
                state.visit = [];
            }
        }
        if (state.done) {
            state.winner = captured[0] === captured[1] ? null : captured[0] > captured[1] ? 0 : 1;
            state.message = state.winner === null ? 'Gelijkspel!' : `Speler ${state.winner + 1} wint!`;
        }
    }

    return Object.freeze({ thresholds, roundLimits, targetLimits, endings, create, scores, throwDart });
})();

if (typeof window !== 'undefined') window.DartLabCaptureBoard = DartLabCaptureBoard;
if (typeof module !== 'undefined' && module.exports) module.exports = DartLabCaptureBoard;
