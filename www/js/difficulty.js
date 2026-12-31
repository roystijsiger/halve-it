/* X01 averages are used only when both the score and dart count are known. */
const DartLabDifficulty = (() => {
    const presets = Object.freeze([
        Object.freeze({ id: 'beginner', label: 'Beginner', minimumAverage: 0 }),
        Object.freeze({ id: 'amateur', label: 'Amateur', minimumAverage: 35 }),
        Object.freeze({ id: 'intermediate', label: 'Intermediate', minimumAverage: 50 }),
        Object.freeze({ id: 'advanced', label: 'Advanced', minimumAverage: 65 }),
        Object.freeze({ id: 'professional', label: 'Professional', minimumAverage: 80 })
    ]);
    const minimumVisits = 10;
    const minimumDarts = 30;
    const recentVisits = 30;
    const adaptive = Object.freeze({ id: 'adaptive', label: 'Adaptive' });

    function recommend({ playerId, visits, sessions, previousDifficulty = null }) {
        if (typeof playerId !== 'string' || !playerId || !Array.isArray(visits) || !Array.isArray(sessions)) {
            throw new TypeError('Een speler en gespeelde beurten en sessies zijn vereist.');
        }
        const previousIndex = previousDifficulty === null
            ? -1 : presets.findIndex(preset => preset.id === previousDifficulty);
        if (previousDifficulty !== null && previousIndex === -1) {
            throw new RangeError('Onbekend vorig moeilijkheidsniveau.');
        }
        const eligibleSessions = new Set(sessions.filter(session =>
            session.gameMode === 'x01' && session.status === 'completed'
        ).map(session => session.id));
        const sample = visits.filter(visit =>
            visit.playerId === playerId && eligibleSessions.has(visit.sessionId) &&
            visit.game === 'x01' && !visit.voided && visit.outcome !== 'undone' &&
            Number.isInteger(visit.dartsThrown) && visit.dartsThrown >= 1 && visit.dartsThrown <= 3 &&
            Number.isInteger(visit.visitPoints) && visit.visitPoints >= 0 && visit.visitPoints <= 180 &&
            ['recorded', 'derived'].includes(visit.scoreSource) && Number.isFinite(Date.parse(visit.recordedAt))
        ).sort((left, right) => Date.parse(right.recordedAt) - Date.parse(left.recordedAt) ||
            String(left.id || '').localeCompare(String(right.id || '')))
            .slice(0, recentVisits);
        const sampleKey = JSON.stringify(sample.map(visit => [
            visit.id || null, visit.sessionId, visit.recordedAt, visit.visitPoints,
            visit.dartsThrown, visit.outcome
        ]));
        const darts = sample.reduce((sum, visit) => sum + visit.dartsThrown, 0);
        if (sample.length < minimumVisits || darts < minimumDarts) {
            return {
                difficulty: 'beginner', average: null, visits: sample.length, darts, sampleKey,
                explanation: `Nog te weinig bekende X01-beurten (${sample.length}/${minimumVisits}, ${darts}/${minimumDarts} pijlen); start met Beginner.`
            };
        }
        const points = sample.reduce((sum, visit) =>
            sum + (visit.outcome === 'bust' ? 0 : visit.visitPoints), 0);
        const average = points * 3 / darts;
        let index = presets.reduce((result, preset, position) =>
            average >= preset.minimumAverage ? position : result, 0);
        if (previousIndex !== -1) {
            index = Math.max(previousIndex - 1, Math.min(previousIndex + 1, index));
        }
        return {
            difficulty: presets[index].id, average, visits: sample.length, darts, sampleKey,
            explanation: `Advies op basis van ${sample.length} recente X01-beurten met ${darts} bekende pijlen: ${average.toFixed(1)} per drie pijlen.`
        };
    }

    async function forPlayer(store, playerId, { persist = false } = {}) {
        if (!store || typeof store.get !== 'function' || typeof store.list !== 'function' ||
            typeof store.put !== 'function') throw new TypeError('Een lokale opslag is vereist.');
        const key = `difficulty-recommendation:${playerId}`;
        const [visits, sessions, saved] = await Promise.all([
            store.list('visits'), store.list('gameSessions'), store.get('settings', key)
        ]);
        const previous = saved ? saved.value : null;
        if (previous !== null && (!previous || typeof previous.sampleKey !== 'string' ||
            !presets.some(preset => preset.id === previous.difficulty))) {
            throw new Error('Het opgeslagen moeilijkheidsadvies is ongeldig.');
        }
        const result = recommend({
            playerId, visits, sessions, previousDifficulty: previous ? previous.difficulty : null
        });
        if (previous && result.average !== null && previous.sampleKey === result.sampleKey) {
            result.difficulty = previous.difficulty;
            result.explanation += ' Het advies blijft gelijk zolang deze meetgegevens niet veranderen.';
        }
        if (persist) await store.put('settings', {
            key, value: { difficulty: result.difficulty, sampleKey: result.sampleKey }
        });
        return result;
    }

    return Object.freeze({ presets, adaptive, minimumVisits, minimumDarts, recentVisits, recommend, forPlayer });
})();

if (typeof window !== 'undefined') window.DartLabDifficulty = DartLabDifficulty;
if (typeof module !== 'undefined' && module.exports) module.exports = DartLabDifficulty;
