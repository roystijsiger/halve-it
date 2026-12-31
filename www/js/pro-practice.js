/* The presets share a small set of dart-by-dart practice engines. */
const ProPracticeEngine = (() => {
    const sources = {
        bunting: 'https://decentdarts.com/stephen-bunting-gives-his-ultimate-tips-to-get-better-at-darts/',
        vincent: 'https://pdcdarts180.wordpress.com/darts-help/pro-players-practice-routines/vincent-van-der-voort-practice-routine/',
        nicholson: 'https://www.sportinglife.com/darts/news/darts-tips-paul-nicholsons-five-practice-games-to-play-online-or-at-home/179678',
        bob: 'https://dartsworld.com/2020/06/game-of-the-day-bobs-27/',
        whitlock: 'https://winmau.com/blogs/news/double-doubles-a-darts-training-game-for-champions',
        wright: 'https://www.reddragondarts.com/blogs/news/practice-helps-make-peter-perfect',
        hamilton: 'https://pdcdarts180.wordpress.com/darts-help/pro-players-practice-routines/andy-hamilton-practice-routine/',
        dobey: 'https://decentdarts.com/chris-dobey-reveals-his-crazy-long-warm-up-routine-for-darts-practice/',
        caven: 'https://darts501.com/dr-darts-newsletter-archive/dr-darts-newsletter-archive-issue-49.pdf#page=4'
    };
    const bankerDescription = 'Begin op 121 en finish binnen de gekozen dartlimiet. Na een finish stijgt het doel met één; een finish binnen drie pijlen wordt de nieuwe banker. Bij falen keer je terug naar de banker of 121. Speel alleen of samen.';
    const aroundClock = {
        name: 'DartLab', mode: 'around-clock', title: 'Around the Clock', source: null,
        description: 'Raak de nummers 1 tot en met 20 in volgorde. Kies het soort vak en hoeveel treffers nodig zijn; optioneel sluit je af met bullseye. De ingestelde limieten zijn oefenvarianten.'
    };
    const catch40 = {
        name: 'DartLab', mode: 'catch-40', title: 'Catch 40', source: null,
        description: 'Probeer elke checkout van 61 tot en met 100 met maximaal zes pijlen. Double-out en bustregels gelden. Een finish in twee, drie of vier tot zes pijlen levert 3, 2 of 1 punt op; 99 in drie pijlen levert 3 punten op.'
    };
    const challenge121 = {
        name: 'DartLab', mode: 'challenge-121', title: '121 Challenge', source: null,
        description: 'Begin op 121 en probeer iedere checkout binnen negen pijlen. Een finish verhoogt het doel; binnen drie gegooide pijlen wordt het doel de nieuwe ondergrens. Bij falen keer je daarnaar terug. Een andere instelling is een oefenvariant.'
    };
    const jdcChallenge = {
        name: 'DartLab', mode: 'jdc-challenge', title: 'JDC Challenge', source: null,
        description: 'Speel Shanghai op 10–15, één pijl op D1–D20 en bullseye, en daarna Shanghai op 16–20. Bij Shanghai tellen alleen treffers op het doel; single, dubbel en triple in één beurt leveren 100 bonuspunten op. Dubbels zijn 50 punten en bullseye is 100 punten waard.'
    };
    const scoringChallenge = {
        name: 'DartLab', mode: 'scoring-challenge', title: 'Scoring Challenge', source: null,
        description: 'Scoor zoveel mogelijk punten in 30, 60 of 100 pijlen. Kies alle vakken, alleen 20, alleen 19 of een willekeurig doel per beurt.'
    };
    const survival = {
        name: 'DartLab', mode: 'survival', title: 'Survival', source: null,
        description: 'Voltooi elke opdracht binnen de beschikbare pijlen. Een gemiste opdracht kost een leven; na verloop van tijd worden opdrachten moeilijker. Het spel eindigt als alle levens op zijn.'
    };
    const bossBattle = {
        name: 'DartLab', mode: 'boss-battle', title: 'Boss Battle', source: null,
        description: 'Raak het kwetsbare doel om schade te doen. Na een beurt met missers valt de baas aan; verlies je gezondheid niet.'
    };
    const towerClimb = {
        name: 'DartLab', mode: 'tower-climb', title: 'Tower Climb', source: null,
        description: 'Voltooi elke verdieping met maximaal drie pijlen. Een mislukte opdracht kost een leven; probeer de verdieping opnieuw.'
    };
    const comboRush = {
        name: 'DartLab', mode: 'combo-rush', title: 'Combo Rush', source: null,
        description: 'Voltooi opdrachten om je combo en punten te verhogen. Een gemiste opdracht zet de combo terug op 1x.'
    };
    const sniper = {
        name: 'DartLab', mode: 'sniper', title: 'Sniper', source: null,
        description: 'Raak elk aangegeven doel binnen het aantal pijlen. Voer iedere pijl apart in; alleen een passende treffer levert punten op.'
    };
    const captureBoard = {
        name: 'DartLab', mode: 'capture-board', title: 'Capture the Board', source: null,
        description: 'Verover en verdedig nummers tegen een andere speler. Iedere speler gooit drie pijlen per beurt.'
    };
    const treasureHunt = {
        name: 'DartLab', mode: 'treasure-hunt', title: 'Treasure Hunt', source: null,
        description: 'Zoek verborgen schatten met de aanwijzingen. Vind ze voordat je pijlen op zijn; schatten geven virtuele bonussen.'
    };
    const timeAttack = {
        name: 'DartLab', mode: 'time-attack', title: 'Time Attack', source: null,
        description: 'Raak zoveel mogelijk doelen binnen de gekozen tijd. Pauzeer wanneer je scores invoert en gooi altijd veilig.'
    };
    const presets = [
        { name: 'Stephen Bunting', mode: 'bunting', title: '501 tegen de limiet', source: sources.bunting, description: 'Speel 501 double-out tegen een dartlimiet. Een finish op of vóór de limiet wint de leg.' },
        { name: 'Michael van Gerwen', mode: 'banker', title: '121 Banker', source: sources.nicholson, description: bankerDescription },
        { name: 'Vincent van der Voort', mode: 'scoring', title: 'Scoren in 30 pijlen', source: sources.vincent, description: 'Gooi tien beurten en probeer de gekozen totaalscore te halen. Het originele doel is 1100.' },
        { name: 'Luke Littler', mode: 'bot', title: '501 tegen de bot', source: 'https://dartsnews.com/pdc/actually-caught-my-dad-going-to-the-chippy-instead-of-me-going-bowling-luke-littler-recalls-paparazzi-blunder-in-sealing-saudi-title-on-eve-of-19th-birthday', description: 'Speel 501 double-out tegen een gesimuleerde bot, met een wedstrijdvorm naar keuze.' },
        { name: 'Bob Anderson', mode: 'bob', title: "Bob's 27", source: sources.bob, description: 'Gooi drie pijlen op elke dubbel van D1 tot D20 en daarna DBull. Elke treffer levert de waarde van de dubbel op; bij drie missers gaat die waarde er eenmaal af. Bij nul of lager stopt het spel. Het origineel met 27 startpunten is uitdagend.' },
        { name: 'Simon Whitlock', mode: 'doubles', title: 'Double Doubles', source: sources.whitlock, description: 'Raak elke dubbel van D1 tot D20 het ingestelde aantal keren binnen het aantal pijlen. Anders probeer je dezelfde dubbel opnieuw.' },
        { name: 'Peter Wright', mode: 'streak', title: 'Twee beurten op rij', source: sources.wright, description: 'Gooi twee opeenvolgende beurten die minimaal de gekozen score halen. Een lagere beurt verbreekt de reeks. Het origineel is twee keer 180.' },
        { name: 'Andy Hamilton', mode: 'timed180', title: 'Scores tegen de klok', source: sources.hamilton, description: 'Gooi zoveel mogelijk beurten die de gekozen score halen binnen de ingestelde tijd. Het origineel is 180 in 15 minuten.' },
        { name: 'Chris Dobey', mode: 'timedBull', title: 'Bull warming-up', source: sources.dobey, description: 'Oefen op bull. De teller toont apart hoeveel buitenbulls en bullseyes je raakt; er is geen puntendoel.' },
        { name: 'Jamie Caven', mode: 'twenties', title: 'Scoren op 20', source: sources.caven, description: 'Bereik de gekozen totaalscore. Alleen S20, D20 en T20 tellen mee; het originele doel is 1000.' },
        { name: 'Paul Nicholson', mode: 'golf', title: 'Golf', source: sources.nicholson, description: 'Speel holes 1–18 met drie pijlen per hole. Je beste treffer telt: triple −1, dubbel 0, single +1, geen treffer +2. Zo laag mogelijk is beter.' },
        { name: 'Wes Newton', mode: 'race', title: 'One Dart Double Race', source: sources.nicholson, description: 'Speel met twee spelers. Kies voor elke pijl een andere open dubbel. Raak je die, dan streep je hem af. Drie treffers in een beurt leveren een extra beurt op. Wie als eerste D1–D20 en DBull raakt, wint.' }
    ];

    // Indicative English Wikipedia page views, October–December 2026.
    const popularity = ['Luke Littler', 'Michael van Gerwen', 'Stephen Bunting', 'Peter Wright',
        'Chris Dobey', 'Simon Whitlock', 'Bob Anderson', 'Andy Hamilton', 'Vincent van der Voort',
        'Paul Nicholson', 'Wes Newton', 'Jamie Caven'];
    presets.sort((a, b) => popularity.indexOf(a.name) - popularity.indexOf(b.name));

    const levels = {
        banker: { original: [9, '9 pijlen'], easy: [18, '18 pijlen'], advanced: [15, '15 pijlen'], hard: [12, '12 pijlen'] },
        scoring: { original: [1100, '1100 punten in 30 pijlen'], easy: [400, '400 punten in 30 pijlen'], advanced: [700, '700 punten in 30 pijlen'], hard: [900, '900 punten in 30 pijlen'] },
        bob: { original: [27, '27 startpunten'], easy: [100, '100 startpunten'], advanced: [60, '60 startpunten'], hard: [40, '40 startpunten'] },
        doubles: { original: [[2, 3], '2 treffers in 3 pijlen'], easy: [[1, 3], '1 treffer in 3 pijlen'], advanced: [[2, 6], '2 treffers in 6 pijlen'], hard: [[3, 3], '3 treffers in 3 pijlen'] },
        streak: { original: [180, '2 beurten van minstens 180'], easy: [40, '2 beurten van minstens 40'], advanced: [60, '2 beurten van minstens 60'], hard: [100, '2 beurten van minstens 100'] },
        timed180: { original: [180, 'Beurten van minstens 180'], easy: [40, 'Beurten van minstens 40'], advanced: [60, 'Beurten van minstens 60'], hard: [100, 'Beurten van minstens 100'] },
        twenties: { original: [1000, '1000 punten op 20'], easy: [250, '250 punten op 20'], advanced: [500, '500 punten op 20'], hard: [750, '750 punten op 20'] }
    };

    function integerOption(value, fallback, min, max, label) {
        const result = value === undefined ? fallback : value;
        if (!Number.isInteger(result) || result < min || result > max) throw new RangeError(`Ongeldige ${label}.`);
        return result;
    }

    function turnsForAverage(average) {
        if (!Number.isFinite(average) || average < 1 || average > 180) {
            throw new RangeError('Vul een gemiddelde tussen 1 en 180 in.');
        }
        return Math.max(3, Math.round(501 / average));
    }

    function create(mode, options = {}, now = Date.now()) {
        const state = {
            mode, done: false, message: '', darts: 0, visit: [], visitTotal: 0, score: 0,
            target: 1, hits: 0, remaining: 0, history: []
        };
        if (mode === 'bunting' || mode === 'bot') {
            if (mode === 'bunting') state.limit = turnsForAverage(options.average) * 3;
            if (![3, 5, 7, 11].includes(options.format)) throw new RangeError('Ongeldige wedstrijdvorm.');
            if (![1, 3, 5, 7].includes(options.sets)) throw new RangeError('Ongeldig aantal sets.');
            state.winsNeeded = Math.floor(options.format / 2) + 1;
            state.wins = 0;
            state.losses = 0;
            state.setsNeeded = Math.floor(options.sets / 2) + 1;
            state.sets = [0, 0];
            state.remaining = 501;
            state.visitStart = 501;
            state.slots = 0;
            state.legDarts = 0;
            if (mode === 'bot') {
                if (![0.25, 0.45, 0.65].includes(options.botLevel)) throw new RangeError('Ongeldig botniveau.');
                state.botLevel = options.botLevel;
                state.botRemaining = 501;
                state.leg = 1;
            }
        } else if (mode === 'banker') {
            if (![1, 2, 3].includes(options.players)) throw new RangeError('Kies één, twee of drie spelers.');
            state.players = options.players;
            state.limit = integerOption(options.dartLimit, 9, 3, 99, 'dartlimiet');
            state.starter = 0;
            state.player = 0;
            state.target = 121;
            state.banker = 121;
            state.remaining = 121;
            state.visitStart = 121;
            state.slots = 0;
        } else if (mode === 'bob') {
            state.score = integerOption(options.startScore, 27, 1, 1000, 'startscore');
            state.startingScore = state.score;
            state.continueBelowZero = options.continueBelowZero === true;
            state.totalHits = 0;
            state.targetsAttempted = 0;
        } else if (mode === 'around-clock') {
            if (!['single', 'double', 'triple', 'any'].includes(options.targetType)) {
                throw new RangeError('Ongeldig doeltype.');
            }
            state.targetType = options.targetType;
            state.requiredHits = integerOption(options.requiredHits, 1, 1, 10, 'aantal treffers');
            state.dartLimit = integerOption(options.dartLimit, 0, 0, 10000, 'dartlimiet');
            state.minutes = integerOption(options.minutes, 0, 0, 180, 'tijdsduur');
            state.bullFinish = options.bullFinish === true;
            state.startedAt = now;
            state.endedAt = null;
            state.completedAllTargets = false;
            state.totalHits = 0;
            state.targetStats = Array.from({ length: state.bullFinish ? 21 : 20 }, (_, index) =>
                ({ target: index + 1, darts: 0, hits: 0 }));
            if (state.minutes) state.deadline = now + state.minutes * 60000;
        } else if (mode === 'catch-40') {
            state.target = 61;
            state.remaining = 61;
            state.visitStart = 61;
            state.slots = 0;
            state.attemptDarts = 0;
            state.attempts = [];
        } else if (mode === 'challenge-121') {
            state.initialTarget = integerOption(options.initialTarget, 121, 2, 501, 'startcheckout');
            state.maximumTarget = integerOption(options.maximumTarget, 170, state.initialTarget, 501, 'doelcheckout');
            state.limit = integerOption(options.dartLimit, 9, 1, 99, 'dartlimiet');
            state.maximumAttempts = integerOption(options.maximumAttempts, 30, 1, 10000, 'aantal pogingen');
            state.target = state.initialTarget;
            state.banker = state.initialTarget;
            state.remaining = state.target;
            state.visitStart = state.target;
            state.slots = 0;
            state.attemptDarts = 0;
            state.attempts = [];
            state.goalReached = false;
        } else if (mode === 'jdc-challenge') {
            state.stage = 1;
            state.target = 10;
            state.stageScores = [0, 0, 0];
            state.segmentMask = 0;
            state.shanghaiBonuses = 0;
        } else if (mode === 'scoring-challenge') {
            if (![30, 60, 100].includes(options.dartLimit)) throw new RangeError('Ongeldige dartlimiet.');
            if (!['any', '20', '19', 'random'].includes(options.scoringTarget)) {
                throw new RangeError('Ongeldig scoredoel.');
            }
            state.dartLimit = options.dartLimit;
            state.scoringTarget = options.scoringTarget;
            state.scoringTargets = options.scoringTarget === 'random'
                ? Array.from({ length: Math.ceil(state.dartLimit / 3) }, () => Math.floor(Math.random() * 20) + 1)
                : [];
            state.targetHits = 0;
            state.scoringVisits = [];
        } else if (mode === 'doubles') {
            state.requiredHits = integerOption(options.requiredHits, 2, 1, 3, 'aantal treffers');
            state.targetLimit = integerOption(options.targetLimit, 3, 3, 6, 'dartlimiet');
            state.targetDarts = 0;
        } else if (mode === 'scoring' || mode === 'twenties') {
            state.goal = integerOption(options.goal, mode === 'scoring' ? 1100 : 1000, 1, 1800, 'doelscore');
        } else if (mode === 'streak') {
            state.threshold = integerOption(options.threshold, 180, 1, 180, 'minimumscore');
        } else if (mode === 'race') {
            state.player = 0;
            state.open = [Array.from({ length: 20 }, (_, i) => `D${i + 1}`).concat('DBull'),
                Array.from({ length: 20 }, (_, i) => `D${i + 1}`).concat('DBull')];
            state.aimed = [];
        } else if (mode === 'timed180' || mode === 'timedBull') {
            state.minutes = integerOption(options.minutes, mode === 'timed180' ? 15 : 20, 1, 180, 'tijdsduur');
            state.deadline = now + state.minutes * 60000;
            if (mode === 'timed180') state.threshold = integerOption(options.threshold, 180, 1, 180, 'minimumscore');
            state.outerBull = 0;
            state.innerBull = 0;
        } else if (mode !== 'golf') {
            throw new RangeError('Onbekende oefening.');
        }
        return state;
    }

    function finishLeg(state, won) {
        if (won) state.wins++;
        else state.losses++;
        state.message = won
            ? `Leg gewonnen in ${state.legDarts} pijlen.`
            : `Leg verloren. Je restscore is ${state.remaining}.`;
        if (state.wins === state.winsNeeded || state.losses === state.winsNeeded) {
            state.sets[won ? 0 : 1]++;
            state.done = state.sets[won ? 0 : 1] === state.setsNeeded;
            if (!state.done) {
                state.message += ` Set ${state.sets[0]}–${state.sets[1]}.`;
                state.wins = 0;
                state.losses = 0;
            }
        }
        if (state.done) {
            state.message += won ? ' Wedstrijd gewonnen!' : ' Wedstrijd verloren.';
        } else {
            state.remaining = 501;
            state.visitStart = 501;
            state.visit = [];
            state.slots = 0;
            state.legDarts = 0;
            if (state.mode === 'bot') {
                state.botRemaining = 501;
                state.leg++;
                if (state.leg % 2 === 0) botVisit(state);
            }
        }
    }

    function botVisit(state) {
        const engine = typeof module !== 'undefined' && module.exports
            ? require('./checkout-engine') : CheckoutEngine;
        const before = state.botRemaining;
        for (let left = 3; left > 0; left--) {
            const route = state.botRemaining <= 170
                ? engine.getRecommendedCheckout(state.botRemaining, left) : null;
            const aim = route ? route[0] : engine.getDart('T20');
            let dart = aim;
            if (Math.random() >= state.botLevel) {
                const fallback = aim.segment === 'doubleBull' ? 'Bull'
                    : aim.segment === 'double' || aim.segment === 'triple' ? `S${aim.number}` : 'Miss';
                dart = engine.getDart(fallback);
            }
            const remaining = state.botRemaining - dart.points;
            if (remaining < 0 || remaining === 1 || (remaining === 0 && !dart.isDouble)) {
                state.botRemaining = before;
                return;
            }
            state.botRemaining = remaining;
            if (remaining === 0) {
                finishLeg(state, false);
                return;
            }
        }
    }

    function nextBankerAttempt(state, success) {
        if (success) {
            if (state.slots <= 3) state.banker = state.target;
            state.message = `Checkout ${state.target}! Banker: ${state.banker}.`;
            state.target++;
        } else {
            state.target = state.banker;
            state.message = `Niet uitgegooid. Terug naar ${state.target}.`;
        }
        state.starter = (state.starter + 1) % state.players;
        state.player = state.starter;
        state.remaining = state.target;
        state.visitStart = state.target;
        state.slots = 0;
        state.visit = [];
    }

    function nextCatch40Attempt(state, success) {
        const points = success
            ? state.attemptDarts <= 2 || (state.target === 99 && state.attemptDarts === 3) ? 3
                : state.attemptDarts === 3 ? 2 : 1
            : 0;
        state.score += points;
        state.attempts.push({ target: state.target, darts: state.attemptDarts, success, points });
        state.message = success
            ? `Checkout ${state.target} in ${state.attemptDarts} pijlen: ${points} ${points === 1 ? 'punt' : 'punten'}.`
            : `Checkout ${state.target} niet gehaald.`;
        state.target++;
        if (state.target === 101) {
            state.done = true;
            state.message += ' Alle 40 checkouts gespeeld.';
            return;
        }
        state.remaining = state.target;
        state.visitStart = state.target;
        state.slots = 0;
        state.attemptDarts = 0;
        state.visit = [];
    }

    function next121Attempt(state, success) {
        const attemptedTarget = state.target;
        if (success) {
            if (state.attemptDarts <= 3) state.banker = state.target;
            state.score = Math.max(state.score, state.target);
            state.goalReached = state.target === state.maximumTarget;
            if (!state.goalReached) state.target++;
        } else {
            state.target = state.banker;
        }
        state.attempts.push({
            target: attemptedTarget, darts: state.attemptDarts, success, lockedTarget: state.banker
        });
        state.done = state.goalReached || state.attempts.length >= state.maximumAttempts;
        state.message = success
            ? `Checkout ${attemptedTarget}! Ondergrens: ${state.banker}.`
            : `Niet uitgegooid. Terug naar ${state.target}.`;
        if (state.done) {
            state.message += state.goalReached ? ' Doel behaald!' : ' Pogingen zijn op.';
            return;
        }
        state.remaining = state.target;
        state.visitStart = state.target;
        state.slots = 0;
        state.attemptDarts = 0;
        state.visit = [];
    }

    function throwCheckout(state, dart) {
        state.slots++;
        if (state.mode === 'catch-40' || state.mode === 'challenge-121') state.attemptDarts++;
        if (state.mode === 'bunting' || state.mode === 'bot') state.legDarts++;
        const next = state.remaining - dart.points;
        const bust = next < 0 || next === 1 || (next === 0 && !dart.isDouble);
        if (bust) {
            state.remaining = state.visitStart;
            state.message = 'Bust: de score van deze beurt vervalt.';
        } else {
            state.remaining = next;
        }
        if (next === 0 && !bust) {
            if (state.mode === 'bunting' || state.mode === 'bot') finishLeg(state, true);
            else if (state.mode === 'catch-40') nextCatch40Attempt(state, true);
            else if (state.mode === 'challenge-121') next121Attempt(state, true);
            else nextBankerAttempt(state, true);
            return;
        }
        if (bust) state.slots += 3 - state.visit.length;
        const limit = state.mode === 'catch-40' ? 6
            : ['bunting', 'banker', 'challenge-121'].includes(state.mode) ? state.limit : Infinity;
        if (state.slots >= limit) {
            if (state.mode === 'bunting') finishLeg(state, false);
            else if (state.mode === 'catch-40') nextCatch40Attempt(state, false);
            else if (state.mode === 'challenge-121') next121Attempt(state, false);
            else nextBankerAttempt(state, false);
        } else if (bust || state.visit.length === 3) {
            state.visit = [];
            state.visitStart = state.remaining;
            if (state.mode === 'banker') state.player = (state.player + 1) % state.players;
            if (state.mode === 'bot') botVisit(state);
        }
    }

    function throwDart(state, dart, now = Date.now(), aim = null) {
        if (state.done) throw new Error('De oefening is afgelopen.');
        if (!dart || typeof dart.label !== 'string' || !Number.isFinite(dart.points)) throw new TypeError('Ongeldige pijl.');
        if (state.deadline && now >= state.deadline) {
            state.done = true;
            state.message = 'De tijd is om.';
            if (state.mode === 'around-clock') state.endedAt = state.deadline;
            return;
        }
        if (state.mode === 'race' && (!state.open[state.player].includes(aim) || state.aimed.includes(aim))) {
            throw new RangeError('Kies een open dubbel die je deze beurt nog niet hebt gekozen.');
        }
        state.history.push(JSON.stringify({ ...state, history: [] }));
        state.darts++;
        state.visit.push(dart.label);
        state.message = '';

        if (state.mode === 'around-clock') {
            const hit = state.target === 21
                ? dart.label === 'DBull'
                : dart.number === state.target &&
                    (state.targetType === 'any' || dart.segment === state.targetType);
            const targetStat = state.targetStats[state.target - 1];
            targetStat.darts++;
            if (hit) {
                targetStat.hits++;
                state.hits++;
                state.totalHits++;
                if (state.hits === state.requiredHits) {
                    state.target++;
                    state.hits = 0;
                    if (state.target > state.targetStats.length) {
                        state.done = true;
                        state.completedAllTargets = true;
                        state.message = 'Alle doelen voltooid!';
                    }
                }
            }
            if (!state.done && state.dartLimit && state.darts >= state.dartLimit) {
                state.done = true;
                state.message = 'De dartlimiet is bereikt.';
            }
            if (state.done) state.endedAt = now;
            if (state.visit.length === 3) state.visit = [];
            return;
        }
        if (state.mode === 'jdc-challenge') {
            const scoringStage = state.stage;
            let points = 0;
            if (state.stage === 2) {
                if (dart.label === (state.target === 21 ? 'DBull' : `D${state.target}`)) {
                    points = state.target === 21 ? 100 : 50;
                }
                state.target++;
                if (state.target === 22) {
                    state.stage = 3;
                    state.target = 16;
                }
                state.visit = [];
            } else {
                if (dart.number === state.target) {
                    points = dart.points;
                    state.segmentMask |= { single: 1, double: 2, triple: 4 }[dart.segment] || 0;
                }
                if (state.visit.length === 3) {
                    if (state.segmentMask === 7) {
                        points += 100;
                        state.shanghaiBonuses++;
                    }
                    state.segmentMask = 0;
                    state.target++;
                    state.visit = [];
                }
            }
            state.score += points;
            state.stageScores[scoringStage - 1] += points;
            if (state.stage === 1 && state.target === 16) {
                state.stage = 2;
                state.target = 1;
            } else if (state.stage === 3 && state.target === 21) {
                state.done = true;
                state.message = 'Alle drie de onderdelen voltooid!';
            }
            return;
        }
        if (state.mode === 'scoring-challenge') {
            const target = state.scoringTarget === 'random'
                ? state.scoringTargets[Math.floor((state.darts - 1) / 3)]
                : Number(state.scoringTarget);
            const hit = state.scoringTarget === 'any' || dart.number === target;
            if (hit) {
                state.score += dart.points;
                state.visitTotal += dart.points;
                if (state.scoringTarget !== 'any') state.targetHits++;
            }
            if (state.visit.length === 3 || state.darts === state.dartLimit) {
                state.scoringVisits.push({ score: state.visitTotal, darts: state.visit.length });
                state.visitTotal = 0;
                state.visit = [];
            }
            if (state.darts === state.dartLimit) {
                state.done = true;
                state.message = 'Alle pijlen gegooid!';
            }
            return;
        }
        if (['bunting', 'banker', 'bot', 'catch-40', 'challenge-121'].includes(state.mode)) {
            throwCheckout(state, dart);
            return;
        }
        if (state.mode === 'race') {
            state.aimed.push(aim);
            if (dart.label === aim) {
                state.open[state.player] = state.open[state.player].filter(label => label !== aim);
                state.hits++;
                if (!state.open[state.player].length) {
                    state.done = true;
                    state.message = `Speler ${state.player + 1} wint!`;
                    return;
                }
            }
            if (state.visit.length === 3 || state.aimed.length === state.open[state.player].length + state.hits) {
                const extraTurn = state.visit.length === 3 && state.hits === 3;
                state.message = extraTurn ? 'Drie raak: extra beurt!' : 'Volgende speler.';
                if (!extraTurn) state.player = (state.player + 1) % 2;
                state.visit = [];
                state.aimed = [];
                state.hits = 0;
            }
            return;
        }
        if (state.mode === 'scoring') state.score += dart.points;
        if (state.mode === 'streak' || state.mode === 'timed180') state.visitTotal += dart.points;
        if (state.mode === 'twenties' && dart.number === 20) state.score += dart.points;
        if (state.mode === 'timedBull') {
            if (dart.label === 'Bull') state.outerBull++;
            if (dart.label === 'DBull') state.innerBull++;
        }
        if (state.mode === 'bob' || state.mode === 'doubles') {
            const label = state.target === 21 ? 'DBull' : `D${state.target}`;
            if (dart.label === label) {
                state.hits++;
                if (state.mode === 'bob' && Number.isInteger(state.totalHits)) state.totalHits++;
            }
        }
        if (state.mode === 'twenties' && state.score >= state.goal) {
            state.done = true;
            state.message = `Doel bereikt in ${state.darts} pijlen!`;
        }
        if (state.mode === 'doubles') {
            state.targetDarts++;
            if (state.targetDarts === state.targetLimit) {
                if (state.hits >= state.requiredHits) {
                    state.target++;
                    state.message = 'Gelukt! Volgende dubbel.';
                } else {
                    state.message = 'Doel niet gehaald; probeer dezelfde dubbel opnieuw.';
                }
                state.hits = 0;
                state.targetDarts = 0;
                if (state.target === 21) {
                    state.done = true;
                    state.message = 'Alle dubbels voltooid!';
                }
            }
            if (state.visit.length === 3) state.visit = [];
            return;
        }
        if (state.visit.length !== 3 || state.done) return;

        if (state.mode === 'scoring' && state.darts === 30) {
            state.done = true;
            state.message = state.score >= state.goal ? 'Doel bereikt!' : 'Tien beurten voltooid.';
        } else if (state.mode === 'bob') {
            const value = state.target === 21 ? 50 : state.target * 2;
            state.score += state.hits ? state.hits * value : -value;
            state.message = `${state.hits} keer raak.`;
            state.targetsAttempted = state.target;
            state.target++;
            state.hits = 0;
            if ((state.score <= 0 && !state.continueBelowZero) || state.target === 22) {
                state.done = true;
                state.message += state.target === 22 ? ' Alle doelen voltooid!' : ' Je score is nul of lager.';
            }
        } else if (state.mode === 'streak' || state.mode === 'timed180') {
            const qualified = state.visitTotal >= state.threshold;
            if (state.mode === 'streak') {
                state.score = qualified ? state.score + 1 : 0;
                if (state.score === 2) {
                    state.done = true;
                    state.message = `Twee keer achter elkaar minstens ${state.threshold}!`;
                }
            } else if (qualified) state.score++;
            state.visitTotal = 0;
        } else if (state.mode === 'golf') {
            const values = state.visit.map(label => {
                if (label === `T${state.target}`) return -1;
                if (label === `D${state.target}`) return 0;
                if (label === `S${state.target}`) return 1;
                return 2;
            });
            const points = Math.min(...values);
            state.score += points;
            state.message = `Hole ${state.target}: ${points > 0 ? '+' : ''}${points}.`;
            state.target++;
            if (state.target === 19) {
                state.done = true;
                state.message += ' Ronde voltooid.';
            }
        }
        state.visit = [];
    }

    function undo(state) {
        const previous = state.history.pop();
        if (!previous) return false;
        const history = state.history;
        Object.assign(state, JSON.parse(previous), { history });
        return true;
    }

    return { presets, aroundClock, catch40, challenge121, jdcChallenge, scoringChallenge, survival, bossBattle, towerClimb, comboRush, sniper, captureBoard, treasureHunt, timeAttack, levels, turnsForAverage, create, throwDart, undo };
})();

const PRO_DIFFICULTY_MODES = Object.freeze(['survival', 'boss-battle', 'tower-climb', 'combo-rush', 'sniper', 'treasure-hunt', 'time-attack']);
const PRO_ARCADE_MODES = Object.freeze([...PRO_DIFFICULTY_MODES, 'capture-board']);

class ProPractice {
    constructor() {
        this.state = null;
        this.timer = null;
        this.selectedPreset = null;
        this.sessionId = null;
        this.participants = [];
        this.actionEventIds = [];
        this.pendingEventWrites = Promise.resolve();
        this.checkpointWrite = Promise.resolve();
        this.difficultyRequest = 0;
        this.survivalInputMode = 'single';
        this.fullInput = false;
    }

    init() {
        this.renderCards();
        DartKeyboard.build({ singles: 'proSingles', doubles: 'proDoubles', triples: 'proTriples' }, 'data-pro-dart');
        document.querySelectorAll('[data-pro-dart]').forEach(button => {
            button.addEventListener('click', () => this.throwDart(button.dataset.label));
        });
        document.getElementById('proInputDetails').addEventListener('click', () => {
            this.fullInput = !this.fullInput;
            this.renderGame();
        });
        document.getElementById('proRaceTarget').addEventListener('change', () => this.renderGame());
        document.getElementById('proPracticeBtn').addEventListener('click', () => this.open());
        [
            ['bob27Btn', ProPracticeEngine.presets.find(preset => preset.mode === 'bob')],
            ['aroundClockBtn', ProPracticeEngine.aroundClock],
            ['catch40Btn', ProPracticeEngine.catch40],
            ['challenge121Btn', ProPracticeEngine.challenge121],
            ['jdcChallengeBtn', ProPracticeEngine.jdcChallenge],
            ['scoringChallengeBtn', ProPracticeEngine.scoringChallenge],
            ['survivalBtn', ProPracticeEngine.survival],
            ['bossBattleBtn', ProPracticeEngine.bossBattle],
            ['towerClimbBtn', ProPracticeEngine.towerClimb],
            ['comboRushBtn', ProPracticeEngine.comboRush],
            ['sniperBtn', ProPracticeEngine.sniper],
            ['captureBoardBtn', ProPracticeEngine.captureBoard],
            ['treasureHuntBtn', ProPracticeEngine.treasureHunt],
            ['timeAttackBtn', ProPracticeEngine.timeAttack]
        ].forEach(([buttonId, preset]) => {
            document.getElementById(buttonId).addEventListener('click', () => {
                this.open();
                this.selectedPreset = preset;
                document.getElementById('proSelection').hidden = true;
                document.getElementById('proSetup').hidden = false;
                this.renderSetup();
            });
        });
        document.getElementById('proBackBtn').addEventListener('click', async () => {
            this.clearTimer();
            document.getElementById('proPracticeScreen').classList.remove('survival-active');
            if (!document.getElementById('proGame').hidden) {
                if (this.state && !this.state.done) await this.finishSession('abandoned');
                document.getElementById('proGame').hidden = true;
                document.getElementById('proSetup').hidden = false;
            } else if (!document.getElementById('proSetup').hidden) {
                document.getElementById('proSetup').hidden = true;
                document.getElementById('proSelection').hidden = false;
            } else showScreen('gameSelectionScreen');
        });
        document.getElementById('proLevel').addEventListener('change', () => this.renderLevel());
        ['proDartLimit', 'proThreshold'].forEach(id => {
            document.getElementById(id).addEventListener('input', () => {
                document.getElementById('proLevel').value = 'custom';
                document.getElementById('proLevelDescription').textContent = 'Zelf ingestelde app-variant.';
            });
        });
        document.getElementById('proAverage').addEventListener('input', () => this.renderLimit());
        document.getElementById('proStart').addEventListener('click', () => this.start());
        document.getElementById('proBankerPlayers').addEventListener('change', () => this.renderParticipants());
        document.getElementById('proSurvivalDifficulty').addEventListener('change', () => this.updateSurvivalDifficulty());
        document.getElementById('proCaptureEnding').addEventListener('change', () => this.renderCaptureSettings());
        const bossSelect = document.getElementById('proBoss');
        DartLabBossBattle.bosses.forEach(boss => {
            const option = document.createElement('option');
            option.value = boss.id;
            option.textContent = boss.name;
            bossSelect.appendChild(option);
        });
        bossSelect.addEventListener('change', () => this.updateSurvivalDifficulty());
        document.querySelectorAll('[data-survival-input]').forEach(button => {
            button.addEventListener('click', () => {
                this.survivalInputMode = button.dataset.survivalInput;
                this.renderGame();
            });
        });
        ['input', 'change'].forEach(type => document.getElementById('proParticipantFields')
            .addEventListener(type, () => {
                if (this.preset && PRO_DIFFICULTY_MODES.includes(this.preset.mode) &&
                    document.getElementById('proSurvivalDifficulty').value === 'adaptive') {
                    this.updateSurvivalDifficulty();
                }
            }));
        document.getElementById('proUndo').addEventListener('click', async () => {
            if (this.state && this.state.mode === 'time-attack' && !this.state.paused &&
                DartLabTimeAttack.remaining(this.state) === 0) {
                await this.tick();
                return;
            }
            const clock = this.state && this.state.mode === 'time-attack'
                ? { paused: this.state.paused, remainingMs: this.state.remainingMs, deadline: this.state.deadline } : null;
            if (this.state && ProPracticeEngine.undo(this.state)) {
                if (clock) Object.assign(this.state, clock);
                const actionId = this.actionEventIds.pop();
                if (actionId) await this.queueDomainEvent('dart.corrected', { actionId, action: 'undo' });
                this.renderGame();
                await this.persistCheckpoint();
            }
        });
        document.getElementById('proTimeAttackPause').addEventListener('click', async () => {
            if (!this.state || this.state.mode !== 'time-attack' || this.state.done) return;
            if (this.state.paused) {
                DartLabTimeAttack.resume(this.state);
                if (this.timer === null) this.timer = setInterval(() => this.tick(), 1000);
            } else if (!DartLabTimeAttack.pause(this.state)) {
                await this.tick();
                return;
            }
            this.renderGame();
            await this.persistCheckpoint();
        });
        document.getElementById('proStop').addEventListener('click', async () => {
            this.clearTimer();
            this.state.done = true;
            if (['capture-board', 'time-attack'].includes(this.state.mode)) this.state.abandoned = true;
            this.state.message = 'Oefening beëindigd.';
            if (this.state.mode === 'around-clock') this.state.endedAt = Date.now();
            await this.finishSession('abandoned');
            this.renderGame();
        });
        document.getElementById('proAgain').addEventListener('click', () => this.open());
    }

    get preset() {
        return this.selectedPreset;
    }

    open() {
        this.clearTimer();
        this.fullInput = false;
        document.getElementById('proPracticeScreen').classList.remove('survival-active');
        document.getElementById('proSelection').hidden = false;
        document.getElementById('proSetup').hidden = true;
        document.getElementById('proGame').hidden = true;
        showScreen('proPracticeScreen');
    }

    renderCards() {
        const photos = {
            'Luke Littler': ['luke-littler.jpg', 'Sandro Halank', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:2026-03-26_Premier_League_Darts_%E2%80%93_Night_8_%E2%80%93_Berlin_2026_by_Sandro_Halank%E2%80%93168.jpg'],
            'Michael van Gerwen': ['michael-van-gerwen.jpg', 'Sandro Halank', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:2026-03-26_Premier_League_Darts_%E2%80%93_Night_8_%E2%80%93_Berlin_2026_by_Sandro_Halank%E2%80%93136.jpg'],
            'Stephen Bunting': ['stephen-bunting.jpg', 'Sandro Halank', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:2025-04-03_Premier_League_Darts_Berlin_2025_by_Sandro_Halank%E2%80%93056.jpg'],
            'Peter Wright': ['peter-wright.png', 'DARTS NOW', 'CC BY 3.0', 'https://commons.wikimedia.org/wiki/File:Peter_Wright_2025.png'],
            'Chris Dobey': ['chris-dobey.jpg', 'Sandro Halank', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:2025-04-03_Premier_League_Darts_Berlin_2025_by_Sandro_Halank%E2%80%93158.jpg'],
            'Simon Whitlock': ['simon-whitlock.jpg', 'Sven Mandel', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:Simon_Whitlock_-_2017253202341_2017-09-10_PDC_German_Darts_Grand_Prix_(GDGP)_-_Sven_-_1D_X_MK_II_-_0229_-_B70I6705.jpg'],
            'Bob Anderson': ['bob-anderson.jpg', 'Nicola', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:Bob_Anderson_at_the_1985_Winmau_World_Masters_Quarterfinal_(cropped-J1).jpg'],
            'Andy Hamilton': ['andy-hamilton.jpg', 'Joshsandhu', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:Andyhammer.jpg'],
            'Vincent van der Voort': ['vincent-van-der-voort.jpg', 'Sven Mandel', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:Vincent_van_der_Voort_-_2017253193145_2017-09-10_PDC_German_Darts_Grand_Prix_(GDGP)_-_Sven_-_1D_X_MK_II_-_0384_-_AK8I5038_(cropped).jpg'],
            'Paul Nicholson': ['paul-nicholson.png', 'Professional Darts Corporation', 'CC BY-SA 3.0', 'https://commons.wikimedia.org/wiki/File:Paul_Nicholson_in_2011.png']
        };
        const container = document.getElementById('proCards');
        ProPracticeEngine.presets.forEach(preset => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'pro-card';
            const photo = photos[preset.name];
            preset.photo = photo || null;
            if (photo) {
                const image = document.createElement('img');
                image.className = 'pro-card-photo';
                image.src = `img/pros/${photo[0]}`;
                image.alt = '';
                image.loading = 'lazy';
                button.appendChild(image);
                const credit = document.createElement('p');
                credit.append(`${preset.name}: `, this.photoCredit(photo));
                document.getElementById('proCredits').appendChild(credit);
            } else {
                const placeholder = document.createElement('span');
                placeholder.className = 'pro-card-photo pro-card-placeholder';
                placeholder.setAttribute('aria-hidden', 'true');
                placeholder.textContent = preset.name.split(' ').map(part => part[0]).join('');
                button.appendChild(placeholder);
            }
            const body = document.createElement('span');
            body.className = 'pro-card-body';
            const name = document.createElement('strong');
            name.textContent = preset.name;
            const title = document.createElement('small');
            title.textContent = preset.title;
            const players = document.createElement('small');
            players.textContent = this.playersLabel(preset.mode);
            body.append(name, title, players);
            button.appendChild(body);
            button.addEventListener('click', () => {
                this.selectedPreset = preset;
                document.getElementById('proSelection').hidden = true;
                document.getElementById('proSetup').hidden = false;
                this.renderSetup();
            });
            container.appendChild(button);
        });
    }

    playersLabel(mode) {
        if (mode === 'banker') return 'Solo of samen (1–3 spelers)';
        if (mode === 'race' || mode === 'capture-board') return 'Multiplayer (2 spelers)';
        if (mode === 'bot') return 'Singleplayer · tegen bot';
        return 'Singleplayer';
    }

    photoCredit(photo) {
        const content = document.createDocumentFragment();
        const source = document.createElement('a');
        source.href = photo[3];
        source.target = '_blank';
        source.rel = 'noopener noreferrer';
        source.textContent = `${photo[1]} / Wikimedia Commons`;
        const license = document.createElement('a');
        const slug = photo[2].toLowerCase().replace('cc ', '').replace(' ', '/');
        license.href = `https://creativecommons.org/licenses/${slug}/`;
        license.target = '_blank';
        license.rel = 'noopener noreferrer';
        license.textContent = photo[2];
        content.append(source, ' · ', license, ' · verkleind en bijgesneden weergegeven');
        return content;
    }

    renderSetup() {
        const preset = this.preset;
        if (!PRO_DIFFICULTY_MODES.includes(preset.mode)) {
            this.difficultyRequest++;
            document.getElementById('proStart').disabled = false;
        }
        document.getElementById('proTitle').textContent = `${preset.name} · ${preset.title}`;
        document.getElementById('proPlayersLabel').textContent = this.playersLabel(preset.mode);
        document.getElementById('proDescription').textContent = preset.description;
        const source = document.getElementById('proSource');
        source.parentElement.hidden = !preset.source;
        if (preset.source) source.href = preset.source;
        const credit = document.getElementById('proPhotoCredit');
        credit.replaceChildren();
        if (preset.photo) credit.append('Foto: ', this.photoCredit(preset.photo));
        document.getElementById('proAverageField').hidden = preset.mode !== 'bunting';
        document.getElementById('proBotField').hidden = preset.mode !== 'bot';
        document.getElementById('proFormatField').hidden = preset.mode !== 'bunting' && preset.mode !== 'bot';
        document.getElementById('proBankerField').hidden = preset.mode !== 'banker';
        document.getElementById('proThresholdField').hidden = !['streak', 'timed180'].includes(preset.mode);
        document.getElementById('proTimerField').hidden = !['timed180', 'timedBull'].includes(preset.mode);
        document.getElementById('proBobPracticeField').hidden = preset.mode !== 'bob';
        document.getElementById('proClockField').hidden = preset.mode !== 'around-clock';
        document.getElementById('pro121Field').hidden = preset.mode !== 'challenge-121';
        document.getElementById('proScoringChallengeField').hidden = preset.mode !== 'scoring-challenge';
        document.getElementById('proSurvivalField').hidden = !PRO_DIFFICULTY_MODES.includes(preset.mode);
        document.getElementById('proCaptureField').hidden = preset.mode !== 'capture-board';
        document.getElementById('proBossField').hidden = preset.mode !== 'boss-battle';
        document.getElementById('proTowerField').hidden = preset.mode !== 'tower-climb';
        document.getElementById('proComboField').hidden = preset.mode !== 'combo-rush';
        document.getElementById('proSniperField').hidden = preset.mode !== 'sniper';
        document.getElementById('proTimeAttackField').hidden = preset.mode !== 'time-attack';
        document.getElementById('proSurvivalLivesField').hidden = preset.mode !== 'survival';
        document.getElementById('proBobContinue').checked = false;
        document.getElementById('proMinutes').value = preset.mode === 'timedBull' ? '20' : '15';
        const levelField = document.getElementById('proLevelField');
        levelField.hidden = !ProPracticeEngine.levels[preset.mode];
        if (!levelField.hidden) {
            const select = document.getElementById('proLevel');
            select.replaceChildren();
            [['original', 'Origineel'], ['easy', 'Gemakkelijk'], ['advanced', 'Gevorderd'], ['hard', 'Moeilijk']]
                .forEach(([value, label]) => {
                    const option = document.createElement('option');
                    option.value = value;
                    option.textContent = label;
                    select.appendChild(option);
                });
            if (['banker', 'streak', 'timed180'].includes(preset.mode)) {
                const custom = document.createElement('option');
                custom.value = 'custom';
                custom.textContent = 'Aangepast';
                select.appendChild(custom);
            }
            this.renderLevel();
        }
        document.getElementById('proSetupNote').textContent = preset.mode === 'banker'
            ? 'Ook gespeeld met Robert Thornton en Steve West. Solo spelen is een app-variant; bij samen spelen wissel je na iedere beurt. De banker blijft een checkout binnen drie pijlen.'
            : preset.mode === 'race' ? 'Ook gespeeld door Barrie Bates. Speler 1 begint; kies vóór elke pijl de dubbel waarop je mikt.'
            : preset.mode === 'bunting'
                ? 'De limiet is een persoonlijke schatting, geen officiële Bunting-formule. Bust beëindigt de beurt.'
                : preset.mode === 'bot' ? 'Het botniveau en de simulatie zijn app-keuzes; Littlers eigen botniveau is niet bekend.'
                : preset.mode === 'timedBull' ? 'Het beschreven voorbeeld duurt 20–30 minuten; je kunt de tijd zelf aanpassen.' : '';
        this.renderParticipants();
        if (PRO_DIFFICULTY_MODES.includes(preset.mode)) this.updateSurvivalDifficulty();
        if (preset.mode === 'capture-board') this.renderCaptureSettings();
        this.renderLimit();
    }

    renderCaptureSettings() {
        const ending = document.getElementById('proCaptureEnding').value;
        document.getElementById('proCaptureRoundsField').hidden = ending !== 'rounds';
        document.getElementById('proCaptureTargetField').hidden = ending !== 'target';
    }

    async updateSurvivalDifficulty() {
        const request = ++this.difficultyRequest;
        const selection = document.getElementById('proSurvivalDifficulty').value;
        const startButton = document.getElementById('proStart');
        startButton.disabled = true;
        let difficulty = selection;
        let explanation = '';
        try {
            if (selection === 'adaptive') {
                const name = PlayerNames.readField('proPlayer', 1);
                const player = PlayerNames.profiles.find(profile =>
                    profile.displayName.toLocaleLowerCase() === name.toLocaleLowerCase());
                if (player) {
                    const advice = await DartLabDifficulty.forPlayer(dartLabStore, player.id);
                    difficulty = advice.difficulty;
                    explanation = advice.explanation;
                } else {
                    difficulty = 'beginner';
                    explanation = 'Nog geen gegevens voor deze speler; start met Beginner.';
                }
            }
            if (request !== this.difficultyRequest || !this.preset ||
                !PRO_DIFFICULTY_MODES.includes(this.preset.mode)) return;
            const bossMode = this.preset.mode === 'boss-battle';
            const towerMode = this.preset.mode === 'tower-climb';
            const comboMode = this.preset.mode === 'combo-rush';
            const sniperMode = this.preset.mode === 'sniper';
            const treasureMode = this.preset.mode === 'treasure-hunt';
            const timeAttackMode = this.preset.mode === 'time-attack';
            const config = bossMode ? DartLabBossBattle.presets[difficulty]
                : towerMode ? DartLabTowerClimb.presets[difficulty]
                    : comboMode ? DartLabComboRush.presets[difficulty]
                        : sniperMode ? DartLabSniper.presets[difficulty]
                            : treasureMode ? DartLabTreasureHunt.presets[difficulty]
                                : timeAttackMode ? DartLabTimeAttack.presets[difficulty] : DartLabSurvival.presets[difficulty];
            if (!config) throw new RangeError('Onbekend moeilijkheidsniveau.');
            const label = DartLabDifficulty.presets.find(item => item.id === difficulty).label;
            const boss = bossMode ? DartLabBossBattle.bosses.find(item =>
                item.id === document.getElementById('proBoss').value) : null;
            if (bossMode && !boss) throw new RangeError('Onbekende baas.');
            document.getElementById('proBossDescription').textContent = boss ? boss.description : '';
            document.getElementById('proSurvivalAdvice').textContent =
                `${selection === 'adaptive' ? `Advies: ${label}. ${explanation} ` : ''}`
                + (bossMode ? `${config.playerHealth} gezondheid; ${config.bossHealthPercent}% baasgezondheid.`
                    : towerMode ? `${config.lives} levens; drie pijlen per verdieping.`
                        : comboMode ? `${config.darts} pijlen per opdracht; na de eerste treffer stijgt de combo elke ${config.successesPerLevel} geslaagde opdracht(en).`
                            : sniperMode ? `${config.darts} pijl(en) per doel; alleen individuele worpen tellen.`
                                : treasureMode ? `${config.treasures} schatten en ${config.darts} startpijlen.`
                                    : timeAttackMode ? 'Raak zoveel mogelijk doelen; pauzeren kan tijdens het invoeren.'
                                : `${config.darts} pijlen per opdracht; niveau stijgt elke ${config.progression} rondes.`);
            if (this.preset.mode === 'survival') document.getElementById('proSurvivalLives').value = String(config.lives);
        } catch (error) {
            if (request !== this.difficultyRequest) return;
            console.error('Moeilijkheidsadvies kon niet worden geladen:', error);
            document.getElementById('proSurvivalAdvice').textContent = 'Moeilijkheidsadvies kon niet worden geladen.';
            showToast('Moeilijkheidsadvies kon niet worden geladen.', 'error');
        } finally {
            if (request === this.difficultyRequest) startButton.disabled = false;
        }
    }

    renderParticipants() {
        const container = document.getElementById('proParticipantFields');
        if (!container) return;
        container.replaceChildren();
        const mode = this.preset && this.preset.mode;
        if (!mode) return;
        const count = mode === 'banker' ? Number(document.getElementById('proBankerPlayers').value)
            : mode === 'race' || mode === 'capture-board' ? 2 : 1;
        for (let index = 1; index <= count; index++) {
            const field = document.createElement('div');
            const label = document.createElement('label');
            label.textContent = `Speler ${index}`;
            container.appendChild(label);
            PlayerNames.renderField(field, 'proPlayer', index);
            container.appendChild(field);
        }
        if (mode === 'bot') {
            const opponent = document.createElement('p');
            opponent.textContent = 'Tegenstander: DartLab-bot';
            container.appendChild(opponent);
        }
    }

    renderLevel() {
        const level = document.getElementById('proLevel').value;
        if (level === 'custom') return;
        const [value, description] = ProPracticeEngine.levels[this.preset.mode][level];
        document.getElementById('proLevelDescription').textContent = `${description}${level === 'original' ? ' · originele instelling' : ' · app-variant'}`;
        if (this.preset.mode === 'banker') document.getElementById('proDartLimit').value = String(value);
        if (['streak', 'timed180'].includes(this.preset.mode)) document.getElementById('proThreshold').value = String(value);
    }

    renderLimit() {
        const input = document.getElementById('proAverage');
        const preview = document.getElementById('proLimitPreview');
        const average = Number(input.value);
        if (!input.value || !Number.isFinite(average) || average < 1 || average > 180) {
            preview.textContent = 'Vul een gemiddelde tussen 1 en 180 in.';
            return;
        }
        const turns = ProPracticeEngine.turnsForAverage(average);
        preview.textContent = `Jouw limiet: ${turns} beurten (${turns * 3} pijlen). Afgerond op de dichtstbijzijnde beurt; minimaal 3 beurten.`;
    }

    async start() {
        const preset = this.preset;
        const averageInput = document.getElementById('proAverage');
        if (preset.mode === 'bunting' && (!averageInput.value || !averageInput.checkValidity())) {
            averageInput.reportValidity();
            return;
        }
        const fields = [];
        if (preset.mode === 'banker') fields.push('proDartLimit');
        if (['streak', 'timed180'].includes(preset.mode)) fields.push('proThreshold');
        if (['timed180', 'timedBull'].includes(preset.mode)) fields.push('proMinutes');
        if (preset.mode === 'around-clock') fields.push('proClockHits', 'proClockDarts', 'proClockMinutes');
        if (preset.mode === 'survival') fields.push('proSurvivalLives');
        if (preset.mode === 'challenge-121') {
            document.getElementById('pro121Maximum').setCustomValidity('');
            fields.push('pro121Initial', 'pro121Maximum', 'pro121Darts', 'pro121Attempts');
        }
        for (const id of fields) {
            const input = document.getElementById(id);
            if (!input.value || !input.checkValidity()) {
                input.reportValidity();
                return;
            }
            if (preset.mode === 'challenge-121') {
                const maximum = document.getElementById('pro121Maximum');
                maximum.setCustomValidity(Number(maximum.value) < Number(document.getElementById('pro121Initial').value)
                    ? 'De doelcheckout mag niet lager zijn dan de startcheckout.' : '');
                if (!maximum.checkValidity()) {
                    maximum.reportValidity();
                    return;
                }
            }
        }
        const level = document.getElementById('proLevel').value;
        const levelValues = ProPracticeEngine.levels[preset.mode];
        const value = levelValues && level !== 'custom' ? levelValues[level][0] : null;
        const clockOptions = preset.mode === 'around-clock' ? {
            targetType: document.getElementById('proClockTargetType').value,
            requiredHits: Number(document.getElementById('proClockHits').value),
            dartLimit: Number(document.getElementById('proClockDarts').value),
            minutes: Number(document.getElementById('proClockMinutes').value),
            bullFinish: document.getElementById('proClockBull').checked
        } : null;
        const challengeOptions = preset.mode === 'challenge-121' ? {
            initialTarget: Number(document.getElementById('pro121Initial').value),
            maximumTarget: Number(document.getElementById('pro121Maximum').value),
            dartLimit: Number(document.getElementById('pro121Darts').value),
            maximumAttempts: Number(document.getElementById('pro121Attempts').value)
        } : null;
        const scoringOptions = preset.mode === 'scoring-challenge' ? {
            dartLimit: Number(document.getElementById('proScoringDarts').value),
            scoringTarget: document.getElementById('proScoringTarget').value
        } : null;
        const playerCount = preset.mode === 'banker' ? Number(document.getElementById('proBankerPlayers').value)
            : preset.mode === 'race' || preset.mode === 'capture-board' ? 2 : 1;
        let profiles;
        let started;
        let arcadeOptions = null;
        let arcadeState = null;
        try {
            const names = Array.from({ length: playerCount }, (_, index) => PlayerNames.readField('proPlayer', index + 1));
            if (preset.mode === 'capture-board' && names[0].toLocaleLowerCase() === names[1].toLocaleLowerCase()) {
                showToast('Kies twee verschillende spelers.', 'error');
                return;
            }
            profiles = await PlayerNames.saveAll(names);
            this.participants = profiles.slice();
            if (PRO_DIFFICULTY_MODES.includes(preset.mode)) {
                const selected = document.getElementById('proSurvivalDifficulty').value;
                const advice = selected === 'adaptive'
                    ? await DartLabDifficulty.forPlayer(dartLabStore, profiles[0].id, { persist: true }) : null;
                arcadeOptions = {
                    selectedDifficulty: selected,
                    difficulty: advice ? advice.difficulty : selected,
                    ...(preset.mode === 'survival'
                        ? { startingLives: Number(document.getElementById('proSurvivalLives').value) }
                        : preset.mode === 'boss-battle'
                            ? { bossId: document.getElementById('proBoss').value }
                            : preset.mode === 'tower-climb'
                                ? { floorLimit: Number(document.getElementById('proTowerLength').value) }
                                : preset.mode === 'combo-rush'
                                    ? { roundLimit: Number(document.getElementById('proComboRounds').value) }
                                    : preset.mode === 'sniper'
                                        ? { targetLimit: Number(document.getElementById('proSniperTargets').value) }
                                        : preset.mode === 'time-attack'
                                            ? { minutes: Number(document.getElementById('proTimeAttackMinutes').value) }
                                        : {})
                };
                arcadeState = preset.mode === 'survival'
                    ? DartLabSurvival.create(arcadeOptions)
                    : preset.mode === 'boss-battle' ? DartLabBossBattle.create(arcadeOptions)
                        : preset.mode === 'tower-climb' ? DartLabTowerClimb.create(arcadeOptions)
                            : preset.mode === 'combo-rush' ? DartLabComboRush.create(arcadeOptions)
                                : preset.mode === 'sniper' ? DartLabSniper.create(arcadeOptions)
                                    : preset.mode === 'treasure-hunt' ? DartLabTreasureHunt.create(arcadeOptions)
                                        : DartLabTimeAttack.create(arcadeOptions);
            }
            if (preset.mode === 'capture-board') {
                arcadeOptions = {
                    threshold: Number(document.getElementById('proCaptureThreshold').value),
                    ending: document.getElementById('proCaptureEnding').value,
                    roundLimit: Number(document.getElementById('proCaptureRounds').value),
                    targetLimit: Number(document.getElementById('proCaptureTarget').value)
                };
                arcadeState = DartLabCaptureBoard.create(arcadeOptions);
                arcadeOptions.roundLimit = arcadeState.roundLimit;
                arcadeOptions.targetLimit = arcadeState.targetLimit;
            }
            if (preset.mode === 'bot') {
                this.participants.push({ id: null, displayName: 'DartLab-bot', kind: 'ai' });
            }
            started = await dartLabStore.startSession(PRO_ARCADE_MODES.includes(preset.mode) ? preset.mode : 'pro-practice', {
                preset: preset.name,
                exercise: preset.title,
                engineMode: preset.mode,
                settings: {
                    level,
                    startingScore: preset.mode === 'bunting' || preset.mode === 'bot' ? 501 : null,
                    dartLimit: preset.mode === 'banker' ? Number(document.getElementById('proDartLimit').value) : null,
                    startScore: preset.mode === 'bob' ? value : null,
                    continueBelowZero: preset.mode === 'bob' && document.getElementById('proBobContinue').checked,
                    ...(clockOptions || {}),
                    ...(challengeOptions || {}),
                    ...(scoringOptions || {}),
                    ...(arcadeOptions || {}),
                    threshold: preset.mode === 'capture-board' ? arcadeOptions.threshold
                        : ['streak', 'timed180'].includes(preset.mode)
                            ? Number(document.getElementById('proThreshold').value) : null
                }
            }, this.participants);
            this.sessionId = started.session.id;
            this.actionEventIds = [];
            this.pendingEventWrites = Promise.resolve();
            await dartLabEvents.dispatchPersisted(started.event);
        } catch (error) {
            console.error('Practice Like a Pro-sessie kon niet worden gestart:', error);
            showToast('De oefening kon niet worden opgeslagen en is niet gestart.', 'error');
            return;
        }
        this.state = arcadeState || ProPracticeEngine.create(preset.mode, {
            average: Number(averageInput.value),
            format: Number(document.getElementById('proFormat').value),
            sets: Number(document.getElementById('proSets').value),
            botLevel: Number(document.getElementById('proBotLevel').value),
            players: Number(document.getElementById('proBankerPlayers').value),
            dartLimit: clockOptions ? clockOptions.dartLimit : challengeOptions
                ? challengeOptions.dartLimit : Number(document.getElementById('proDartLimit').value),
            threshold: Number(document.getElementById('proThreshold').value),
            minutes: clockOptions ? clockOptions.minutes : Number(document.getElementById('proMinutes').value),
            goal: ['scoring', 'twenties'].includes(preset.mode) ? value : undefined,
            startScore: preset.mode === 'bob' ? value : undefined,
            continueBelowZero: preset.mode === 'bob' && document.getElementById('proBobContinue').checked,
            requiredHits: clockOptions ? clockOptions.requiredHits : preset.mode === 'doubles' ? value[0] : undefined,
            targetLimit: preset.mode === 'doubles' ? value[1] : undefined,
            targetType: clockOptions ? clockOptions.targetType : undefined,
            bullFinish: clockOptions ? clockOptions.bullFinish : false,
            ...(challengeOptions || {}),
            ...(scoringOptions || {})
        });
        document.getElementById('proSetup').hidden = true;
        document.getElementById('proGame').hidden = false;
        document.getElementById('proGameTitle').textContent = `${preset.name} · ${preset.title}`;
        if (this.state.deadline) this.timer = setInterval(() => this.tick(), 1000);
        this.renderGame();
        await this.persistCheckpoint();
        await refreshActiveSessions();
    }

    checkpointState() {
        return {
            presetName: this.preset.name,
            state: this.state,
            participants: this.participants,
            actionEventIds: this.actionEventIds
        };
    }

    persistCheckpoint() {
        if (!dartLabStore || !this.sessionId || !this.state || this.state.done) {
            return Promise.resolve(false);
        }
        const sessionId = this.sessionId;
        const state = this.checkpointState();
        const gameMode = PRO_ARCADE_MODES.includes(this.state.mode) ? this.state.mode : 'pro-practice';
        this.checkpointWrite = this.checkpointWrite.catch(() => false)
            .then(() => dartLabStore.saveCheckpoint(sessionId, gameMode, state))
            .catch(error => {
                console.error('Practice Like a Pro-spelstatus kon niet worden opgeslagen:', error);
                showToast('De trainingsstatus kon niet worden opgeslagen.', 'error');
                return false;
            });
        return this.checkpointWrite;
    }

    async resume(session, checkpoint) {
        const saved = checkpoint.state;
        const preset = saved && saved.state && [
            ...ProPracticeEngine.presets, ProPracticeEngine.aroundClock, ProPracticeEngine.catch40,
            ProPracticeEngine.challenge121, ProPracticeEngine.jdcChallenge, ProPracticeEngine.scoringChallenge,
            ProPracticeEngine.survival, ProPracticeEngine.bossBattle, ProPracticeEngine.towerClimb,
            ProPracticeEngine.comboRush, ProPracticeEngine.sniper, ProPracticeEngine.captureBoard,
            ProPracticeEngine.treasureHunt, ProPracticeEngine.timeAttack
        ]
            .find(item => item.name === saved.presetName && item.mode === saved.state.mode);
        if (!saved || !preset || !saved.state || !Array.isArray(saved.state.history) ||
            !Array.isArray(saved.participants) || !Array.isArray(saved.actionEventIds) ||
            saved.state.mode !== preset.mode || saved.state.done === true) {
            throw new Error('De opgeslagen Practice Like a Pro-status is ongeldig.');
        }
        this.selectedPreset = preset;
        this.fullInput = false;
        this.state = saved.state;
        this.participants = saved.participants;
        this.actionEventIds = saved.actionEventIds;
        this.sessionId = session.id;
        this.checkpointWrite = Promise.resolve();
        this.pendingEventWrites = Promise.resolve();
        document.getElementById('proSelection').hidden = true;
        document.getElementById('proSetup').hidden = true;
        document.getElementById('proGame').hidden = false;
        document.getElementById('proGameTitle').textContent = `${preset.name} · ${preset.title}`;
        showScreen('proPracticeScreen');
        if (this.state.deadline) {
            if (this.state.deadline <= Date.now()) {
                this.state.done = true;
                this.state.message = 'De tijd is om.';
                if (this.state.mode === 'around-clock') this.state.endedAt = this.state.deadline;
                await this.finishSession('completed');
            } else {
                this.timer = setInterval(() => this.tick(), 1000);
            }
        }
        this.renderGame();
        window.scrollTo(0, 0);
    }

    clearTimer() {
        if (this.timer !== null) clearInterval(this.timer);
        this.timer = null;
    }

    async tick() {
        if (this.state && !this.state.done && Number.isFinite(this.state.deadline) &&
            Date.now() >= this.state.deadline) {
            this.state.done = true;
            this.state.message = 'De tijd is om.';
            if (this.state.mode === 'around-clock') this.state.endedAt = this.state.deadline;
            this.clearTimer();
            await this.finishSession('completed');
        }
        this.renderGame();
    }

    async throwDart(label) {
        if (!this.state || this.state.done) return;
        const now = Date.now();
        if (this.state.deadline && now >= this.state.deadline) {
            await this.tick();
            return;
        }
        const missedTarget = label === 'target-miss';
        if (missedTarget && !ProPractice.compactTargets(this.state,
            document.getElementById('proRaceTarget').value)) {
            throw new Error('Een doelmisser is bij deze opdracht niet beschikbaar.');
        }
        const dart = missedTarget
            ? { label: 'Naast doel', points: 0, number: null, segment: 'unknown', isDouble: false }
            : CheckoutEngine.getDart(label);
        if (!dart) throw new Error(`Onbekende pijl: ${label}`);
        const aim = this.state.mode === 'race' ? document.getElementById('proRaceTarget').value : null;
        const playerIndex = ['race', 'banker', 'capture-board'].includes(this.state.mode)
            ? this.state.player : 0;
        const challenge = PRO_DIFFICULTY_MODES.includes(this.state.mode)
            ? { ...this.state.challenge, ...(this.state.mode === 'tower-climb'
                ? { floor: this.state.floor } : ['treasure-hunt', 'time-attack'].includes(this.state.mode)
                    ? {} : this.state.mode === 'sniper'
                    ? { targetIndex: this.state.target } : { round: this.state.round }) } : null;
        if (this.state.mode === 'survival') DartLabSurvival.throwDart(this.state, dart);
        else if (this.state.mode === 'boss-battle') DartLabBossBattle.throwDart(this.state, dart);
        else if (this.state.mode === 'tower-climb') DartLabTowerClimb.throwDart(this.state, dart);
        else if (this.state.mode === 'combo-rush') DartLabComboRush.throwDart(this.state, dart);
        else if (this.state.mode === 'sniper') DartLabSniper.throwDart(this.state, dart);
        else if (this.state.mode === 'treasure-hunt') DartLabTreasureHunt.throwDart(this.state, dart);
        else if (this.state.mode === 'time-attack') DartLabTimeAttack.throwDart(this.state, dart, now);
        else if (this.state.mode === 'capture-board') DartLabCaptureBoard.throwDart(this.state, dart);
        else ProPracticeEngine.throwDart(this.state, dart, now, aim);
        const actionId = DartLabDomain.newId();
        this.actionEventIds.push(actionId);
        await this.queueDomainEvent('dart.thrown', {
            actionId,
            playerId: this.participants[playerIndex] ? this.participants[playerIndex].id : null,
            label: missedTarget ? null : dart.label,
            points: missedTarget ? null : dart.points,
            ...(missedTarget ? { onTarget: false } : {}),
            order: this.state.darts,
            target: aim || null,
            ...(challenge ? { challenge } : {})
        });
        if (this.state.done) this.clearTimer();
        if (this.state.done) await this.finishSession('completed');
        this.renderGame();
        await this.persistCheckpoint();
    }

    queueDomainEvent(type, payload) {
        const sessionId = this.sessionId;
        this.pendingEventWrites = this.pendingEventWrites
            .then(() => dartLabEvents.publish(type, sessionId, payload))
            .catch(error => {
                console.error(`Kon ${type}-gebeurtenis niet opslaan:`, error);
                showToast('Een worpgebeurtenis kon niet worden opgeslagen.', 'error');
            });
        return this.pendingEventWrites;
    }

    async finishSession(status) {
        if (!this.sessionId) return;
        const sessionId = this.sessionId;
        const pendingEventWrites = this.pendingEventWrites;
        const state = this.state;
        const participants = this.participants.slice();
        const preset = this.preset;
        this.sessionId = null;
        try {
            await pendingEventWrites;
            const result = state ? participants.map((participant, index) => ({
                playerId: participant.id || null,
                name: participant.displayName,
                rank: state.mode === 'capture-board' && status === 'completed'
                    ? (state.winner === null || state.winner === index ? 1 : 2)
                    : state.mode === 'race' ? (index === state.player ? 1 : 2) : null,
                won: state.mode === 'capture-board' && status === 'completed'
                    ? (state.winner === null ? null : state.winner === index)
                    : state.mode === 'race' ? index === state.player : null,
                score: state.mode === 'capture-board' ? DartLabCaptureBoard.scores(state)[index]
                    : state.mode === 'race'
                    ? (index === state.player ? 1 : 0)
                    : Number.isFinite(state.score) ? state.score : null,
                exercise: preset ? preset.name : null,
                mode: state.mode,
                darts: state.mode === 'capture-board' ? state.dartsByPlayer[index] : state.darts,
                ...(state.mode === 'bob' ? {
                    startingScore: state.startingScore,
                    continueBelowZero: state.continueBelowZero === true,
                    doublesHit: Number.isInteger(state.totalHits) ? state.totalHits : null,
                    targetsAttempted: Number.isInteger(state.targetsAttempted) ? state.targetsAttempted : null,
                    completedAllTargets: state.target === 22
                } : {}),
                ...(state.mode === 'around-clock' ? {
                    targetType: state.targetType,
                    requiredHits: state.requiredHits,
                    dartLimit: state.dartLimit,
                    minutes: state.minutes,
                    bullFinish: state.bullFinish,
                    completedAllTargets: state.completedAllTargets,
                    hits: state.totalHits,
                    elapsedMilliseconds: Math.max(0, (state.endedAt || Date.now()) - state.startedAt),
                    targetStats: state.targetStats
                } : {}),
                ...(state.mode === 'catch-40' ? {
                    completedAllTargets: state.target === 101,
                    attempts: state.attempts
                } : {}),
                ...(state.mode === 'challenge-121' ? {
                    initialTarget: state.initialTarget,
                    maximumTarget: state.maximumTarget,
                    dartLimit: state.limit,
                    maximumAttempts: state.maximumAttempts,
                    goalReached: state.goalReached,
                    lockedTarget: state.banker,
                    attempts: state.attempts
                } : {}),
                ...(state.mode === 'jdc-challenge' ? {
                    completedAllStages: state.done && state.stage === 3 && state.target === 21,
                    ruleset: 'jdc-shanghai-10-15-doubles-16-20-v1',
                    stageScores: state.stageScores,
                    shanghaiBonuses: state.shanghaiBonuses
                } : {}),
                ...(state.mode === 'scoring-challenge' ? {
                    dartLimit: state.dartLimit,
                    scoringTarget: state.scoringTarget,
                    completedAllDarts: state.darts === state.dartLimit,
                    targetHits: state.scoringTarget === 'any' ? null : state.targetHits,
                    scoringVisits: state.scoringVisits,
                    scoringTargets: state.scoringTargets
                } : {}),
                ...(state.mode === 'survival' ? {
                    difficulty: state.difficulty,
                    startingLives: state.startingLives,
                    lives: state.lives,
                    roundsSurvived: state.roundsCompleted - (state.lives === 0 ? 1 : 0),
                    successfulChallenges: state.successes,
                    longestStreak: state.longestStreak,
                    highestTier: state.highestTier
                } : {}),
                ...(state.mode === 'boss-battle' ? {
                    bossId: state.bossId,
                    bossName: state.bossName,
                    difficulty: state.difficulty,
                    bossWon: state.won,
                    bossHealth: state.bossHealth,
                    playerHealth: state.playerHealth,
                    damageDealt: state.damageDealt,
                    targetHits: state.hits,
                    attacks: state.attacks
                } : {}),
                ...(state.mode === 'tower-climb' ? {
                    difficulty: state.difficulty,
                    floorLimit: state.floorLimit,
                    highestFloor: state.highestFloor,
                    completedFloors: state.completedFloors,
                    failedChallenges: state.failedChallenges,
                    towerCompleted: state.won,
                    lives: state.lives
                } : {}),
                ...(state.mode === 'combo-rush' ? {
                    difficulty: state.difficulty,
                    roundLimit: state.roundLimit,
                    dartLimit: state.dartLimit,
                    completedRounds: state.completedRounds,
                    successfulChallenges: state.successes,
                    longestStreak: state.longestStreak,
                    highestMultiplier: state.highestMultiplier
                } : {}),
                ...(state.mode === 'sniper' ? {
                    difficulty: state.difficulty,
                    targetLimit: state.targetLimit,
                    dartLimit: state.dartLimit,
                    completedTargets: state.completedTargets,
                    successfulTargets: state.successfulTargets,
                    targetAccuracy: state.darts ? state.successfulTargets * 100 / state.darts : null,
                    accuracySource: state.darts ? 'derived' : 'unknown',
                    targetResults: state.targetResults
                } : {}),
                ...(state.mode === 'capture-board' ? {
                    threshold: state.threshold,
                    ending: state.ending,
                    roundLimit: state.roundLimit,
                    targetLimit: state.targetLimit,
                    roundsPlayed: state.round,
                    captures: state.captures[index],
                    board: state.board
                } : {}),
                ...(state.mode === 'treasure-hunt' ? {
                    difficulty: state.difficulty,
                    treasureLimit: state.treasureLimit,
                    found: state.found,
                    dartLimit: state.dartLimit,
                    bonusDarts: state.bonusDarts,
                    discoveries: state.discoveries,
                    allFound: state.found === state.treasureLimit
                } : {}),
                ...(state.mode === 'time-attack' ? {
                    difficulty: state.difficulty,
                    minutes: state.minutes,
                    completedTargets: state.completedTargets,
                    targetAccuracy: state.darts ? state.completedTargets * 100 / state.darts : null,
                    accuracySource: state.darts ? 'derived' : 'unknown'
                } : {}),
                message: state.message
            })) : [];
            const event = await dartLabStore.finishSession(
                sessionId,
                status,
                result,
                status === 'completed'
                    ? PRO_ARCADE_MODES.includes(state.mode) ? 'game.completed' : 'training.completed'
                    : 'game.abandoned'
            );
            if (event) await dartLabEvents.dispatchPersisted(event);
            await refreshActiveSessions();
        } catch (error) {
            console.error('Practice Like a Pro-resultaat kon niet worden opgeslagen:', error);
            showToast('Het resultaat van de oefening kon niet worden opgeslagen.', 'error');
        }
    }

    static compactTargets(state, aim) {
        const forNumber = number => Number.isInteger(number) && number >= 1 && number <= 20
            ? [`S${number}`, `D${number}`, `T${number}`] : null;
        const exact = (type, number) => {
            if (type === 'bullseye') return ['Bull', 'DBull'];
            if (type === 'number' || type === 'any') return forNumber(number);
            const prefix = { single: 'S', double: 'D', triple: 'T' }[type];
            return prefix && Number.isInteger(number) && number >= 1 && number <= 20
                ? [`${prefix}${number}`] : null;
        };
        const allDoubles = () => Array.from({ length: 20 }, (_, index) => `D${index + 1}`).concat('DBull');
        const allTriples = () => Array.from({ length: 20 }, (_, index) => `T${index + 1}`);
        const challenge = state.challenge || {};
        switch (state.mode) {
            case 'timedBull': return ['Bull', 'DBull'];
            case 'bob':
            case 'doubles': return state.target === 21 ? ['Bull', 'DBull'] : exact('double', state.target);
            case 'around-clock': return state.target === 21 ? ['Bull', 'DBull'] : exact(state.targetType, state.target);
            case 'jdc-challenge':
                return state.stage === 2
                    ? (state.target === 21 ? ['Bull', 'DBull'] : exact('double', state.target))
                    : forNumber(state.target);
            case 'twenties': return forNumber(20);
            case 'golf': return forNumber(state.target);
            case 'scoring-challenge':
                if (state.scoringTarget === 'any') return null;
                return forNumber(state.scoringTarget === 'random'
                    ? state.scoringTargets[Math.floor(state.darts / 3)] : Number(state.scoringTarget));
            case 'race': return typeof aim === 'string' && state.open[state.player].includes(aim)
                ? (aim === 'DBull' ? ['Bull', 'DBull'] : [aim]) : null;
            case 'sniper':
            case 'time-attack': return exact(challenge.type, challenge.number);
            case 'survival':
                if (challenge.type === 'triple') return allTriples();
                return exact(challenge.type, challenge.number);
            case 'boss-battle': return exact(challenge.mechanic, challenge.number);
            case 'tower-climb':
                if (challenge.type === 'double') return allDoubles();
                if (challenge.type === 'pair') {
                    const first = forNumber(challenge.number);
                    const second = forNumber(challenge.otherNumber);
                    return first && second ? [...first, ...second] : null;
                }
                return exact(challenge.type, challenge.number);
            case 'combo-rush':
                if (challenge.type === 'double' && !challenge.specific) return allDoubles();
                if (challenge.type === 'triple' && !challenge.specific) return allTriples();
                return exact(challenge.type, challenge.number);
            default: return null;
        }
    }

    renderCompactInput(labels) {
        const container = document.getElementById('proCompactInput');
        const signature = labels.join('|');
        if (container.dataset.targets === signature) return;
        container.dataset.targets = signature;
        container.replaceChildren();
        [...labels, 'target-miss'].forEach(label => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'x01-key x01-special';
            button.textContent = label === 'target-miss' ? 'Naast doel' : label === 'DBull' ? 'DBULL' : label.toUpperCase();
            button.addEventListener('click', () => this.throwDart(label));
            container.appendChild(button);
        });
    }

    renderGame() {
        const s = this.state;
        let target = '';
        let progress = '';
        const visit = s.visit.length ? s.visit.join(' · ') : '—';
        if (s.mode === 'time-attack') {
            target = s.done ? (s.abandoned ? 'Spel beëindigd' : 'Time Attack voltooid!') : s.challenge.label;
            progress = `Score ${s.score} · Raak ${s.completedTargets}/${s.darts}`;
            if (s.done && s.darts) progress += ` · ${(s.completedTargets * 100 / s.darts).toFixed(1)}%`;
        } else if (s.mode === 'treasure-hunt') {
            target = s.done ? 'Treasure Hunt voltooid!' : `Aanwijzing: ${s.challenge.label}`;
            progress = `Schatten ${s.found}/${s.treasureLimit} · Score ${s.score} · `
                + `${s.done ? `${s.darts} pijlen` : `${s.dartLimit + s.bonusDarts - s.darts} pijlen over`}`;
            if (!s.done) progress += ` · ${visit}`;
        } else if (s.mode === 'capture-board') {
            const scores = DartLabCaptureBoard.scores(s);
            const names = this.participants.map(participant => participant.displayName);
            target = s.done ? (s.abandoned ? 'Spel beëindigd' : s.winner === null ? 'Gelijkspel!' : `${names[s.winner]} wint!`)
                : `${names[s.player]} aan de beurt`;
            progress = `Ronde ${s.round}${s.roundLimit ? `/${s.roundLimit}` : ''} · `
                + `¹ ${names[0]}: ${scores[0]} · ² ${names[1]}: ${scores[1]}`;
            if (!s.done) progress += ` · ${3 - s.visit.length} pijlen · ${visit}`;
        } else if (s.mode === 'sniper') {
            target = s.done ? 'Sniper voltooid!' : s.challenge.label;
            progress = `Doel ${s.target}/${s.targetLimit} · Score ${s.score} · Raak ${s.successfulTargets}`;
            if (!s.done) progress += ` · ${Math.max(0, s.dartLimit - s.visit.length)} pijlen · ${visit}`;
            if (s.done) progress += ` · ${s.darts} pijlen · Nauwkeurigheid ${s.darts ? (s.successfulTargets * 100 / s.darts).toFixed(1) : '0.0'}%`;
        } else if (s.mode === 'combo-rush') {
            target = s.done ? 'Combo Rush voltooid!' : s.challenge.label;
            progress = `Ronde ${s.round}/${s.roundLimit} · Score ${s.score} · ${s.multiplier}x`;
            if (!s.done) progress += ` · ${Math.max(0, s.dartLimit - s.visit.length)} pijlen · ${visit}`;
            if (!s.done && s.challenge.type === 'score') progress += ` · Beurtscore ${s.visitTotal}`;
            if (s.done) progress += ` · ${s.darts} pijlen · Beste reeks ${s.longestStreak} · Beste combo ${s.highestMultiplier}x`;
        } else if (s.mode === 'tower-climb') {
            target = s.done ? (s.won ? 'Toren voltooid!' : 'Einde Tower Climb')
                : s.challenge.type === 'checkout' && s.checkoutRemaining !== null
                    ? `Checkout ${s.checkoutRemaining}` : s.challenge.label;
            progress = `Verdieping ${s.floor}${s.floorLimit ? `/${s.floorLimit}` : ''} · `
                + `${Math.max(0, s.dartLimit - s.visit.length)} pijlen · ${visit}`;
            if (!s.done && s.challenge.type === 'score') progress += ` · Score ${s.visitTotal}`;
            if (!s.done && s.challenge.type === 'pair' && s.hitNumbers.length) progress += ` · Raak ${s.hitNumbers.join(', ')}`;
            if (s.done) progress += ` · Gehaald ${s.completedFloors} · Gemist ${s.failedChallenges} · ${s.darts} pijlen`;
        } else if (s.mode === 'boss-battle') {
            target = s.done ? (s.won ? 'Baas verslagen!' : 'Gevecht verloren') : s.challenge.label;
            progress = `${s.bossName} · Ronde ${s.round} · ${Math.max(0, s.dartLimit - s.visit.length)} pijlen · ${visit} · Schade ${s.damageDealt}`;
        } else if (s.mode === 'survival') {
            target = s.done ? 'Einde Survival' : s.challenge.label;
            progress = `Ronde ${s.round} · ${s.score} raak · Niveau ${s.challenge.tier}/5 · `
                + `${Math.max(0, s.dartLimit - s.visit.length)} pijlen · ${visit}`;
            if (s.challenge.type === 'score' && !s.done) progress += ` · Score ${s.visitTotal}`;
            if (s.done) progress += ` · Beste reeks ${s.longestStreak}`;
        } else if (s.mode === 'bunting' || s.mode === 'bot') {
            target = `Restscore ${s.remaining}`;
            progress = `Sets ${s.sets[0]}–${s.sets[1]} · Legs ${s.wins}–${s.losses} · `
                + (s.mode === 'bunting' ? `${s.limit - s.slots} pijlen over` : `Bot rest ${s.botRemaining}`)
                + ` · Beurt: ${visit}`;
        } else if (s.mode === 'banker') {
            target = `Doel ${s.target} · Restscore ${s.remaining}`;
            progress = `Banker ${s.banker} · ${s.players > 1 ? `Speler ${s.player + 1} · ` : ''}${Math.max(0, s.limit - s.slots)} pijlen over · Beurt: ${visit}`;
        } else if (s.mode === 'catch-40') {
            target = s.done ? (s.target === 101 ? 'Alle checkouts gespeeld' : 'Einde oefening')
                : `Doel ${s.target} · Restscore ${s.remaining}`;
            progress = `Score ${s.score} · ${s.attempts.length}/40 doelen · `
                + `${s.done ? s.darts + ' pijlen gegooid' : (6 - s.slots) + ' pijlen beschikbaar'} · Beurt: ${visit}`;
        } else if (s.mode === 'challenge-121') {
            target = s.done ? 'Einde oefening' : `Doel ${s.target} · Restscore ${s.remaining}`;
            progress = `Ondergrens ${s.banker} · Hoogste checkout ${s.score || '—'} · `
                + `Pogingen ${s.attempts.length}/${s.maximumAttempts}`
                + (s.done ? '' : ` · ${Math.max(0, s.limit - s.slots)} pijlen beschikbaar`)
                + ` · Beurt: ${visit}`;
        } else if (s.mode === 'jdc-challenge') {
            target = s.done ? 'Einde oefening' : s.stage === 2
                ? (s.target === 21 ? 'Bullseye' : `D${s.target}`) : `Shanghai ${s.target}`;
            progress = `Onderdeel ${s.stage}/3 · Score ${s.score} · `
                + `Onderdelen ${s.stageScores.join(' / ')} · ${s.darts}/54 pijlen · Beurt: ${visit}`;
        } else if (s.mode === 'scoring-challenge') {
            const targetNumber = s.scoringTarget === 'random'
                ? s.scoringTargets[Math.floor(s.darts / 3)] : s.scoringTarget;
            target = s.done ? 'Einde oefening' : s.scoringTarget === 'any'
                ? 'Alle vakken tellen' : `Score op ${targetNumber}`;
            progress = `Score ${s.score} · ${s.darts}/${s.dartLimit} pijlen · `
                + `Gemiddelde ${s.darts ? (s.score * 3 / s.darts).toFixed(1) : '—'} · Beurt: ${visit}`;
            if (s.scoringTarget !== 'any') {
                progress += ` · Doel geraakt ${s.darts ? (s.targetHits * 100 / s.darts).toFixed(1) : '0.0'}%`;
            }
            if (s.done) {
                const fullVisits = s.scoringVisits.filter(item => item.darts === 3).map(item => item.score);
                if (fullVisits.length) {
                    progress += ` · 100+ beurten ${fullVisits.filter(score => score >= 100).length}`
                        + ` · Beurtscores ${Math.min(...fullVisits)}–${Math.max(...fullVisits)}`;
                }
            }
        } else if (s.mode === 'bob') {
            target = s.done ? 'Einde oefening' : s.target === 21 ? 'DBull' : `D${s.target}`;
            progress = `Score ${s.score} · Dubbels ${Number.isInteger(s.totalHits) ? s.totalHits : '?'}/${s.darts} · Beurt: ${visit}`;
            if (s.done && s.targetsAttempted) {
                progress += ` · Laatste doel: ${s.targetsAttempted === 21 ? 'DBull' : `D${s.targetsAttempted}`}`;
            }
        } else if (s.mode === 'around-clock') {
            const labels = { single: 'Single', double: 'Dubbel', triple: 'Triple', any: 'Elk vak' };
            target = s.done ? 'Einde oefening' : s.target === 21 ? 'Bullseye' : `${labels[s.targetType]} ${s.target}`;
            progress = `${s.hits}/${s.requiredHits} raak · ${s.darts}${s.dartLimit ? `/${s.dartLimit}` : ''} pijlen · `
                + `Nauwkeurigheid ${s.darts ? (s.totalHits * 100 / s.darts).toFixed(1) : '0.0'}% · Beurt: ${visit}`;
            if (s.done) {
                const seconds = Math.floor(Math.max(0, s.endedAt - s.startedAt) / 1000);
                const difficult = s.targetStats.filter(item => item.darts > 0)
                    .sort((a, b) => (b.darts - b.hits) - (a.darts - a.hits))[0];
                progress += ` · Tijd ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
                if (difficult && difficult.darts > difficult.hits) {
                    progress += ` · Meeste missers op ${difficult.target === 21 ? 'bullseye' : difficult.target}`;
                }
            }
        } else if (s.mode === 'doubles') {
            target = s.target <= 20 ? `D${s.target}` : 'Voltooid';
            progress = `${s.hits} van ${s.requiredHits} treffers · ${s.targetLimit - s.targetDarts} pijlen over · Beurt: ${visit}`;
        } else if (s.mode === 'golf') {
            target = s.target <= 18 ? `Hole ${s.target}` : 'Voltooid';
            progress = `Score ${s.score} · Beurt: ${visit}`;
        } else if (s.mode === 'race') {
            target = `Speler ${s.player + 1}`;
            progress = `Open dubbels: speler 1 ${s.open[0].length}, speler 2 ${s.open[1].length} · Beurt: ${visit}`;
        } else if (s.mode === 'timedBull') {
            target = 'Bull warming-up';
            progress = `Bull ${s.outerBull} · Bullseye ${s.innerBull} · ${s.darts} pijlen`;
        } else {
            target = s.mode === 'scoring' ? `${s.goal} in 30 pijlen`
                : s.mode === 'twenties' ? `${s.goal} op 20`
                    : s.mode === 'streak' ? `Twee keer minstens ${s.threshold}` : `Minstens ${s.threshold} per beurt`;
            progress = s.mode === 'streak' ? `Reeks ${s.score}/2`
                : s.mode === 'timed180' ? `Geslaagde beurten: ${s.score}` : `Score ${s.score}`;
            if (s.mode === 'streak' || s.mode === 'timed180') progress += ` · Beurttotaal ${s.visitTotal}`;
            progress += ` · ${s.darts}${s.mode === 'scoring' ? '/30' : ''} pijlen · Beurt: ${visit}`;
        }
        const timer = document.getElementById('proTimer');
        const timed = s.mode === 'time-attack' || Number.isFinite(s.deadline);
        timer.hidden = !timed || s.done;
        if (timed && !s.done) {
            const remainingMs = s.mode === 'time-attack'
                ? DartLabTimeAttack.remaining(s) : Math.max(0, s.deadline - Date.now());
            const seconds = Math.ceil(remainingMs / 1000);
            document.getElementById('proTimerValue').textContent =
                `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
            document.getElementById('proTimerState').textContent = s.paused ? 'Gepauzeerd' : '';
        }
        document.getElementById('proTarget').textContent = target;
        document.getElementById('proProgress').textContent = progress;
        document.getElementById('proMessage').textContent = s.message;
        const captureBoard = document.getElementById('proCaptureBoard');
        captureBoard.hidden = s.mode !== 'capture-board';
        if (s.mode === 'capture-board') {
            captureBoard.replaceChildren();
            s.board.forEach((cell, index) => {
                const item = document.createElement('span');
                const marker = cell.controller === null ? '–' : cell.controller === 0 ? '¹' : '²';
                const owner = cell.owner === null ? 'niet veroverd' : `van ${this.participants[cell.owner].displayName}`;
                const progressLabel = cell.controller === null ? '' :
                    `, ${this.participants[cell.controller].displayName} ${cell.strength} van ${s.threshold} punten`;
                item.textContent = `${index + 1}${marker}${cell.controller !== null && cell.owner === null ? '?' : ''}`;
                item.setAttribute('role', 'listitem');
                item.setAttribute('aria-label', `${index + 1}: ${owner}${progressLabel}`);
                item.title = `${index + 1}: ${owner}${progressLabel}`;
                if (cell.controller !== null) item.className = `capture-player-${cell.controller + 1}`;
                captureBoard.appendChild(item);
            });
        }
        const survivalStatus = document.getElementById('proSurvivalStatus');
        survivalStatus.hidden = !['survival', 'tower-climb'].includes(s.mode);
        const arcadeMode = PRO_ARCADE_MODES.includes(s.mode);
        const raceField = document.getElementById('proRaceField');
        raceField.hidden = s.mode !== 'race';
        const select = document.getElementById('proRaceTarget');
        if (s.mode === 'race' && !s.done) {
            const previous = select.value;
            select.innerHTML = '';
            s.open[s.player].filter(label => !s.aimed.includes(label)).forEach(label => {
                const option = document.createElement('option');
                option.value = label;
                option.textContent = label;
                select.appendChild(option);
            });
            if (Array.from(select.options).some(option => option.value === previous)) select.value = previous;
        }
        const targets = ProPractice.compactTargets(s, select.value);
        const compact = Boolean(targets && !this.fullInput);
        document.getElementById('proCompactInput').hidden = !compact;
        const details = document.getElementById('proInputDetails');
        details.hidden = !targets;
        details.textContent = this.fullInput ? 'Snelle invoer' : 'Alle vakken tonen';
        details.setAttribute('aria-pressed', String(this.fullInput));
        if (compact) this.renderCompactInput(targets);
        document.getElementById('proPracticeScreen').classList.toggle('survival-active', arcadeMode);
        document.getElementById('proGame').classList.toggle('survival-game', arcadeMode);
        document.getElementById('proSurvivalInputModes').hidden = !arcadeMode || compact;
        document.querySelectorAll('[data-survival-input]').forEach(button => {
            button.setAttribute('aria-pressed', String(button.dataset.survivalInput === this.survivalInputMode));
        });
        [['single', 'proSingles'], ['double', 'proDoubles'], ['triple', 'proTriples']]
            .forEach(([mode, id]) => {
                document.getElementById(id).parentElement.hidden =
                    compact || (arcadeMode && mode !== this.survivalInputMode);
            });
        document.getElementById('proSpecials').hidden = compact;
        if (['survival', 'tower-climb'].includes(s.mode)) {
            const health = document.getElementById('proSurvivalHealth');
            document.getElementById('proSurvivalHealthLabel').textContent = `Levens ${s.lives}/${s.startingLives}`;
            health.max = s.startingLives;
            health.value = s.lives;
            health.setAttribute('aria-valuetext', `${s.lives} van ${s.startingLives} levens`);
        }
        document.getElementById('proBossStatus').hidden = s.mode !== 'boss-battle';
        if (s.mode === 'boss-battle') {
            const playerHealth = document.getElementById('proBossPlayerHealth');
            const bossHealth = document.getElementById('proBossHealth');
            document.getElementById('proBossPlayerHealthLabel').textContent = `Jij ${s.playerHealth}/${s.startingPlayerHealth}`;
            document.getElementById('proBossHealthLabel').textContent = `Baas ${s.bossHealth}/${s.startingBossHealth}`;
            playerHealth.max = s.startingPlayerHealth;
            playerHealth.value = s.playerHealth;
            bossHealth.max = s.startingBossHealth;
            bossHealth.value = s.bossHealth;
        }
        document.getElementById('proInput').hidden = s.done;
        const pause = document.getElementById('proTimeAttackPause');
        pause.hidden = s.mode !== 'time-attack' || s.done;
        if (s.mode === 'time-attack') pause.textContent = s.paused ? 'Timer hervatten' : 'Timer pauzeren';
        document.getElementById('proStop').hidden = s.done;
        document.getElementById('proAgain').hidden = !s.done;
        document.getElementById('proUndo').disabled = s.history.length === 0;
    }
}

if (typeof module !== 'undefined' && module.exports) module.exports = ProPracticeEngine;
