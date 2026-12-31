(function (root) {
    'use strict';

    const checkout = typeof module !== 'undefined' && module.exports
        ? require('./checkout-engine') : root.CheckoutEngine;
    const dartPoints = new Set([0, 25, 50]);
    for (let number = 1; number <= 20; number++) {
        dartPoints.add(number);
        dartPoints.add(number * 2);
        dartPoints.add(number * 3);
    }
    const possibleTotals = new Set();
    for (const first of dartPoints) {
        for (const second of dartPoints) {
            for (const third of dartPoints) possibleTotals.add(first + second + third);
        }
    }

    function validateVisits(startingScore, visits) {
        if (![301, 501].includes(startingScore) || !Array.isArray(visits) || !visits.length) return false;
        let score = startingScore;
        for (let index = 0; index < visits.length; index++) {
            const visit = visits[index];
            if (!visit || visit.scoreBefore !== score || !Number.isInteger(visit.visitPoints) ||
                visit.visitPoints < 0 || visit.visitPoints > 180 ||
                !['scored', 'bust', 'checkout'].includes(visit.outcome) ||
                !['darts', 'visit'].includes(visit.detail) || !Array.isArray(visit.darts)) return false;
            const after = score - visit.visitPoints;
            if (visit.outcome === 'scored' && (after < 2 || visit.scoreAfter !== after)) return false;
            if (visit.outcome === 'checkout' && (after !== 0 || visit.scoreAfter !== 0 ||
                index !== visits.length - 1)) return false;
            if (visit.outcome === 'bust' && (visit.scoreAfter !== score || after > 1)) return false;
            if (visit.detail === 'visit') {
                if (visit.darts.length !== 0 || !possibleTotals.has(visit.visitPoints) ||
                    (visit.outcome === 'checkout' &&
                        (score > 170 || !checkout.isCheckable(score, 3)))) return false;
            } else {
                if (visit.darts.length < 1 || visit.darts.length > 3 ||
                    (visit.outcome === 'scored' && visit.darts.length !== 3)) return false;
                let dartScore = score;
                let total = 0;
                for (let dartIndex = 0; dartIndex < visit.darts.length; dartIndex++) {
                    const dart = visit.darts[dartIndex];
                    const canonical = dart && checkout.getDart(dart.label);
                    if (!canonical || dart.points !== canonical.points || dart.isDouble !== canonical.isDouble ||
                        (dart.position !== undefined && dart.position !== dartIndex + 1)) return false;
                    total += dart.points;
                    dartScore -= dart.points;
                    const bust = dartScore < 0 || dartScore === 1 || (dartScore === 0 && !dart.isDouble);
                    const finished = dartScore === 0 && dart.isDouble;
                    const last = dartIndex === visit.darts.length - 1;
                    if ((!last && (bust || finished)) ||
                        (last && ((visit.outcome === 'bust') !== bust ||
                            (visit.outcome === 'checkout') !== finished))) return false;
                }
                if (total !== visit.visitPoints) return false;
            }
            score = visit.scoreAfter;
        }
        return visits[visits.length - 1].outcome === 'checkout';
    }

    function findCandidates({ playerId, startingScore, sessions, sets, legs, visits }) {
        if (typeof playerId !== 'string' || !playerId || ![301, 501].includes(startingScore) ||
            ![sessions, sets, legs, visits].every(Array.isArray)) {
            throw new TypeError('Een speler en lokale X01-gegevens zijn vereist.');
        }
        const eligibleSessions = new Map(sessions.filter(session =>
            session.gameMode === 'x01' && session.status === 'completed' && session.metadata &&
            session.metadata.startingScore === startingScore
        ).map(session => [session.id, session]));
        const eligibleSets = new Map(sets.filter(set =>
            eligibleSessions.has(set.sessionId) && Number.isInteger(set.number)
        ).map(set => [set.id, set]));
        const result = [];
        for (const leg of legs) {
            const set = eligibleSets.get(leg.setId);
            if (!set || leg.sessionId !== set.sessionId || leg.status !== 'completed' ||
                !Number.isFinite(Date.parse(leg.completedAt)) ||
                leg.winnerPlayerId !== playerId || !Number.isInteger(leg.number)) continue;
            const matching = visits.filter(visit => visit.sessionId === leg.sessionId &&
                visit.playerId === playerId && visit.game === 'x01' &&
                visit.set === set.number && visit.leg === leg.number && !visit.voided &&
                visit.outcome !== 'undone');
            if (!matching.length || matching.some(visit =>
                visit.scoreSource !== 'recorded' || !Number.isFinite(Date.parse(visit.recordedAt)))) continue;
            matching.sort((left, right) => Date.parse(left.recordedAt) - Date.parse(right.recordedAt));
            if (matching.some((visit, index) => index > 0 &&
                Date.parse(visit.recordedAt) === Date.parse(matching[index - 1].recordedAt))) continue;
            const playback = matching.map(visit => ({
                scoreBefore: visit.scoreBefore,
                scoreAfter: visit.scoreAfter,
                visitPoints: visit.visitPoints,
                outcome: visit.outcome,
                detail: visit.detail,
                darts: Array.isArray(visit.darts) ? visit.darts.map(dart => dart && ({
                    position: dart.position,
                    label: dart.label,
                    points: dart.points,
                    isDouble: dart.isDouble
                })) : null
            }));
            if (!validateVisits(startingScore, playback)) continue;
            result.push({
                sourceSessionId: leg.sessionId,
                sourceLegId: leg.id,
                playerId,
                startingScore,
                setNumber: set.number,
                legNumber: leg.number,
                completedAt: leg.completedAt,
                visits: playback
            });
        }
        return result.sort((left, right) =>
            String(right.completedAt || '').localeCompare(String(left.completedAt || '')));
    }

    function validatePlayback(ghost, startingScore, remaining) {
        return Boolean(ghost && ghost.startingScore === startingScore &&
            typeof ghost.sourceSessionId === 'string' && typeof ghost.sourceLegId === 'string' &&
            Array.isArray(ghost.visits) && Number.isInteger(ghost.cursor) &&
            ghost.cursor >= 0 && ghost.cursor < ghost.visits.length &&
            validateVisits(startingScore, ghost.visits) &&
            remaining === (ghost.cursor === 0 ? startingScore : ghost.visits[ghost.cursor - 1].scoreAfter));
    }

    const api = Object.freeze({ findCandidates, validateVisits, validatePlayback });
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (root) root.X01Ghost = api;
})(typeof window !== 'undefined' ? window : null);
