(function (root) {
    'use strict';

    const checkout = typeof module !== 'undefined' && module.exports
        ? require('./checkout-engine') : root.CheckoutEngine;
    const DAY = 24 * 60 * 60 * 1000;
    const MIN_SCORING_VISITS = 10;
    const MIN_TARGET_DARTS = 15;
    const MIN_ROUTES = 10;
    const exercises = Object.freeze({
        doubles: { game: 'bob-27', name: "Bob's 27", reason: 'Oefen gericht op verschillende dubbels.' },
        checkout: { game: 'checkout-trainer', name: 'Checkout Trainer', reason: 'Oefen aanbevolen routes en alternatieven.' },
        finishing: { game: 'catch-40', name: 'Catch 40', reason: 'Oefen echte checkouts van 61 tot en met 100.' },
        scoring: { game: 'scoring-challenge', name: 'Scoring Challenge', reason: 'Train je scoring met een vast aantal pijlen.' },
        segments: { game: 'around-clock', name: 'Around the Clock', reason: 'Train gericht op bordsegmenten.' }
    });

    function monthKey(date) {
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    }

    function average(visits, minimumVisits = MIN_SCORING_VISITS) {
        const darts = visits.reduce((sum, visit) => sum + visit.dartsThrown, 0);
        const points = visits.reduce((sum, visit) => sum + (visit.outcome === 'bust' ? 0 : visit.visitPoints), 0);
        return { value: visits.length >= minimumVisits && darts >= minimumVisits * 3 ? points * 3 / darts : null,
            visits: visits.length, darts };
    }

    function analyze({ playerId, visits, sessions, results, events, now = new Date() }) {
        if (typeof playerId !== 'string' || !playerId ||
            ![visits, sessions, results, events].every(Array.isArray) ||
            !(now instanceof Date) || !Number.isFinite(now.getTime())) {
            throw new TypeError('Een speler, geldige meetgegevens en datum zijn vereist.');
        }
        const end = now.getTime();
        const completed = new Map(sessions.filter(session => session && session.status === 'completed')
            .map(session => [session.id, session]));
        const scoring = visits.filter(visit => {
            const timestamp = Date.parse(visit.recordedAt);
            return visit.playerId === playerId && completed.has(visit.sessionId) &&
                completed.get(visit.sessionId).gameMode === 'x01' && visit.game === 'x01' &&
                !visit.voided && visit.outcome !== 'undone' && timestamp <= end &&
                Number.isFinite(timestamp) && Number.isInteger(visit.dartsThrown) &&
                visit.dartsThrown >= 1 && visit.dartsThrown <= 3 &&
                Number.isInteger(visit.visitPoints) && visit.visitPoints >= 0 && visit.visitPoints <= 180 &&
                ['recorded', 'derived'].includes(visit.scoreSource);
        });
        const recent = scoring.filter(visit => Date.parse(visit.recordedAt) >= end - 90 * DAY);
        const recentAverage = average(recent);
        const thisMonth = monthKey(now);
        const lastMonth = monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));
        const monthly = {
            current: average(scoring.filter(visit => monthKey(new Date(visit.recordedAt)) === thisMonth), 5),
            previous: average(scoring.filter(visit => monthKey(new Date(visit.recordedAt)) === lastMonth), 5)
        };
        const threeDartVisits = recent.filter(visit => visit.dartsThrown === 3);
        let consistency = null;
        if (threeDartVisits.length >= MIN_SCORING_VISITS) {
            const values = threeDartVisits.map(visit => visit.outcome === 'bust' ? 0 : visit.visitPoints);
            const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
            consistency = {
                deviation: Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length),
                visits: values.length
            };
        }

        const targets = new Map();
        function addTarget(label, timestamp, attempts, hits) {
            if (!Number.isFinite(timestamp) || timestamp > end || timestamp < end - 60 * DAY ||
                !Number.isInteger(attempts) || !Number.isInteger(hits) ||
                attempts < 1 || hits < 0 || hits > attempts) return;
            const record = targets.get(label) || { label, recent: { attempts: 0, hits: 0 }, previous: { attempts: 0, hits: 0 } };
            const period = timestamp >= end - 30 * DAY ? record.recent : record.previous;
            period.attempts += attempts;
            period.hits += hits;
            targets.set(label, record);
        }

        visits.forEach(visit => {
            const session = completed.get(visit.sessionId);
            if (visit.playerId !== playerId || !session || session.gameMode !== 'half-it' ||
                visit.game !== 'half-it' || visit.voided || !Number.isInteger(visit.target) ||
                visit.target < 1 || visit.target > 20 || !Array.isArray(visit.darts)) return;
            const known = visit.darts.filter(dart => dart && typeof dart.onTarget === 'boolean');
            addTarget(String(visit.target), Date.parse(visit.recordedAt), known.length,
                known.filter(dart => dart.onTarget).length);
        });

        results.forEach(result => {
            const session = completed.get(result.sessionId);
            const data = result.data;
            if (result.playerId !== playerId || !session || session.gameMode !== 'pro-practice' ||
                !data || data.mode !== 'around-clock' || !Array.isArray(data.targetStats) ||
                !['any', 'single', 'double', 'triple'].includes(data.targetType)) return;
            const prefix = { any: '', single: 'S', double: 'D', triple: 'T' }[data.targetType];
            data.targetStats.forEach(stat => {
                if (!stat || !Number.isInteger(stat.target) || stat.target < 1 || stat.target > 21 ||
                    (stat.target === 21 && data.bullFinish !== true)) return;
                addTarget(stat.target === 21 ? 'DBull' : `${prefix}${stat.target}`,
                    Date.parse(session.completedAt), stat.darts, stat.hits);
            });
        });

        const undone = new Set(events.filter(event => event.type === 'dart.corrected' && event.payload &&
            event.payload.action === 'undo').map(event => `${event.sessionId}:${event.payload.actionId}`));
        events.forEach(event => {
            const session = completed.get(event.sessionId);
            const payload = event.payload;
            if (event.type !== 'dart.thrown' || !session || session.gameMode !== 'pro-practice' ||
                !session.metadata || session.metadata.engineMode !== 'bob' || !payload ||
                payload.playerId !== playerId || typeof payload.actionId !== 'string' ||
                undone.has(`${event.sessionId}:${payload.actionId}`) ||
                !Number.isInteger(payload.order) || payload.order < 1 || payload.order > 63) return;
            const dart = checkout.getDart(payload.label);
            if (!dart && payload.onTarget !== false) return;
            const number = Math.floor((payload.order - 1) / 3) + 1;
            const target = number === 21 ? 'DBull' : `D${number}`;
            addTarget(target, Date.parse(event.occurredAt), 1, dart && dart.label === target ? 1 : 0);
        });
        const segments = [...targets.values()].sort((a, b) => a.label.localeCompare(b.label, 'nl', { numeric: true }));
        const doubles = segments.filter(segment => segment.label.startsWith('D')).reduce((summary, segment) => ({
            attempts: summary.attempts + segment.recent.attempts,
            hits: summary.hits + segment.recent.hits
        }), { attempts: 0, hits: 0 });
        doubles.rate = doubles.attempts >= MIN_TARGET_DARTS ? doubles.hits / doubles.attempts : null;

        const routes = results.reduce((summary, result) => {
            const session = completed.get(result.sessionId);
            const data = result.data;
            const timestamp = session && Date.parse(session.completedAt);
            if (result.playerId !== playerId || !session || session.gameMode !== 'checkout-trainer' ||
                !Number.isFinite(timestamp) || timestamp > end || timestamp < end - 90 * DAY || !data ||
                !Number.isInteger(data.questionCount) || !Number.isInteger(data.correctCount) ||
                data.questionCount < 1 || data.correctCount < 0 || data.correctCount > data.questionCount) return summary;
            summary.questions += data.questionCount;
            summary.recommended += data.correctCount;
            return summary;
        }, { questions: 0, recommended: 0 });
        routes.rate = routes.questions >= MIN_ROUTES ? routes.recommended / routes.questions : null;

        const components = [];
        if (recentAverage.value !== null) components.push({ name: 'scoring', value: Math.min(100, recentAverage.value), weight: 60 });
        if (doubles.rate !== null) components.push({ name: 'dubbels', value: doubles.rate * 100, weight: 25 });
        if (routes.rate !== null) components.push({ name: 'routekeuze', value: routes.rate * 100, weight: 15 });
        const rating = recentAverage.value === null ? null : Math.round(
            components.reduce((sum, component) => sum + component.value * component.weight, 0) /
            components.reduce((sum, component) => sum + component.weight, 0));

        const priority = [];
        if (doubles.rate !== null && doubles.rate < 0.30) priority.push('doubles', 'finishing');
        if (routes.rate !== null && routes.rate < 0.70) priority.push('checkout');
        if (recentAverage.value !== null && recentAverage.value < 50 ||
            consistency && consistency.deviation > 30) priority.push('scoring');
        const weakest = segments.filter(item => !item.label.startsWith('D') && item.recent.attempts >= 9)
            .sort((a, b) => a.recent.hits / a.recent.attempts - b.recent.hits / b.recent.attempts)[0] || null;
        if (weakest && weakest.recent.hits / weakest.recent.attempts < 0.4) priority.push('segments');
        const plan = [...new Set([...priority, 'scoring', 'doubles', 'checkout', 'finishing', 'segments'])]
            .slice(0, 3).map(key => {
                let reason = exercises[key].reason;
                if (priority.includes(key) && ['doubles', 'finishing'].includes(key)) {
                    reason = `Je raakte ${doubles.hits} van ${doubles.attempts} bekende dubbeldoelen in de afgelopen 30 dagen. ${reason}`;
                } else if (priority.includes(key) && key === 'checkout') {
                    reason = `${routes.recommended} van ${routes.questions} antwoorden waren aanbevolen of een goed alternatief. ${reason}`;
                } else if (priority.includes(key) && key === 'scoring') {
                    reason = recentAverage.value < 50
                        ? `Je recente X01-gemiddelde is ${recentAverage.value.toFixed(1)} per drie pijlen. ${reason}`
                        : `Je spreiding is ${consistency.deviation.toFixed(1)} punten per beurt. ${reason}`;
                } else if (priority.includes(key) && key === 'segments') {
                    reason = `Op ${weakest.label} raakte je ${weakest.recent.hits} van ${weakest.recent.attempts} bekende doelen. ${reason}`;
                }
                return { ...exercises[key], focus: key, reason };
            });
        return { scoring: recentAverage, monthly, consistency, doubles, routes, segments, weakest,
            rating, components, plan, personalized: priority.length > 0,
            hasMeasurements: recentAverage.value !== null || doubles.rate !== null || routes.rate !== null };
    }

    const api = Object.freeze({ analyze, MIN_SCORING_VISITS, MIN_TARGET_DARTS, MIN_ROUTES });
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (root) root.DartLabCoach = api;
})(typeof window !== 'undefined' ? window : null);
