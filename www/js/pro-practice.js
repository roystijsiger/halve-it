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

    function throwCheckout(state, dart) {
        state.slots++;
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
            else nextBankerAttempt(state, true);
            return;
        }
        if (bust) state.slots += 3 - state.visit.length;
        const limit = state.mode === 'bunting' || state.mode === 'banker' ? state.limit : Infinity;
        if (state.slots >= limit) {
            if (state.mode === 'bunting') finishLeg(state, false);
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
            return;
        }
        if (state.mode === 'race' && (!state.open[state.player].includes(aim) || state.aimed.includes(aim))) {
            throw new RangeError('Kies een open dubbel die je deze beurt nog niet hebt gekozen.');
        }
        state.history.push(JSON.stringify({ ...state, history: [] }));
        state.darts++;
        state.visit.push(dart.label);
        state.message = '';

        if (state.mode === 'bunting' || state.mode === 'banker' || state.mode === 'bot') {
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
            if (dart.label === label) state.hits++;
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
            state.target++;
            state.hits = 0;
            if (state.score <= 0 || state.target === 22) {
                state.done = true;
                state.message += state.score <= 0 ? ' Je score is nul of lager.' : ' Alle doelen voltooid!';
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

    return { presets, levels, turnsForAverage, create, throwDart, undo };
})();

class ProPractice {
    constructor() {
        this.state = null;
        this.timer = null;
        this.selectedPreset = null;
    }

    init() {
        this.renderCards();
        DartKeyboard.build({ singles: 'proSingles', doubles: 'proDoubles', triples: 'proTriples' }, 'data-pro-dart');
        document.querySelectorAll('[data-pro-dart]').forEach(button => {
            button.addEventListener('click', () => this.throwDart(button.dataset.label));
        });
        document.getElementById('proPracticeBtn').addEventListener('click', () => this.open());
        document.getElementById('proBackBtn').addEventListener('click', () => {
            this.clearTimer();
            if (!document.getElementById('proGame').hidden) {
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
        document.getElementById('proUndo').addEventListener('click', () => {
            if (this.state && ProPracticeEngine.undo(this.state)) this.renderGame();
        });
        document.getElementById('proStop').addEventListener('click', () => {
            this.clearTimer();
            this.state.done = true;
            this.state.message = 'Oefening beëindigd.';
            this.renderGame();
        });
        document.getElementById('proAgain').addEventListener('click', () => this.open());
    }

    get preset() {
        return this.selectedPreset;
    }

    open() {
        this.clearTimer();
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
        if (mode === 'race') return 'Multiplayer (2 spelers)';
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
        document.getElementById('proTitle').textContent = `${preset.name} · ${preset.title}`;
        document.getElementById('proPlayersLabel').textContent = this.playersLabel(preset.mode);
        document.getElementById('proDescription').textContent = preset.description;
        document.getElementById('proSource').href = preset.source;
        const credit = document.getElementById('proPhotoCredit');
        credit.replaceChildren();
        if (preset.photo) credit.append('Foto: ', this.photoCredit(preset.photo));
        document.getElementById('proAverageField').hidden = preset.mode !== 'bunting';
        document.getElementById('proBotField').hidden = preset.mode !== 'bot';
        document.getElementById('proFormatField').hidden = preset.mode !== 'bunting' && preset.mode !== 'bot';
        document.getElementById('proBankerField').hidden = preset.mode !== 'banker';
        document.getElementById('proThresholdField').hidden = !['streak', 'timed180'].includes(preset.mode);
        document.getElementById('proTimerField').hidden = !['timed180', 'timedBull'].includes(preset.mode);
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
        this.renderLimit();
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

    start() {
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
        for (const id of fields) {
            const input = document.getElementById(id);
            if (!input.value || !input.checkValidity()) {
                input.reportValidity();
                return;
            }
        }
        const level = document.getElementById('proLevel').value;
        const levelValues = ProPracticeEngine.levels[preset.mode];
        const value = levelValues && level !== 'custom' ? levelValues[level][0] : null;
        this.state = ProPracticeEngine.create(preset.mode, {
            average: Number(averageInput.value),
            format: Number(document.getElementById('proFormat').value),
            sets: Number(document.getElementById('proSets').value),
            botLevel: Number(document.getElementById('proBotLevel').value),
            players: Number(document.getElementById('proBankerPlayers').value),
            dartLimit: Number(document.getElementById('proDartLimit').value),
            threshold: Number(document.getElementById('proThreshold').value),
            minutes: Number(document.getElementById('proMinutes').value),
            goal: ['scoring', 'twenties'].includes(preset.mode) ? value : undefined,
            startScore: preset.mode === 'bob' ? value : undefined,
            requiredHits: preset.mode === 'doubles' ? value[0] : undefined,
            targetLimit: preset.mode === 'doubles' ? value[1] : undefined
        });
        document.getElementById('proSetup').hidden = true;
        document.getElementById('proGame').hidden = false;
        document.getElementById('proGameTitle').textContent = `${preset.name} · ${preset.title}`;
        if (this.state.deadline) this.timer = setInterval(() => this.tick(), 1000);
        this.renderGame();
    }

    clearTimer() {
        if (this.timer !== null) clearInterval(this.timer);
        this.timer = null;
    }

    tick() {
        if (this.state && !this.state.done && Date.now() >= this.state.deadline) {
            this.state.done = true;
            this.state.message = 'De tijd is om.';
            this.clearTimer();
        }
        this.renderGame();
    }

    throwDart(label) {
        if (!this.state || this.state.done) return;
        const dart = CheckoutEngine.getDart(label);
        if (!dart) throw new Error(`Onbekende pijl: ${label}`);
        const aim = document.getElementById('proRaceTarget').value;
        ProPracticeEngine.throwDart(this.state, dart, Date.now(), aim);
        if (this.state.done) this.clearTimer();
        this.renderGame();
    }

    renderGame() {
        const s = this.state;
        let target = '';
        let progress = '';
        const visit = s.visit.length ? s.visit.join(' · ') : '—';
        if (s.mode === 'bunting' || s.mode === 'bot') {
            target = `Restscore ${s.remaining}`;
            progress = `Sets ${s.sets[0]}–${s.sets[1]} · Legs ${s.wins}–${s.losses} · `
                + (s.mode === 'bunting' ? `${s.limit - s.slots} pijlen over` : `Bot rest ${s.botRemaining}`)
                + ` · Beurt: ${visit}`;
        } else if (s.mode === 'banker') {
            target = `Doel ${s.target} · Restscore ${s.remaining}`;
            progress = `Banker ${s.banker} · ${s.players > 1 ? `Speler ${s.player + 1} · ` : ''}${Math.max(0, s.limit - s.slots)} pijlen over · Beurt: ${visit}`;
        } else if (s.mode === 'bob') {
            target = s.target <= 21 ? (s.target === 21 ? 'DBull' : `D${s.target}`) : 'Voltooid';
            progress = `Score ${s.score} · Treffer(s) ${s.hits} · Beurt: ${visit}`;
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
        if (s.deadline) {
            const seconds = Math.max(0, Math.ceil((s.deadline - Date.now()) / 1000));
            progress += ` · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} over`;
        }
        document.getElementById('proTarget').textContent = target;
        document.getElementById('proProgress').textContent = progress;
        document.getElementById('proMessage').textContent = s.message;
        document.getElementById('proInput').hidden = s.done;
        document.getElementById('proStop').hidden = s.done;
        document.getElementById('proAgain').hidden = !s.done;
        document.getElementById('proUndo').disabled = s.history.length === 0;
        const raceField = document.getElementById('proRaceField');
        raceField.hidden = s.mode !== 'race';
        if (s.mode === 'race' && !s.done) {
            const select = document.getElementById('proRaceTarget');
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
    }
}

if (typeof module !== 'undefined' && module.exports) module.exports = ProPracticeEngine;
