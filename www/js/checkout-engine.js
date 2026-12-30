(function (root) {
    'use strict';

    const darts = [];
    for (let number = 1; number <= 20; number++) {
        darts.push(Object.freeze({ label: `S${number}`, number, segment: 'single', points: number, isDouble: false }));
        darts.push(Object.freeze({ label: `D${number}`, number, segment: 'double', points: number * 2, isDouble: true }));
        darts.push(Object.freeze({ label: `T${number}`, number, segment: 'triple', points: number * 3, isDouble: false }));
    }
    darts.push(Object.freeze({ label: 'Bull', number: 25, segment: 'bull', points: 25, isDouble: false }));
    darts.push(Object.freeze({ label: 'DBull', number: 50, segment: 'doubleBull', points: 50, isDouble: true }));
    const miss = Object.freeze({ label: 'Miss', number: 0, segment: 'miss', points: 0, isDouble: false });
    const targets = [miss, ...darts];
    const doubles = darts.filter(dart => dart.isDouble);
    const byLabel = new Map(targets.map(dart => [dart.label.toUpperCase(), dart]));
    const cache = new Map();

    function getDart(value) {
        const label = typeof value === 'string' ? value : value && value.label;
        if (typeof label !== 'string') return null;
        const normalized = label.trim().toUpperCase();
        const aliases = { TOPS: 'D20', '25': 'BULL', '50': 'DBULL', BULLSEYE: 'DBULL', SBULL: 'BULL', MISS: 'MISS' };
        return byLabel.get(aliases[normalized] || normalized) || null;
    }

    function checkArguments(score, dartsRemaining) {
        if (!Number.isInteger(score) || score < 2 || score > 170) throw new RangeError('Score must be an integer from 2 to 170.');
        if (!Number.isInteger(dartsRemaining) || dartsRemaining < 1 || dartsRemaining > 3) throw new RangeError('Darts remaining must be 1, 2 or 3.');
    }

    function key(route) {
        return route.map(dart => dart.label).join('|');
    }

    function routesFor(score, count) {
        const cacheKey = `${score}/${count}`;
        if (cache.has(cacheKey)) return cache.get(cacheKey);
        const routes = [];
        for (const dart of doubles) {
            if (dart.points === score) routes.push([dart]);
        }
        if (count > 1) {
            for (const dart of targets) {
                const remaining = score - dart.points;
                if (remaining < 2) continue;
                for (const suffix of routesFor(remaining, count - 1)) routes.push([dart, ...suffix]);
            }
        }
        cache.set(cacheKey, routes);
        return routes;
    }

    function getAllValidCheckouts(score, dartsRemaining) {
        checkArguments(score, dartsRemaining);
        return routesFor(score, dartsRemaining).map(route => route.slice());
    }

    function validateCheckout(score, dartsRemaining, route) {
        checkArguments(score, dartsRemaining);
        if (!Array.isArray(route) || !route.length) return { valid: false, reason: 'Vul minstens één pijl in.' };
        if (route.length > dartsRemaining) return { valid: false, reason: 'Je gebruikt meer pijlen dan beschikbaar.' };
        let remaining = score;
        for (let index = 0; index < route.length; index++) {
            const dart = getDart(route[index]);
            if (!dart) return { valid: false, reason: 'De route bevat een onbekend vak.' };
            remaining -= dart.points;
            if (remaining < 0 || remaining === 1 || (remaining === 0 && !dart.isDouble)) {
                return { valid: false, reason: 'Deze worp is bust: je gaat onder nul, houdt 1 over of eindigt niet op een dubbel.' };
            }
            if (remaining === 0 && index < route.length - 1) return { valid: false, reason: 'De leg is al uit voordat de route eindigt.' };
        }
        if (remaining !== 0) return { valid: false, reason: `Er blijven ${remaining} punten staan.` };
        return { valid: true, reason: 'De route eindigt op een dubbel.' };
    }

    function isCheckable(score, dartsRemaining) {
        checkArguments(score, dartsRemaining);
        return routesFor(score, dartsRemaining).length > 0;
    }

    function isBogey(score) {
        checkArguments(score, 3);
        return !isCheckable(score, 3);
    }

    function preferencesFor(preferences) {
        const prefs = preferences || {};
        const preferred = (prefs.preferredDoubles || []).map(getDart);
        if (preferred.some(dart => !dart || !dart.isDouble)) throw new TypeError('Preferred doubles must be double labels.');
        return { preferred, overrides: prefs.overrides || {} };
    }

    function routePenalty(score, dartsRemaining, route, prefs) {
        const finish = route[route.length - 1];
        let penalty = route.length * 4;
        let remaining = score;
        for (let i = 0; i < route.length - 1; i++) {
            const dart = route[i];
            const left = dartsRemaining - i - 1;
            if (dart.segment === 'miss') penalty += 20;
            if (dart.segment === 'doubleBull' || dart.segment === 'bull') penalty += 10;
            if (dart.segment === 'double') penalty += 12;
            if (dart.segment === 'triple') {
                penalty += 6 + (20 - dart.number) * 0.08;
                const afterSingle = remaining - dart.number;
                if (afterSingle >= 2 && afterSingle <= 170 && isCheckable(afterSingle, left)) {
                    penalty -= 4;
                    if (left > 1 && routesFor(afterSingle, left).some(recovery =>
                        recovery.length === 2 && recovery[0].segment === 'single' &&
                        recovery[1].segment === 'double')) penalty -= 2.5;
                } else penalty += 2;
                if (dart.points <= 20) penalty += 4;
            }
            if (dart.segment === 'single') {
                const afterTriple = remaining - dart.number * 3;
                if (afterTriple < 0 || afterTriple === 1 || afterTriple === 0) penalty += 2;
            }
            remaining -= dart.points;
        }
        if (finish.segment === 'doubleBull') penalty += 10;
        else {
            let number = finish.number;
            let halves = 0;
            while (number % 2 === 0) { number /= 2; halves++; }
            penalty -= halves * 0.6;
            if (finish.number === 20) penalty -= 1;
        }
        const preferredIndex = prefs.preferred.indexOf(finish);
        if (preferredIndex !== -1) penalty -= Math.max(2, 6 - preferredIndex);
        return penalty;
    }

    function rank(score, dartsRemaining, preferences) {
        checkArguments(score, dartsRemaining);
        const prefs = preferencesFor(preferences);
        const ranked = routesFor(score, dartsRemaining).map(route => ({
            route,
            penalty: routePenalty(score, dartsRemaining, route, prefs)
        }));
        ranked.sort((a, b) => a.penalty - b.penalty || a.route.length - b.route.length ||
            b.route[0].points - a.route[0].points || key(a.route).localeCompare(key(b.route)));
        const override = prefs.overrides[`${score}/${dartsRemaining}`] || prefs.overrides[score];
        if (override) {
            const validation = validateCheckout(score, dartsRemaining, override);
            if (!validation.valid) throw new RangeError(`Invalid checkout override: ${validation.reason}`);
            const overrideKey = key(override.map(getDart));
            const index = ranked.findIndex(item => key(item.route) === overrideKey);
            ranked.unshift(ranked.splice(index, 1)[0]);
        }
        return ranked;
    }

    function getRecommendedCheckout(score, dartsRemaining, preferences) {
        const ranked = rank(score, dartsRemaining, preferences);
        return ranked.length ? ranked[0].route.slice() : null;
    }

    function classify(item, best, minimumPenalty) {
        if (key(item.route) === key(best.route)) return 'PREFERRED';
        const finish = item.route[item.route.length - 1];
        const bestFinish = best.route[best.route.length - 1];
        if (finish.segment === 'doubleBull' && bestFinish.segment !== 'doubleBull') return 'RISKY';
        return item.penalty <= minimumPenalty + 5 ? 'ALTERNATIVE' : 'RISKY';
    }

    function getAlternativeCheckouts(score, dartsRemaining, preferences) {
        const ranked = rank(score, dartsRemaining, preferences);
        if (!ranked.length) return [];
        const minimum = Math.min(...ranked.map(item => item.penalty));
        return ranked.slice(1).filter(item => classify(item, ranked[0], minimum) === 'ALTERNATIVE').map(item => item.route.slice());
    }

    function evaluateCheckout(score, dartsRemaining, route, preferences) {
        const validation = validateCheckout(score, dartsRemaining, route);
        if (!validation.valid) return { classification: 'INVALID', reason: validation.reason };
        const ranked = rank(score, dartsRemaining, preferences);
        const item = ranked.find(candidate => key(candidate.route) === key(route.map(getDart)));
        const classification = classify(item, ranked[0], Math.min(...ranked.map(candidate => candidate.penalty)));
        let reason;
        if (classification === 'PREFERRED') reason = 'Dit is de aanbevolen route.';
        else if (classification === 'ALTERNATIVE') reason = 'Dit is een goed speelbaar alternatief.';
        else if (item.route[item.route.length - 1].segment === 'doubleBull' &&
            ranked[0].route[ranked[0].route.length - 1].segment !== 'doubleBull') {
            reason = 'De bullseye is geldig, maar een gewone dubbel is hier een groter doel.';
        } else if (item.route.some(dart => dart.segment === 'miss')) {
            reason = 'Een opzettelijke misser verspilt een pijl die je voor de finish kunt gebruiken.';
        } else if (item.route.slice(0, -1).some(dart => dart.segment === 'bull' || dart.segment === 'doubleBull')) {
            reason = 'Deze route gebruikt de kleine bull als voorbereiding; een groter doel is hier praktischer.';
        } else {
            reason = 'Deze route is geldig, maar vraagt meer lastige of riskante doelen dan de aanbevolen route.';
        }
        return { classification, reason };
    }

    function getRecoveryOptions(score, remainingDarts, actualHit, preferences) {
        checkArguments(score, remainingDarts);
        const hit = getDart(actualHit);
        if (!hit) throw new TypeError('Unknown dart hit.');
        const remaining = score - hit.points;
        if (remaining < 0 || remaining === 1 || (remaining === 0 && !hit.isDouble)) {
            return { outcome: 'BUST', remaining: score, route: null };
        }
        if (remaining === 0) return { outcome: 'CHECKOUT', remaining: 0, route: [] };
        return {
            outcome: 'CONTINUE',
            remaining,
            route: remainingDarts > 1 ? getRecommendedCheckout(remaining, remainingDarts - 1, preferences) : null
        };
    }

    function formatRoute(route) {
        return route.map(dart => dart.label === 'DBull' ? 'Bullseye' : dart.label === 'D20' ? 'D20 (Tops)' : dart.label).join(' → ');
    }

    const engine = { getDart, getAllValidCheckouts, getRecommendedCheckout, getAlternativeCheckouts,
        validateCheckout, evaluateCheckout, getRecoveryOptions, isCheckable, isBogey, formatRoute };
    if (typeof module !== 'undefined' && module.exports) module.exports = engine;
    if (root) root.CheckoutEngine = engine;
})(typeof window !== 'undefined' ? window : null);
