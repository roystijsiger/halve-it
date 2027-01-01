(function (root) {
    'use strict';

    const checkout = typeof module !== 'undefined' && module.exports
        ? require('./checkout-engine') : root.CheckoutEngine;
    const presets = Object.freeze({
        beginner: Object.freeze({ label: 'Beginner', targetAverage: 33, tripleAccuracy: 0.10, singleAccuracy: 0.36, doubleAccuracy: 0.10, consistency: 0.45, variance: 0.08, preferredDoubles: ['D20', 'D16'] }),
        amateur: Object.freeze({ label: 'Amateur', targetAverage: 48, tripleAccuracy: 0.18, singleAccuracy: 0.42, doubleAccuracy: 0.16, consistency: 0.50, variance: 0.08, preferredDoubles: ['D20', 'D16'] }),
        intermediate: Object.freeze({ label: 'Intermediate', targetAverage: 62, tripleAccuracy: 0.25, singleAccuracy: 0.47, doubleAccuracy: 0.23, consistency: 0.56, variance: 0.07, preferredDoubles: ['D20', 'D16'] }),
        advanced: Object.freeze({ label: 'Advanced', targetAverage: 77, tripleAccuracy: 0.34, singleAccuracy: 0.50, doubleAccuracy: 0.31, consistency: 0.62, variance: 0.06, preferredDoubles: ['D20', 'D16'] }),
        professional: Object.freeze({ label: 'Professional', targetAverage: 92, tripleAccuracy: 0.43, singleAccuracy: 0.51, doubleAccuracy: 0.40, consistency: 0.70, variance: 0.05, preferredDoubles: ['D20', 'D16'] })
    });
    const board = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
    const routeCache = new Map();

    function validate(config) {
        if (!config || !Number.isFinite(config.targetAverage) || config.targetAverage < 0 ||
            config.targetAverage > 180 ||
            !['tripleAccuracy', 'singleAccuracy', 'doubleAccuracy', 'consistency', 'variance']
                .every(key => Number.isFinite(config[key]) && config[key] >= 0 && config[key] <= 1) ||
            config.tripleAccuracy + config.singleAccuracy > 1 ||
            (config.throwModel !== undefined && config.throwModel !== 'adjacent-triples-v1') ||
            !Array.isArray(config.preferredDoubles) || config.preferredDoubles.some(label => {
                const dart = checkout.getDart(label);
                return !dart || !dart.isDouble;
            }) || !['standard', 'scoring'].includes(config.checkoutStrategy)) {
            throw new RangeError('Ongeldige instellingen voor de X01-tegenstander.');
        }
    }

    function configuration(difficulty) {
        const preset = presets[difficulty];
        if (!preset) throw new RangeError('Onbekend botniveau.');
        return { ...preset, preferredDoubles: [...preset.preferredDoubles], checkoutStrategy: 'standard' };
    }

    function customConfiguration(options) {
        const { targetAverage, tripleAccuracy, doubleAccuracy, consistency, variance,
            checkoutStrategy, preferredDouble } = options;
        const singleAccuracy = (targetAverage / 3 - 60 * tripleAccuracy) / 20;
        if (!Number.isFinite(targetAverage) || targetAverage < 15 || targetAverage > 120 ||
            !Number.isFinite(tripleAccuracy) || tripleAccuracy < 0 || tripleAccuracy > 0.6 ||
            !Number.isFinite(variance) || variance < 0 || variance > 0.2 ||
            !Number.isFinite(singleAccuracy) || singleAccuracy < 0 ||
            singleAccuracy + tripleAccuracy > 1) {
            throw new RangeError('Dit richtgemiddelde past niet bij de gekozen triple-nauwkeurigheid.');
        }
        const config = {
            label: 'Aangepast', targetAverage, tripleAccuracy, singleAccuracy,
            doubleAccuracy, consistency, variance, checkoutStrategy, preferredDoubles: [preferredDouble]
        };
        validate(config);
        return config;
    }

    function route(score, dartsLeft, config) {
        if (score > 170) return null;
        const key = `${score}:${dartsLeft}:${config.preferredDoubles.join(',')}`;
        if (!routeCache.has(key)) {
            routeCache.set(key, checkout.getRecommendedCheckout(score, dartsLeft, {
                preferredDoubles: config.preferredDoubles
            }));
        }
        return routeCache.get(key);
    }

    function aim(score, dartsLeft, config) {
        if (config.checkoutStrategy === 'standard' || score <= 50) {
            const finish = route(score, dartsLeft, config);
            if (finish) return finish[0];
        }
        if (score <= 60) {
            const setup = score > 40 ? score - 40 : score % 2 ? 1 : Math.max(1, score - 2);
            return checkout.getDart(`S${Math.min(20, setup)}`);
        }
        return checkout.getDart('T20');
    }

    function throwAt(target, config, random, form) {
        const roll = random();
        const accuracy = Math.max(0, Math.min(1, (target.isDouble
            ? config.doubleAccuracy : target.segment === 'triple'
                ? config.tripleAccuracy : config.consistency) + form));
        if (roll < accuracy) return target;
        if (target.segment === 'triple' && roll < Math.min(1, accuracy + config.singleAccuracy)) {
            return checkout.getDart(`S${target.number}`);
        }
        if (target.segment === 'triple' && config.throwModel === 'adjacent-triples-v1') {
            const remainder = (roll - accuracy - config.singleAccuracy) /
                (1 - accuracy - config.singleAccuracy);
            if (remainder >= 0.96) return checkout.getDart('Miss');
            const index = board.indexOf(target.number);
            const neighbor = board[(index + (random() < 0.5 ? 1 : 19)) % 20];
            return checkout.getDart(`${remainder < 0.12 ? 'T' : 'S'}${neighbor}`);
        }
        if (target.segment === 'doubleBull' || target.segment === 'bull') {
            return roll < accuracy + (1 - accuracy) * 0.5 ? checkout.getDart('Bull') : checkout.getDart('Miss');
        }
        if (target.number >= 1 && target.number <= 20) {
            const remainder = (roll - accuracy) / (1 - accuracy);
            if (target.isDouble && remainder < 0.4) {
                return checkout.getDart(`S${target.number}`);
            }
            if (remainder < 0.75) {
                const index = board.indexOf(target.number);
                return checkout.getDart(`S${board[(index + (random() < 0.5 ? 1 : 19)) % 20]}`);
            }
        }
        return checkout.getDart('Miss');
    }

    function visit(startingScore, config, random = Math.random) {
        validate(config);
        if (!Number.isInteger(startingScore) || startingScore < 2 ||
            typeof random !== 'function') throw new RangeError('Ongeldige X01-beurt.');
        let remaining = startingScore;
        let points = 0;
        const darts = [];
        const form = (random() * 2 - 1) * config.variance;
        for (let index = 0; index < 3; index++) {
            const dart = throwAt(aim(remaining, 3 - index, config), config, random, form);
            darts.push(dart);
            points += dart.points;
            remaining -= dart.points;
            if (remaining < 0 || remaining === 1 || (remaining === 0 && !dart.isDouble)) {
                return { darts, points, remaining: startingScore, outcome: 'bust' };
            }
            if (remaining === 0) return { darts, points, remaining: 0, outcome: 'checkout' };
        }
        return { darts, points, remaining, outcome: 'scored' };
    }

    const api = Object.freeze({ presets, configuration, customConfiguration, validate, visit });
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (root) root.X01Bot = api;
})(typeof window !== 'undefined' ? window : null);
