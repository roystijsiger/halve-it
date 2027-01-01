(function (root) {
    'use strict';

    const bots = typeof module !== 'undefined' && module.exports
        ? require('./x01-bot') : root.X01Bot;
    const TIERS = Object.freeze([
        { id: 'pub', name: 'Pub League', average: 33, score: 301, promotion: 100 },
        { id: 'local', name: 'Local Tour', average: 45, score: 501, promotion: 220 },
        { id: 'regional', name: 'Regional Tour', average: 55, score: 501, promotion: 360 },
        { id: 'national', name: 'National Tour', average: 67, score: 501, promotion: 520 },
        { id: 'elite', name: 'Elite Tour', average: 82, score: 501, promotion: 700 },
        { id: 'world', name: 'World Tour', average: 94, score: 501, promotion: null }
    ].map(Object.freeze));
    const SEASONS = Object.freeze({
        short: Object.freeze({ label: 'Kort', leagueRounds: 3, tournamentPlayers: 8 }),
        standard: Object.freeze({ label: 'Standaard', leagueRounds: 6, tournamentPlayers: 8 }),
        long: Object.freeze({ label: 'Lang', leagueRounds: 10, tournamentPlayers: 16 })
    });
    const NAMES = [
        'Michael van Gerwin', 'Luke de Kleine', 'Peter Snack', 'Gerwyn Prijskaartje',
        'Barney van Kroegenveld', 'Gary Andersom', 'Rob Crossaint', 'Dimitri van den Snak',
        'Nathan All-you-can-eat', 'Dirk van Duivenbrood', 'Dave Chipsnall',
        'Stephen Buntingbal', 'Danny Noppertje', 'James Wafel', 'Gezellige Gurney'
    ];
    const STYLES = [
        { name: 'Tops-specialist', double: 'D20', strategy: 'standard', variance: 0.05 },
        { name: 'Rustige finisher', double: 'D16', strategy: 'standard', variance: 0.04 },
        { name: 'Aanvallende scorer', double: 'D18', strategy: 'scoring', variance: 0.10 }
    ];
    const HUMAN = 'player';
    const FIRST_TO = 2;

    function randomFor(seed) {
        let value = seed >>> 0;
        return () => {
            value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
            return value / 4294967296;
        };
    }

    function seedFor(seed, text) {
        let result = seed >>> 0;
        for (const char of text) result = (Math.imul(result ^ char.charCodeAt(0), 16777619)) >>> 0;
        return result;
    }

    function opponentConfig(tierIndex, opponentIndex) {
        const tier = TIERS[tierIndex];
        if (!tier || !Number.isInteger(opponentIndex) || opponentIndex < 0 || opponentIndex >= NAMES.length) {
            throw new RangeError('Onbekende carrièretegenstander.');
        }
        const target = tier.average + ((opponentIndex * 7) % 15 - 7) * 0.5;
        const skillTarget = target + [5, 3, 4, 4, 4, 14][tierIndex];
        const presets = ['beginner', 'amateur', 'intermediate', 'advanced', 'professional']
            .map(id => bots.configuration(id));
        let lower = presets[0];
        let upper = presets[presets.length - 1];
        for (let index = 1; index < presets.length; index++) {
            if (skillTarget <= presets[index].targetAverage) {
                lower = presets[index - 1];
                upper = presets[index];
                break;
            }
        }
        const factor = Math.min(1,
            (skillTarget - lower.targetAverage) / (upper.targetAverage - lower.targetAverage));
        const blend = key => lower[key] + (upper[key] - lower[key]) * factor;
        const style = STYLES[opponentIndex % STYLES.length];
        const extra = Math.max(0, skillTarget - upper.targetAverage) * 0.003;
        const singleAccuracy = Math.max(0, blend('singleAccuracy') - 0.02);
        // Attacking finish routes need more scoring power to reach the same match average.
        const scoringBoost = style.strategy === 'scoring' ? Math.max(0, target - 75) * 0.003 : 0;
        const config = {
            label: NAMES[opponentIndex], targetAverage: target,
            tripleAccuracy: Math.min(1 - singleAccuracy,
                Math.max(0, Math.min(0.48, blend('tripleAccuracy') + extra) - 0.06 + scoringBoost)),
            singleAccuracy,
            doubleAccuracy: Math.max(0.03, Math.min(0.65,
                blend('doubleAccuracy') + ((opponentIndex * 11) % 15 - 7) * 0.003)),
            consistency: blend('consistency'),
            variance: style.variance,
            throwModel: 'adjacent-triples-v1',
            preferredDoubles: [style.double],
            checkoutStrategy: style.strategy
        };
        bots.validate(config);
        return config;
    }

    function opponent(id) {
        const index = Number(String(id).replace(/^bot-/, ''));
        if (!/^bot-\d+$/.test(id) || !Number.isInteger(index) || index < 0 || index >= NAMES.length) {
            throw new RangeError('Onbekende carrièretegenstander.');
        }
        return { id, name: NAMES[index], style: STYLES[index % STYLES.length].name, index };
    }

    function participants(season) {
        const shift = (season - 1) % NAMES.length;
        return Array.from({ length: NAMES.length }, (_, index) => `bot-${(index + shift) % NAMES.length}`);
    }

    function leagueSchedule(season, count) {
        const rotating = [HUMAN, ...participants(season).slice(0, 7)];
        const rounds = [];
        for (let round = 0; round < count; round++) {
            rounds.push(Array.from({ length: 4 }, (_, index) => ({
                id: `s${season}-league-${round + 1}-${index + 1}`,
                home: rotating[index], away: rotating[7 - index], homeLegs: null, awayLegs: null
            })));
            rotating.splice(1, 0, rotating.pop());
        }
        return rounds;
    }

    function newSeason(state) {
        const setup = SEASONS[state.seasonLength];
        state.phase = 'league';
        state.round = 0;
        state.league = leagueSchedule(state.season, setup.leagueRounds);
        state.tournament = null;
        state.pendingSessionId = null;
        state.nextMatchId = currentMatch(state).id;
    }

    function create(playerId, seasonLength, seed) {
        if (typeof playerId !== 'string' || !playerId || !SEASONS[seasonLength] ||
            !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
            throw new RangeError('Ongeldige carrière-instellingen.');
        }
        const state = {
            version: 1, playerId, seasonLength, seed, revision: 0, season: 1, tier: 0,
            rankingPoints: 0, prizeMoney: 0, trophies: [], history: [],
            phase: null, round: 0, league: [], tournament: null,
            pendingSessionId: null, nextMatchId: null
        };
        newSeason(state);
        return state;
    }

    function currentMatch(state) {
        const round = state.phase === 'league'
            ? state.league[state.round]
            : state.phase === 'tournament' && state.tournament
                ? state.tournament.rounds[state.tournament.rounds.length - 1] : null;
        return round ? round.find(match =>
            (match.home === HUMAN || match.away === HUMAN) && match.homeLegs === null) || null : null;
    }

    function simulateMatch(state, match) {
        const random = randomFor(seedFor(state.seed, match.id));
        const players = [opponent(match.home), opponent(match.away)];
        const configs = players.map(player => opponentConfig(state.tier, player.index));
        const scores = [0, 0];
        const stats = players.map(() => ({ points: 0, darts: 0, complete: true }));
        for (let leg = 0; scores[0] < FIRST_TO && scores[1] < FIRST_TO; leg++) {
            const remaining = [TIERS[state.tier].score, TIERS[state.tier].score];
            let turn = leg % 2;
            let completed = false;
            for (let visit = 0; visit < 2000; visit++) {
                const result = bots.visit(remaining[turn], configs[turn], random);
                stats[turn].darts += result.darts.length;
                if (result.outcome !== 'bust') stats[turn].points += result.points;
                remaining[turn] = result.remaining;
                if (result.outcome === 'checkout') {
                    scores[turn]++;
                    completed = true;
                    break;
                }
                turn = 1 - turn;
            }
            if (!completed) throw new Error('Een gesimuleerde wedstrijd kon niet worden afgerond.');
        }
        match.homeLegs = scores[0];
        match.awayLegs = scores[1];
        match.homeStats = stats[0];
        match.awayStats = stats[1];
    }

    function standings(state) {
        const players = [HUMAN, ...participants(state.season).slice(0, 7)];
        const rows = new Map(players.map(id => [id, {
            id, played: 0, won: 0, lost: 0, legsFor: 0, legsAgainst: 0, points: 0,
            scoredPoints: 0, darts: 0, averageComplete: true
        }]));
        state.league.flat().forEach(match => {
            if (match.homeLegs === null) return;
            const home = rows.get(match.home);
            const away = rows.get(match.away);
            [[home, match.homeStats], [away, match.awayStats]].forEach(([row, stats]) => {
                if (!validStats(stats)) {
                    row.averageComplete = false;
                } else {
                    row.scoredPoints += stats.points;
                    row.darts += stats.darts;
                    if (!stats.complete) row.averageComplete = false;
                }
            });
            home.played++; away.played++;
            home.legsFor += match.homeLegs; home.legsAgainst += match.awayLegs;
            away.legsFor += match.awayLegs; away.legsAgainst += match.homeLegs;
            const winner = match.homeLegs > match.awayLegs ? home : away;
            const loser = winner === home ? away : home;
            winner.won++; winner.points += 3; loser.lost++;
        });
        return [...rows.values()].sort((a, b) => b.points - a.points ||
            (b.legsFor - b.legsAgainst) - (a.legsFor - a.legsAgainst) ||
            b.legsFor - a.legsFor || a.id.localeCompare(b.id));
    }

    function validStats(stats) {
        return stats && Number.isSafeInteger(stats.points) && stats.points >= 0 &&
            Number.isSafeInteger(stats.darts) && stats.darts >= 0 &&
            (stats.darts > 0 || stats.points === 0) && typeof stats.complete === 'boolean';
    }

    function addTournamentRound(state, entries) {
        const number = state.tournament.rounds.length + 1;
        const round = Array.from({ length: entries.length / 2 }, (_, index) => ({
            id: `s${state.season}-cup-${number}-${index + 1}`,
            home: entries[index], away: entries[entries.length - 1 - index],
            homeLegs: null, awayLegs: null
        }));
        round.filter(match => match.home !== HUMAN && match.away !== HUMAN)
            .forEach(match => simulateMatch(state, match));
        state.tournament.rounds.push(round);
    }

    function finishTournamentRounds(state) {
        while (state.phase === 'tournament') {
            const round = state.tournament.rounds[state.tournament.rounds.length - 1];
            if (round.some(match => match.homeLegs === null)) return;
            const winners = round.map(match => match.homeLegs > match.awayLegs ? match.home : match.away);
            if (winners.length === 1) {
                state.tournament.winner = winners[0];
                if (winners[0] === HUMAN) {
                    state.rankingPoints += 50;
                    state.prizeMoney += 1000 * (state.tier + 1);
                    state.trophies.push({ season: state.season, tier: TIERS[state.tier].id, type: 'tournament' });
                }
                state.history.push({ type: 'season', season: state.season, tier: TIERS[state.tier].id,
                    leaguePosition: standings(state).findIndex(row => row.id === HUMAN) + 1,
                    tournamentWinner: winners[0] });
                state.phase = 'season-complete';
                state.nextMatchId = null;
                return;
            }
            addTournamentRound(state, winners);
        }
    }

    function validate(state) {
        if (!state || state.version !== 1 || typeof state.playerId !== 'string' || !state.playerId ||
            !SEASONS[state.seasonLength] || !Number.isInteger(state.seed) || !TIERS[state.tier] ||
            !Number.isInteger(state.season) || state.season < 1 ||
            !Number.isSafeInteger(state.revision) || state.revision < 0 ||
            !Number.isSafeInteger(state.rankingPoints) || state.rankingPoints < 0 ||
            !Number.isSafeInteger(state.prizeMoney) || state.prizeMoney < 0 ||
            !Array.isArray(state.history) || !Array.isArray(state.trophies) ||
            !['league', 'tournament', 'season-complete'].includes(state.phase) ||
            !Array.isArray(state.league) || (state.pendingSessionId !== null && typeof state.pendingSessionId !== 'string')) {
            throw new Error('De opgeslagen carrière is ongeldig.');
        }
        const match = currentMatch(state);
        if ((match ? match.id : null) !== state.nextMatchId ||
            (state.phase !== 'season-complete' && !match)) {
            throw new Error('De opgeslagen carrièrewedstrijd is ongeldig.');
        }
        return state;
    }

    function applyResult(original, sessionId, humanLegs, opponentLegs, humanStats = null, opponentStats = null) {
        validate(original);
        if (original.pendingSessionId !== sessionId || !Number.isInteger(humanLegs) ||
            !Number.isInteger(opponentLegs) ||
            !((humanLegs === FIRST_TO && opponentLegs >= 0 && opponentLegs < FIRST_TO) ||
                (opponentLegs === FIRST_TO && humanLegs >= 0 && humanLegs < FIRST_TO))) {
            throw new Error('De carrièrewedstrijd heeft geen geldige uitslag.');
        }
        if ((humanStats !== null && !validStats(humanStats)) ||
            (opponentStats !== null && !validStats(opponentStats))) {
            throw new Error('De carrièregemiddelden zijn ongeldig.');
        }
        const state = JSON.parse(JSON.stringify(original));
        const match = currentMatch(state);
        const humanHome = match.home === HUMAN;
        match.homeLegs = humanHome ? humanLegs : opponentLegs;
        match.awayLegs = humanHome ? opponentLegs : humanLegs;
        match.homeStats = humanHome ? humanStats : opponentStats;
        match.awayStats = humanHome ? opponentStats : humanStats;
        const won = humanLegs > opponentLegs;
        const opponentId = humanHome ? match.away : match.home;
        const ranking = state.phase === 'league' ? (won ? 10 : 2) : (won ? 20 : 5);
        const money = (won ? 100 : 25) * (state.tier + 1);
        state.rankingPoints += ranking;
        state.prizeMoney += money;
        state.history.push({ type: 'match', season: state.season, tier: TIERS[state.tier].id,
            stage: state.phase, opponentId, humanLegs, opponentLegs, won, ranking, money, sessionId });
        state.pendingSessionId = null;
        if (state.phase === 'league') {
            state.league[state.round].filter(item => item.homeLegs === null).forEach(item => simulateMatch(state, item));
            state.round++;
            if (state.round === state.league.length) {
                if (standings(state)[0].id === HUMAN) {
                    state.rankingPoints += 30;
                    state.prizeMoney += 300 * (state.tier + 1);
                    state.trophies.push({ season: state.season, tier: TIERS[state.tier].id, type: 'league' });
                }
                state.phase = 'tournament';
                state.tournament = { rounds: [], winner: null };
                const count = SEASONS[state.seasonLength].tournamentPlayers;
                addTournamentRound(state, [HUMAN, ...participants(state.season).slice(0, count - 1)]);
            }
        } else {
            finishTournamentRounds(state);
        }
        state.nextMatchId = currentMatch(state) ? currentMatch(state).id : null;
        state.revision++;
        return validate(state);
    }

    function nextSeason(original, seasonLength = original.seasonLength) {
        validate(original);
        if (original.phase !== 'season-complete' || !SEASONS[seasonLength]) {
            throw new Error('Het huidige seizoen is nog niet afgerond of de seizoenkeuze is ongeldig.');
        }
        const state = JSON.parse(JSON.stringify(original));
        const tier = TIERS[state.tier];
        if (tier.promotion !== null && state.rankingPoints >= tier.promotion) state.tier++;
        state.season++;
        state.seasonLength = seasonLength;
        state.revision++;
        newSeason(state);
        return validate(state);
    }

    const api = Object.freeze({ TIERS, SEASONS, FIRST_TO, HUMAN, create, validate, currentMatch,
        standings, opponent, opponentConfig, applyResult, nextSeason });
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (root) root.DartLabCareer = api;
})(typeof window !== 'undefined' ? window : null);
