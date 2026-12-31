class X01Game {
    constructor() {
        this.players = [];
        this.startingScore = 501;
        this.currentPlayerIndex = 0;
        this.legStarterIndex = 0;
        this.legNumber = 1;
        this.setNumber = 1;
        this.setWon = false;
        this.format = { mode: 'firstTo', legs: 3, sets: 1 };
        this.legsToWinSet = 3;
        this.setsToWinMatch = 1;
        this.legFinished = false;
        this.finished = false;
        this.inputMode = 'manual';
        this.manualScore = '';
        this.pendingManualScore = null;
        this.pendingCheckout = null;
        this.keyboardDarts = [null, null, null];
        this.activeDartIndex = 0;
        this.statusMessage = '';
        this.statusType = '';
        this.statisticsGameId = null;
        this.checkpointWrite = Promise.resolve();
        this.opponentTimer = null;
        this.opponentWait = null;
        this.opponentGeneration = 0;
        this.ghostLookupGeneration = 0;
        this.ghostSetup = false;
        this.previousFormat = null;
        this.careerMatch = null;
        this.completionWrite = Promise.resolve();
    }

    async persistCompletedLeg(winner) {
        const sessionId = this.statisticsGameId;
        const setId = this.domainSetId;
        const legNumber = this.legNumber;
        const setWon = this.setWon;
        const finished = this.finished;
        const winnerId = winner.playerId;
        const ranked = finished
            ? [...this.players]
                .sort((left, right) => right.sets - left.sets || right.legs - left.legs)
                .map((player, index) => ({
                    playerId: player.playerId,
                    name: player.name,
                    rank: index + 1,
                    won: player === winner,
                    score: this.format.sets > 1 ? player.sets : player.legs,
                    sets: player.sets,
                    legs: player.legs,
                    ...(this.careerMatch ? { careerStats: player.careerStats || null } : {})
                }))
            : [];
        try {
            const legEvent = await dartLabStore.recordLeg(
                sessionId,
                setId,
                legNumber,
                winnerId,
                { startedAt: this.legStartedAt }
            );
            await dartLabEvents.dispatchPersisted(legEvent);
            if (setWon) {
                const setEvent = await dartLabStore.completeSet(setId, winnerId, {
                    legs: this.format.legs,
                    sets: this.format.sets
                });
                if (setEvent) await dartLabEvents.dispatchPersisted(setEvent);
            }
            if (finished) {
                const event = await dartLabStore.finishSession(
                    sessionId, 'completed', ranked
                );
                if (event) await dartLabEvents.dispatchPersisted(event);
                await refreshActiveSessions();
            }
        } catch (error) {
            console.error('X01-resultaat kon niet worden opgeslagen:', error);
            showToast('Het X01-resultaat kon niet volledig worden opgeslagen.', 'error');
        }
    }

    checkpointState() {
        return {
            players: this.players,
            startingScore: this.startingScore,
            currentPlayerIndex: this.currentPlayerIndex,
            legStarterIndex: this.legStarterIndex,
            legNumber: this.legNumber,
            setNumber: this.setNumber,
            setWon: this.setWon,
            format: this.format,
            legsToWinSet: this.legsToWinSet,
            setsToWinMatch: this.setsToWinMatch,
            legFinished: this.legFinished,
            finished: this.finished,
            inputMode: this.inputMode,
            manualScore: this.manualScore,
            pendingManualScore: this.pendingManualScore,
            pendingCheckout: this.pendingCheckout,
            keyboardDarts: this.keyboardDarts,
            activeDartIndex: this.activeDartIndex,
            statusMessage: this.statusMessage,
            statusType: this.statusType,
            domainSetId: this.domainSetId,
            domainSetNumber: this.domainSetNumber,
            legStartedAt: this.legStartedAt
        };
    }

    persistCheckpoint() {
        if (typeof dartLabStore === 'undefined' || !dartLabStore ||
            !this.statisticsGameId || this.finished) return Promise.resolve(false);
        const sessionId = this.statisticsGameId;
        const state = typeof structuredClone === 'function'
            ? structuredClone(this.checkpointState())
            : JSON.parse(JSON.stringify(this.checkpointState()));
        this.checkpointWrite = this.checkpointWrite.catch(() => false)
            .then(() => dartLabStore.saveCheckpoint(sessionId, 'x01', state))
            .catch(error => {
                console.error('X01-spelstatus kon niet worden opgeslagen:', error);
                showToast('De X01-spelstatus kon niet worden opgeslagen.', 'error');
                return false;
            });
        return this.checkpointWrite;
    }

    resume(session, checkpoint) {
        this.cancelOpponentTurn();
        const state = checkpoint.state;
        if (!state || !Array.isArray(state.players) || state.players.length !== 2 ||
            !state.players.every(player => typeof player.name === 'string' &&
                Number.isFinite(player.remaining) && Number.isInteger(player.legs) &&
                Number.isInteger(player.sets)) ||
            !state.format || !['firstTo', 'bestOf'].includes(state.format.mode) ||
            !Number.isInteger(state.format.legs) || state.format.legs < 1 ||
            !Number.isInteger(state.format.sets) || state.format.sets < 1 ||
            ![301, 501].includes(state.startingScore) || state.finished === true ||
            !Number.isInteger(state.currentPlayerIndex) || state.currentPlayerIndex < 0 ||
            state.currentPlayerIndex >= state.players.length ||
            !['manual', 'keyboard', 'dartboard'].includes(state.inputMode) ||
            !Array.isArray(state.keyboardDarts) || state.keyboardDarts.length !== 3 ||
            !state.keyboardDarts.every(dart => dart === null || dart &&
                typeof dart.label === 'string' && Number.isFinite(dart.points) &&
                typeof dart.isDouble === 'boolean') ||
            !X01Game.isValidPendingCheckout(state)) {
            throw new Error('De opgeslagen X01-spelstatus is ongeldig.');
        }
        state.players.forEach((player, index) => {
            if (player.kind === 'ghost') {
                if (index !== 1 || state.format.mode !== 'firstTo' || state.format.legs !== 1 ||
                    state.format.sets !== 1 || player.playerId !== null ||
                    !player.ghost || player.ghost.playerId !== state.players[0].playerId ||
                    !X01Ghost.validatePlayback(player.ghost, state.startingScore, player.remaining)) {
                    throw new Error('De opgeslagen Ghost Player is ongeldig.');
                }
                return;
            }
            if (player.kind !== 'ai') return;
            if (index !== 1 || !player.bot ||
                !(player.bot.difficulty === 'custom' || Object.prototype.hasOwnProperty.call(X01Bot.presets, player.bot.difficulty)) ||
                ![0, 1000, 3000, 5000].includes(player.bot.delay)) {
                throw new Error('De opgeslagen X01-tegenstander is ongeldig.');
            }
            X01Bot.validate(player.bot.config);
        });
        Object.assign(this, { pendingCheckout: null }, state, { statisticsGameId: session.id, checkpointWrite: Promise.resolve() });
        this.careerMatch = session.metadata && session.metadata.career || null;
        if (this.careerMatch) {
            this.players.forEach(player => {
                if (!player.careerStats) player.careerStats = { points: 0, darts: 0, complete: false };
            });
        }
        document.getElementById('x01MatchFormat').textContent =
            `${this.startingScore} · ${X01Game.describeMatchFormat(this.format)}`;
        document.getElementById('x01Screen').classList.add('match-active');
        document.getElementById('x01Setup').classList.add('hidden');
        document.getElementById('x01Match').classList.remove('hidden');
        this.showScreen('x01Screen');
        const pendingManualScore = this.pendingManualScore;
        const pendingCheckout = this.pendingCheckout;
        this.pendingManualScore = null;
        this.pendingCheckout = null;
        this.setInputMode(this.inputMode);
        this.pendingManualScore = pendingManualScore;
        this.pendingCheckout = pendingCheckout;
        document.getElementById('x01ManualFinishConfirm').hidden = pendingManualScore === null;
        ['x01ManualMode', 'x01KeyboardMode', 'x01DartboardMode'].forEach(id => {
            document.getElementById(id).disabled = pendingManualScore !== null;
        });
        this.renderMatch();
        if (!this.finished && !this.legFinished) Caller.start();
        this.scheduleOpponentTurn();
        window.scrollTo(0, 0);
    }

    static get FORMAT_OPTIONS() {
        return {
            firstTo: { legs: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], sets: [1, 2, 3, 4, 5, 6, 7] },
            bestOf: { legs: [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21], sets: [1, 3, 5, 7, 9, 11, 13] }
        };
    }

    static get QUICK_SCORES() {
        return [26, 41, 60, 85, 100, 180];
    }

    static isValidPendingCheckout(state) {
        const pending = state.pendingCheckout;
        if (pending == null) return true;
        const player = state.players[state.currentPlayerIndex];
        if (!pending || typeof pending !== 'object' ||
            !['darts', 'attempts'].includes(pending.stage) ||
            !['scored', 'bust', 'checkout'].includes(pending.outcome) ||
            !Number.isInteger(pending.maxAttempts) || pending.maxAttempts < 1 || pending.maxAttempts > 3 ||
            (pending.points !== null && (!Number.isInteger(pending.points) || pending.points < 0 || pending.points > 180)) ||
            (pending.points === null && pending.outcome !== 'bust') ||
            !Number.isInteger(pending.remaining) || pending.remaining < 0 ||
            typeof pending.message !== 'string' || typeof pending.visitId !== 'string' || !pending.visitId ||
            state.pendingManualScore != null || state.legFinished ||
            player.kind === 'ai' || player.kind === 'ghost') return false;
        if (pending.outcome === 'bust' && pending.remaining !== player.remaining) return false;
        if (pending.outcome === 'scored' &&
            (pending.remaining < 2 || pending.remaining !== player.remaining - pending.points)) return false;
        if (pending.outcome === 'checkout' &&
            (pending.remaining !== 0 || pending.points !== player.remaining)) return false;
        if (pending.stage === 'darts' &&
            (state.inputMode !== 'manual' || pending.outcome !== 'checkout' || pending.dartsUsed !== null)) return false;
        if (pending.countMode !== undefined && (pending.countMode !== 'attempts-first' ||
            state.inputMode !== 'manual' || pending.outcome !== 'checkout' ||
            (pending.stage === 'attempts' && pending.dartsUsed !== null) ||
            (pending.stage === 'darts' && (!Object.prototype.hasOwnProperty.call(pending, 'attempts') ||
                (pending.attempts !== null && (!Number.isInteger(pending.attempts) ||
                    pending.attempts < 1 || pending.attempts > pending.maxAttempts)))))) return false;
        if (pending.dartsUsed !== null &&
            (state.inputMode !== 'manual' || pending.outcome !== 'checkout' ||
                !Number.isInteger(pending.dartsUsed) || pending.dartsUsed < 1 || pending.dartsUsed > 3 ||
                pending.maxAttempts > pending.dartsUsed)) return false;
        if (pending.outcome === 'checkout' && state.inputMode === 'manual') {
            if (pending.points < 2 || pending.points > 170 ||
                !CheckoutEngine.isCheckable(pending.points, 3)) return false;
            if (pending.dartsUsed !== null && !CheckoutEngine.getAllValidCheckouts(pending.points, 3)
                .some(route => route.length === pending.dartsUsed)) return false;
        }
        return true;
    }

    init() {
        document.getElementById('x01Btn').addEventListener('click', () => this.open());
        document.getElementById('x01BackBtn').addEventListener('click', () => this.leave());
        document.getElementById('x01SetupForm').addEventListener('submit', event => {
            event.preventDefault();
            this.start();
        });
        document.getElementById('x01FormatFirstTo').addEventListener('click', () => this.setFormatMode('firstTo'));
        document.getElementById('x01FormatBestOf').addEventListener('click', () => this.setFormatMode('bestOf'));
        document.getElementById('x01Legs').addEventListener('change', () => this.updateFormatSummary());
        document.getElementById('x01Sets').addEventListener('change', () => this.updateFormatSummary());
        document.getElementById('x01Opponent').addEventListener('change', () => this.renderOpponentOptions());
        document.getElementById('x01BotDifficulty').addEventListener('change', () => this.renderOpponentOptions());
        document.getElementById('x01StartScore').addEventListener('change', () => this.refreshGhostOptions());
        document.getElementById('x01PlayerField1').addEventListener('change', () => this.refreshGhostOptions());
        document.getElementById('x01PlayerField1').addEventListener('input', () => this.refreshGhostOptions());
        document.getElementById('x01ManualMode').addEventListener('click', () => this.selectInputMode('manual'));
        document.getElementById('x01KeyboardMode').addEventListener('click', () => this.selectInputMode('keyboard'));
        document.getElementById('x01DartboardMode').addEventListener('click', () => this.selectInputMode('dartboard'));
        document.getElementById('x01Submit').addEventListener('click', () => this.submitVisit());
        document.getElementById('x01Clear').addEventListener('click', () => this.clearLast());
        document.getElementById('x01Bust').addEventListener('click', () => this.declareBust());
        document.getElementById('x01ManualFinishYes').addEventListener('click', () => this.confirmManualFinish(true));
        document.getElementById('x01ManualFinishNo').addEventListener('click', () => this.confirmManualFinish(false));
        document.querySelectorAll('[data-checkout-answer]').forEach(button => {
            button.addEventListener('click', () => this.answerCheckoutQuestion(button.dataset.checkoutAnswer));
        });
        document.getElementById('x01NextLeg').addEventListener('click', () => this.startLeg());
        document.getElementById('x01NewGame').addEventListener('click', () => {
            if (this.careerMatch) this.leave();
            else this.open();
        });

        this.buildManualKeys();
        this.buildDartKeys();
        this.dartboard = new Dartboard(
            document.getElementById('x01DartboardWrap'),
            dart => this.selectDart(dart)
        );
        document.getElementById('x01DartboardMiss').addEventListener('click', () => {
            this.selectDart({ label: 'Miss', points: 0, isDouble: false });
        });
        document.querySelectorAll('.x01-slot').forEach(slot => {
            slot.addEventListener('click', () => this.selectSlot(Number(slot.dataset.index)));
        });
        window.addEventListener('keydown', event => this.handleKeydown(event));

        this.setFormatMode(this.format.mode);
        this.renderInput();
    }

    buildManualKeys() {
        const quick = document.getElementById('x01Quick');
        X01Game.QUICK_SCORES.forEach(value => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = String(value);
            button.addEventListener('click', () => this.setManualScore(String(value)));
            quick.appendChild(button);
        });

        const numeric = document.getElementById('x01Numeric');
        ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'AC', '0', '⌫'].forEach(key => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = key;
            if (key === 'AC' || key === '⌫') button.classList.add('fn');
            button.addEventListener('click', () => {
                if (key === 'AC') this.setManualScore('');
                else if (key === '⌫') this.clearLast();
                else this.manualDigit(key);
            });
            numeric.appendChild(button);
        });
    }

    // Toetsvolgorde in rijen van 10: 1-10, D1-D10, T1-T10, 11-20, D11-D20, T11-T20.
    buildDartKeys() {
        DartKeyboard.build({ singles: 'x01Board', doubles: 'x01Board', triples: 'x01Board' }, 'data-x01-dart');
        const board = document.getElementById('x01Board');
        const keys = Array.from(board.children);
        [0, 10].forEach(start => [0, 20, 40].forEach(segment => {
            keys.slice(segment + start, segment + start + 10).forEach(key => board.appendChild(key));
        }));
        document.querySelectorAll('[data-x01-dart]').forEach(button => {
            button.addEventListener('click', () => this.selectKeyboardDart(button));
        });
    }

    get isMatchVisible() {
        return document.getElementById('x01Screen').classList.contains('active')
            && !document.getElementById('x01Match').classList.contains('hidden');
    }

    handleKeydown(event) {
        if (!this.isMatchVisible || this.isLocked || this.pendingManualScore !== null) return;
        const tag = document.activeElement ? document.activeElement.tagName : '';
        if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

        if (event.key === 'Enter') {
            event.preventDefault();
            this.submitVisit();
        } else if (event.key === 'Backspace') {
            event.preventDefault();
            this.clearLast();
        } else if (this.inputMode === 'manual' && /^\d$/.test(event.key)) {
            event.preventDefault();
            this.manualDigit(event.key);
        }
    }

    open() {
        this.cancelOpponentTurn();
        this.careerMatch = null;
        this.renderPlayerFields();
        this.renderOpponentOptions();
        document.getElementById('x01Screen').classList.remove('match-active');
        document.getElementById('x01Setup').classList.remove('hidden');
        document.getElementById('x01Match').classList.add('hidden');
        this.showScreen('x01Screen');
        window.scrollTo(0, 0);
    }

    renderPlayerFields() {
        [1, 2].forEach(index => {
            const container = document.getElementById(`x01PlayerField${index}`);
            container.innerHTML = '';
            PlayerNames.renderField(container, 'x01Player', index);
        });
    }

    renderOpponentOptions() {
        const opponent = document.getElementById('x01Opponent').value;
        const isBot = opponent === 'bot';
        const isGhost = opponent === 'ghost';
        if (isGhost && !this.ghostSetup) {
            this.previousFormat = this.readFormat();
            this.setFormatMode('firstTo');
            document.getElementById('x01Legs').value = '1';
            document.getElementById('x01Sets').value = '1';
            this.updateFormatSummary();
        } else if (!isGhost && this.ghostSetup && this.previousFormat) {
            this.format = { ...this.previousFormat };
            this.setFormatMode(this.previousFormat.mode);
            document.getElementById('x01Legs').value = String(this.previousFormat.legs);
            document.getElementById('x01Sets').value = String(this.previousFormat.sets);
            this.updateFormatSummary();
        }
        this.ghostSetup = isGhost;
        ['x01FormatFirstTo', 'x01FormatBestOf', 'x01Legs', 'x01Sets'].forEach(id => {
            document.getElementById(id).disabled = isGhost;
        });
        document.getElementById('x01HumanOpponent').hidden = opponent !== 'human';
        document.getElementById('x01BotOptions').hidden = !isBot;
        document.getElementById('x01GhostOptions').hidden = !isGhost;
        const custom = document.getElementById('x01BotCustom');
        custom.hidden = !isBot || document.getElementById('x01BotDifficulty').value !== 'custom';
        custom.querySelectorAll('input, select').forEach(input => { input.disabled = custom.hidden; });
        this.refreshGhostOptions();
    }

    async loadGhostCandidates(playerId, startingScore) {
        const [sessions, sets, legs, visits] = await Promise.all([
            dartLabStore.list('gameSessions'), dartLabStore.list('sets'),
            dartLabStore.list('legs'), dartLabStore.list('visits')
        ]);
        return X01Ghost.findCandidates({ playerId, startingScore, sessions, sets, legs, visits });
    }

    async refreshGhostOptions() {
        const generation = ++this.ghostLookupGeneration;
        const select = document.getElementById('x01GhostLeg');
        const previous = select.value;
        select.disabled = true;
        select.replaceChildren();
        if (document.getElementById('x01Opponent').value !== 'ghost') return;
        const name = PlayerNames.readField('x01Player', 1);
        const player = PlayerNames.profiles.find(profile =>
            profile.displayName.toLocaleLowerCase() === name.toLocaleLowerCase());
        const startScore = Number(document.getElementById('x01StartScore').value);
        const addOption = (value, label) => {
            const option = document.createElement('option');
            option.value = value;
            option.textContent = label;
            select.appendChild(option);
        };
        if (!player || ![301, 501].includes(startScore)) {
            addOption('', 'Geen passende leg beschikbaar');
            return;
        }
        addOption('', 'Legs laden…');
        try {
            const candidates = await this.loadGhostCandidates(player.id, startScore);
            if (generation !== this.ghostLookupGeneration) return;
            select.replaceChildren();
            if (!candidates.length) {
                addOption('', 'Geen passende leg beschikbaar');
                return;
            }
            addOption('', 'Kies een eerdere leg');
            candidates.forEach(candidate => addOption(candidate.sourceLegId,
                `${new Date(candidate.completedAt).toLocaleString()} · set ${candidate.setNumber}, leg ${candidate.legNumber} · ${candidate.visits.length} beurten`));
            select.value = candidates.some(candidate => candidate.sourceLegId === previous) ? previous : '';
            select.disabled = false;
        } catch (error) {
            if (generation !== this.ghostLookupGeneration) return;
            select.replaceChildren();
            addOption('', 'Legs konden niet worden geladen');
            console.error('Ghost-legs konden niet worden geladen:', error);
            showToast('Eerdere X01-legs konden niet worden geladen.', 'error');
        }
    }

    readCustomBotConfiguration() {
        const number = id => {
            const input = document.getElementById(id);
            return input.value === '' ? NaN : Number(input.value);
        };
        return X01Bot.customConfiguration({
            targetAverage: number('x01BotAverage'),
            tripleAccuracy: number('x01BotTriple') / 100,
            doubleAccuracy: number('x01BotDouble') / 100,
            consistency: number('x01BotConsistency') / 100,
            variance: number('x01BotVariance') / 100,
            checkoutStrategy: document.getElementById('x01BotStrategy').value,
            preferredDouble: document.getElementById('x01BotPreferredDouble').value
        });
    }

    showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(screen => screen.classList.remove('active'));
        document.getElementById(screenId).classList.add('active');
    }

    setFormatMode(mode) {
        const options = X01Game.FORMAT_OPTIONS[mode];
        if (!options) {
            throw new RangeError('Onbekende X01-wedstrijdvorm.');
        }

        this.format.mode = mode;
        const isFirstTo = mode === 'firstTo';
        const firstToButton = document.getElementById('x01FormatFirstTo');
        const bestOfButton = document.getElementById('x01FormatBestOf');
        firstToButton.classList.toggle('active', isFirstTo);
        firstToButton.setAttribute('aria-pressed', String(isFirstTo));
        bestOfButton.classList.toggle('active', !isFirstTo);
        bestOfButton.setAttribute('aria-pressed', String(!isFirstTo));

        this.fillFormatSelect(document.getElementById('x01Legs'), options.legs, 'leg', 'legs', this.format.legs);
        this.fillFormatSelect(document.getElementById('x01Sets'), options.sets, 'set', 'sets', this.format.sets);
        this.updateFormatSummary();
    }

    // Vult een select en behoudt de huidige keuze (of de dichtstbijzijnde toegestane waarde).
    fillFormatSelect(select, values, singular, plural, fallback) {
        const previous = Number(select.value) || fallback;
        const closest = values.reduce((best, value) =>
            Math.abs(value - previous) < Math.abs(best - previous) ? value : best
        );
        select.innerHTML = values.map(value => {
            const label = singular === 'set' && value === 1
                ? 'Geen sets (alleen legs)'
                : `${value} ${value === 1 ? singular : plural}`;
            return `<option value="${value}">${label}</option>`;
        }).join('');
        select.value = String(closest);
    }

    readFormat() {
        return {
            mode: this.format.mode,
            legs: Number(document.getElementById('x01Legs').value),
            sets: Number(document.getElementById('x01Sets').value)
        };
    }

    // "Best of N" betekent: de eerste die meer dan de helft wint.
    static winsNeeded(mode, count) {
        return mode === 'bestOf' ? Math.floor(count / 2) + 1 : count;
    }

    static describeFormat(format) {
        const modeLabel = format.mode === 'bestOf' ? 'Best of' : 'First to';
        const legsLabel = `${format.legs} ${format.legs === 1 ? 'leg' : 'legs'}`;
        if (format.sets === 1) {
            return `${modeLabel} ${legsLabel}`;
        }
        return `${modeLabel} ${format.sets} sets · ${modeLabel.toLowerCase()} ${legsLabel} per set`;
    }

    static describeMatchFormat(format) {
        const modeLabel = format.mode === 'bestOf' ? 'Best of' : 'First to';
        const legs = `${format.legs} ${format.legs === 1 ? 'leg' : 'legs'}`;
        if (format.sets === 1) {
            return `${modeLabel} ${legs}`;
        }
        const legsMode = format.mode === 'bestOf' ? 'best of ' : '';
        return `${modeLabel} ${format.sets} sets · ${legsMode}${format.legs} legs/set`;
    }

    updateFormatSummary() {
        document.getElementById('x01FormatSummary').textContent = X01Game.describeFormat(this.readFormat());
    }

    async start(careerSetup = null) {
        const startScore = careerSetup ? careerSetup.startingScore : Number(document.getElementById('x01StartScore').value);
        if (startScore !== 301 && startScore !== 501) {
            throw new RangeError('X01 startscore moet 301 of 501 zijn.');
        }

        const opponent = careerSetup ? 'bot' : document.getElementById('x01Opponent').value;
        const isBot = opponent === 'bot';
        const isGhost = opponent === 'ghost';
        const playerNames = careerSetup ? [careerSetup.player.displayName] :
            (isBot || isGhost ? [1] : [1, 2]).map(index => PlayerNames.readField('x01Player', index));
        this.format = careerSetup ? { mode: 'firstTo', legs: 2, sets: 1 } : this.readFormat();
        let players;
        let started;
        let bot = null;
        let ghost = null;
        let recommendation = null;
        try {
            players = careerSetup ? [careerSetup.player] : await PlayerNames.saveAll(playerNames);
            if (isBot) {
                const choice = careerSetup ? 'career' : document.getElementById('x01BotDifficulty').value;
                const delay = careerSetup ? 1000 : Number(document.getElementById('x01BotDelay').value);
                if (![0, 1000, 3000, 5000].includes(delay)) throw new RangeError('Ongeldige wachttijd.');
                if (choice === 'adaptive') {
                    recommendation = await DartLabDifficulty.forPlayer(dartLabStore, players[0].id, { persist: true });
                }
                const difficulty = careerSetup ? 'custom' : recommendation ? recommendation.difficulty : choice;
                const config = careerSetup ? careerSetup.config : difficulty === 'custom'
                    ? this.readCustomBotConfiguration() : X01Bot.configuration(difficulty);
                X01Bot.validate(config);
                bot = { difficulty, selection: choice, config, delay };
                playerNames.push(careerSetup ? config.label : `Bot · ${config.label}`);
                players.push({ kind: 'ai', displayName: playerNames[1] });
            } else if (isGhost) {
                if (this.format.mode !== 'firstTo' || this.format.legs !== 1 || this.format.sets !== 1) {
                    throw new RangeError('Een Ghost Player speelt één leg.');
                }
                const legId = document.getElementById('x01GhostLeg').value;
                const candidates = await this.loadGhostCandidates(players[0].id, startScore);
                const selected = candidates.find(candidate => candidate.sourceLegId === legId);
                if (!selected) throw new RangeError('Kies een beschikbare leg van deze speler en startscore.');
                ghost = { ...selected, cursor: 0 };
                playerNames.push(`Ghost · ${playerNames[0]}`);
                players.push({ kind: 'ai', displayName: playerNames[1] });
            }
            started = await dartLabStore.startSession('x01', {
                startingScore: startScore,
                format: this.format,
                ...(careerSetup ? { career: careerSetup.career } : {}),
                ...(bot ? { opponent: { type: 'bot', ...bot } } : {}),
                ...(ghost ? { opponent: { type: 'ghost', sourceSessionId: ghost.sourceSessionId,
                    sourceLegId: ghost.sourceLegId } } : {})
            }, players);
        } catch (error) {
            console.error('X01-wedstrijd kon niet worden gestart:', error);
            showToast(error.message || 'De wedstrijd kon niet worden opgeslagen en is niet gestart.', 'error');
            return false;
        }
        this.cancelOpponentTurn();
        this.careerMatch = careerSetup ? careerSetup.career : null;
        this.legsToWinSet = X01Game.winsNeeded(this.format.mode, this.format.legs);
        this.setsToWinMatch = X01Game.winsNeeded(this.format.mode, this.format.sets);

        this.startingScore = startScore;
        this.statisticsGameId = started.session.id;
        this.players = playerNames.map((name, index) => ({
            name,
            playerId: players[index].id || null,
            ...(index === 1 && ghost ? { kind: 'ghost', ghost }
                : players[index].kind === 'ai' ? { kind: 'ai', bot } : {}),
            remaining: startScore,
            lastVisit: null,
            legs: 0,
            sets: 0,
            ...(careerSetup ? { careerStats: { points: 0, darts: 0, complete: true } } : {}),
            inputMode: PlayerNames.getInputMode(name, 'x01') || 'manual'
        }));
        try {
            await dartLabEvents.dispatchPersisted(started.event);
        } catch (error) {
            console.error('X01-startgebeurtenis kon niet worden verwerkt:', error);
            showToast('De wedstrijd is gestart, maar een gebeurtenis kon niet worden verwerkt.', 'error');
        }
        this.legStarterIndex = 1;
        this.legNumber = 0;
        this.setNumber = 1;
        this.setWon = false;
        this.finished = false;
        this.domainSetId = null;
        this.domainSetNumber = 0;
        this.legStartedAt = null;
        this.legFinished = false;
        this.resetVisitInput();
        this.statusMessage = '';
        this.statusType = '';

        document.getElementById('x01MatchFormat').textContent =
            `${startScore} · ${X01Game.describeMatchFormat(this.format)}`;
        document.getElementById('x01Screen').classList.add('match-active');
        document.getElementById('x01Setup').classList.add('hidden');
        document.getElementById('x01Match').classList.remove('hidden');
        this.showScreen('x01Screen');
        await this.startLeg();
        if (recommendation) showToast(`${bot.config.label}: ${recommendation.explanation}`);
        window.scrollTo(0, 0);
        return true;
    }

    async startLeg() {
        if (this.finished) return;

        const nextSetNumber = this.setWon ? this.setNumber + 1 : this.setNumber;
        if (typeof dartLabStore !== 'undefined' && this.statisticsGameId &&
            nextSetNumber !== this.domainSetNumber) {
            try {
                const set = await dartLabStore.createSet(this.statisticsGameId, nextSetNumber, { format: this.format });
                this.domainSetId = set.id;
                this.domainSetNumber = nextSetNumber;
            } catch (error) {
                console.error('X01-set kon niet worden opgeslagen:', error);
                showToast('De volgende set kon niet worden opgeslagen.', 'error');
                return;
            }
        }
        if (this.setWon) {
            this.setNumber++;
            this.legNumber = 0;
            this.setWon = false;
        }
        this.legNumber++;
        this.legStarterIndex = (this.legStarterIndex + 1) % this.players.length;
        this.currentPlayerIndex = this.legStarterIndex;
        this.legFinished = false;
        this.legStartedAt = new Date().toISOString();
        this.resetVisitInput();
        this.players.forEach(player => {
            player.remaining = this.startingScore;
            player.lastVisit = null;
        });

        this.setInputMode(this.players[this.currentPlayerIndex].inputMode || 'manual');
        this.statusMessage = '';
        this.statusType = '';
        this.renderMatch();
        Caller.start();
        const saved = await this.persistCheckpoint();
        if (saved) this.scheduleOpponentTurn();
    }

    get isLocked() {
        return this.finished || this.legFinished || this.isOpponentTurn || this.pendingCheckout !== null;
    }

    get isOpponentTurn() {
        const player = this.players[this.currentPlayerIndex];
        return Boolean(player && (player.kind === 'ai' || player.kind === 'ghost'));
    }

    cancelOpponentTurn() {
        if (this.opponentTimer !== null) clearTimeout(this.opponentTimer);
        this.opponentTimer = null;
        this.opponentWait = null;
        this.opponentGeneration++;
    }

    scheduleOpponentTurn() {
        if (!this.isOpponentTurn || this.finished || this.legFinished || !this.isMatchVisible ||
            this.opponentTimer !== null || this.opponentWait !== null) return;
        const generation = this.opponentGeneration;
        const sessionId = this.statisticsGameId;
        const player = this.players[this.currentPlayerIndex];
        this.setStatus(`${player.name} is aan zet.`);
        const takeTurn = () => {
            if (this.opponentTimer === timer) this.opponentTimer = null;
            if (generation !== this.opponentGeneration || sessionId !== this.statisticsGameId ||
                !this.isOpponentTurn || this.finished || this.legFinished || !this.isMatchVisible) return;
            let result;
            if (player.kind === 'ghost') {
                if (!X01Ghost.validatePlayback(player.ghost, this.startingScore, player.remaining)) {
                    this.setStatus('De opgeslagen Ghost-beurt is ongeldig.', 'error');
                    showToast('De opgeslagen Ghost-beurt is ongeldig.', 'error');
                    return;
                }
                const visit = player.ghost.visits[player.ghost.cursor++];
                result = { darts: visit.darts, points: visit.visitPoints,
                    remaining: visit.scoreAfter, outcome: visit.outcome };
            } else {
                result = X01Bot.visit(player.remaining, player.bot.config);
            }
            const darts = result.darts.length ? result.darts.map(dart => dart.label).join(' · ') : null;
            if (result.outcome === 'checkout') this.finishLeg(result.points, darts, null, result.darts.length);
            else this.endTurn(result.points, result.outcome === 'bust', result.remaining,
                `${player.name}: ${darts || `${result.points} punten`}${result.outcome === 'bust' ? ' · bust' : ''}.`,
                darts, null, result.darts.length);
        };
        let timer;
        const startTimer = delay => {
            if (generation !== this.opponentGeneration || sessionId !== this.statisticsGameId ||
                !this.isOpponentTurn || this.finished || this.legFinished || !this.isMatchVisible) return;
            timer = setTimeout(takeTurn, delay);
            this.opponentTimer = timer;
        };
        if (player.kind === 'ghost') {
            startTimer(1000);
        } else {
            const wait = {};
            this.opponentWait = wait;
            Caller.whenFinished().then(() => {
                if (this.opponentWait !== wait) return;
                this.opponentWait = null;
                startTimer(player.bot.delay);
            });
        }
    }

    // Wist de huidige beurt en sluit een open finish-bevestiging.
    resetVisitInput() {
        this.manualScore = '';
        this.pendingManualScore = null;
        this.pendingCheckout = null;
        this.keyboardDarts = [null, null, null];
        this.activeDartIndex = 0;
        document.getElementById('x01ManualFinishConfirm').hidden = true;
        document.getElementById('x01ManualMode').disabled = false;
        document.getElementById('x01KeyboardMode').disabled = false;
        document.getElementById('x01DartboardMode').disabled = false;
        if (this.dartboard) this.dartboard.cancel();
    }

    selectInputMode(mode) {
        if (this.pendingManualScore !== null || this.isLocked) return;
        this.setInputMode(mode);
        const player = this.players[this.currentPlayerIndex];
        player.inputMode = mode;
        PlayerNames.saveInputMode(player.name, 'x01', mode);
        this.persistCheckpoint();
    }

    setInputMode(mode) {
        if (mode !== 'manual' && mode !== 'keyboard' && mode !== 'dartboard') {
            throw new RangeError('Onbekende X01-invoermethode.');
        }
        if (this.pendingManualScore !== null || this.isLocked) return;

        // Al ingevoerde darts gaan als totaal mee naar "Score typen".
        if (mode === 'manual' && this.inputMode !== 'manual') {
            const total = this.keyboardTotal();
            this.manualScore = total > 0 ? String(total) : '';
        }
        if (mode !== 'manual' && this.inputMode === 'manual') {
            this.keyboardDarts = [null, null, null];
            this.activeDartIndex = 0;
        }

        this.inputMode = mode;
        if (this.dartboard) this.dartboard.cancel();
        const isManual = mode === 'manual';
        const manualButton = document.getElementById('x01ManualMode');
        const keyboardButton = document.getElementById('x01KeyboardMode');
        const dartboardButton = document.getElementById('x01DartboardMode');
        manualButton.classList.toggle('selected', isManual);
        manualButton.setAttribute('aria-pressed', String(isManual));
        keyboardButton.classList.toggle('selected', mode === 'keyboard');
        keyboardButton.setAttribute('aria-pressed', String(mode === 'keyboard'));
        dartboardButton.classList.toggle('selected', mode === 'dartboard');
        dartboardButton.setAttribute('aria-pressed', String(mode === 'dartboard'));
        document.getElementById('x01InputHint').textContent = isManual
            ? 'Vul de totale score van je beurt in'
            : mode === 'dartboard' ? 'Tik per dart op het bord' : 'Tik per geworpen dart';
        this.renderInput();
    }

    keyboardTotal() {
        return this.keyboardDarts.reduce((sum, dart) => sum + (dart ? dart.points : 0), 0);
    }

    setManualScore(value) {
        if (this.isLocked || this.pendingManualScore !== null) return;
        this.manualScore = value;
        this.setStatus('');
        this.renderInput();
        this.persistCheckpoint();
    }

    manualDigit(digit) {
        if (this.isLocked || this.pendingManualScore !== null) return;
        const next = (this.manualScore + digit).replace(/^0+(?=\d)/, '');
        if (Number(next) > 180) {
            this.setStatus('Een beurt kan maximaal 180 punten zijn.', 'error');
            return;
        }
        this.manualScore = next;
        this.setStatus('');
        this.renderInput();
        this.persistCheckpoint();
    }

    clearLast() {
        if (this.isLocked || this.pendingManualScore !== null) return;
        if (this.inputMode === 'manual') {
            this.manualScore = this.manualScore.slice(0, -1);
        } else {
            const lastFilled = this.keyboardDarts.map(Boolean).lastIndexOf(true);
            if (lastFilled === -1) return;
            this.keyboardDarts[lastFilled] = null;
            this.activeDartIndex = lastFilled;
        }
        this.setStatus('');
        this.renderInput();
        this.persistCheckpoint();
    }

    submitVisit() {
        if (this.inputMode === 'manual') this.submitManualScore();
        else this.submitKeyboardVisit();
    }

    declareBust() {
        if (this.isLocked || this.pendingManualScore !== null || !this.players.length) return;
        if (this.inputMode !== 'manual') {
            const result = this.evaluateKeyboardDarts();
            if (result.type !== 'continue' || result.dartsUsed >= 3) return;
        }
        this.prepareVisit(null, 'bust', this.players[this.currentPlayerIndex].remaining, 'Bust. Je score blijft staan.');
    }

    submitManualScore() {
        if (this.isLocked || this.pendingManualScore !== null) return;

        const rawScore = this.manualScore;
        const score = Number(rawScore);
        if (!/^\d+$/.test(rawScore) || score < 0 || score > 180) {
            this.setStatus('Vul een score van 0 t/m 180 in.', 'error');
            return;
        }

        const player = this.players[this.currentPlayerIndex];
        const remaining = player.remaining - score;
        if (remaining < 0 || remaining === 1) {
            this.prepareVisit(score, 'bust', player.remaining, `Bust: ${score} punten is te hoog of laat 1 over. De score blijft ${player.remaining}.`);
            return;
        }

        if (remaining === 0) {
            this.pendingManualScore = score;
            document.getElementById('x01ManualFinishConfirm').hidden = false;
            document.getElementById('x01ManualMode').disabled = true;
            document.getElementById('x01KeyboardMode').disabled = true;
            document.getElementById('x01DartboardMode').disabled = true;
            this.setStatus('Bevestig dat je laatste pijl een dubbel was.', 'warning');
            this.renderInput();
            this.persistCheckpoint();
            return;
        }

        this.prepareVisit(score, 'scored', remaining, `${player.name} gooit ${score}. Nog ${remaining}.`);
    }

    confirmManualFinish(isDouble) {
        if (this.isLocked || this.pendingManualScore === null) return;

        const score = this.pendingManualScore;
        const player = this.players[this.currentPlayerIndex];
        if (isDouble && (score < 2 || score > 170 || !CheckoutEngine.isCheckable(score, 3))) {
            this.setStatus('Deze score kan niet met drie pijlen op een dubbel worden uitgegooid.', 'error');
            return;
        }
        this.pendingManualScore = null;
        document.getElementById('x01ManualFinishConfirm').hidden = true;
        document.getElementById('x01ManualMode').disabled = false;
        document.getElementById('x01KeyboardMode').disabled = false;
        document.getElementById('x01DartboardMode').disabled = false;

        if (isDouble) {
            this.prepareVisit(score, 'checkout', 0, '');
        } else {
            this.prepareVisit(score, 'bust', player.remaining, 'Geen dubbel als laatste pijl: bust. Je score blijft staan.');
        }
    }

    // Een gevulde worp mag opnieuw gekozen worden; een lege alleen als eerstvolgende.
    selectSlot(requestedIndex) {
        if (this.isLocked || this.inputMode === 'manual') return;
        const firstEmpty = this.keyboardDarts.findIndex(dart => dart === null);
        if (this.keyboardDarts[requestedIndex]) {
            this.activeDartIndex = requestedIndex;
        } else if (firstEmpty !== -1) {
            this.activeDartIndex = Math.min(requestedIndex, firstEmpty);
        }
        this.renderInput();
        this.persistCheckpoint();
    }

    selectKeyboardDart(button) {
        if (this.inputMode !== 'keyboard') return;
        this.selectDart({
            label: button.dataset.label,
            points: Number(button.dataset.points),
            isDouble: button.dataset.double === 'true'
        });
    }

    selectDart(dart) {
        if (this.isLocked || this.inputMode === 'manual' || this.activeDartIndex === -1) return;
        this.keyboardDarts[this.activeDartIndex] = dart;

        const result = this.evaluateKeyboardDarts();
        if (result.type === 'bust') {
            this.submitKeyboardVisit();
            return;
        }
        this.activeDartIndex = result.type === 'continue'
            ? this.keyboardDarts.findIndex(dart => dart === null)
            : -1;
        this.setStatus(result.type === 'checkout' ? 'Checkout! Verwerk de worp om de leg af te sluiten.' : '',
            result.type === 'checkout' ? 'success' : '');
        this.renderInput();
        this.persistCheckpoint();
    }

    evaluateKeyboardDarts() {
        let remaining = this.players[this.currentPlayerIndex].remaining;
        let points = 0;
        let dartsUsed = 0;

        for (const dart of this.keyboardDarts) {
            if (!dart) break;
            points += dart.points;
            dartsUsed++;
            remaining -= dart.points;

            if (remaining < 0 || remaining === 1 || (remaining === 0 && !dart.isDouble)) {
                return { type: 'bust', points, remaining, dartsUsed };
            }
            if (remaining === 0) {
                return { type: 'checkout', points, remaining, dartsUsed };
            }
        }

        return { type: 'continue', points, remaining, dartsUsed };
    }

    renderInput() {
        const isManual = this.inputMode === 'manual';
        document.getElementById('x01InputPanel').classList.toggle('dartboard-mode', this.inputMode === 'dartboard');
        const pending = this.pendingManualScore !== null || this.pendingCheckout !== null;
        const hasPlayers = this.players.length > 0;
        const result = hasPlayers && !isManual
            ? this.evaluateKeyboardDarts()
            : { type: 'continue', dartsUsed: 0 };
        const terminal = result.type === 'bust' || result.type === 'checkout';
        const keysLocked = this.isLocked || this.activeDartIndex === -1;

        document.getElementById('x01Slots').hidden = isManual;
        document.getElementById('x01ManualNumber').hidden = !isManual;
        document.getElementById('x01ManualEntry').hidden = !isManual || pending;
        document.getElementById('x01KeyboardEntry').hidden = this.inputMode !== 'keyboard' || pending;
        document.getElementById('x01DartboardEntry').hidden = this.inputMode !== 'dartboard' || pending;
        document.getElementById('x01InputFooter').hidden = pending;
        document.getElementById('x01CheckoutQuestion').hidden = !this.pendingCheckout;
        ['x01ManualMode', 'x01KeyboardMode', 'x01DartboardMode'].forEach(id => {
            document.getElementById(id).disabled = pending;
        });
        if (this.pendingCheckout) this.renderCheckoutQuestion();

        document.getElementById('x01ManualNumber').textContent = this.manualScore || '0';
        this.keyboardDarts.forEach((dart, index) => {
            const slot = document.querySelector(`.x01-slot[data-index="${index}"]`);
            slot.classList.toggle('filled', Boolean(dart));
            slot.classList.toggle('active', !isManual && index === this.activeDartIndex);
            document.getElementById(`x01DartDisplay${index}`).textContent = dart ? dart.label : '—';
        });

        const total = isManual ? Number(this.manualScore || 0) : this.keyboardTotal();
        document.querySelector('.x01-current-visit').classList.toggle('keyboard', !isManual);
        document.getElementById('x01VisitTotal').textContent = String(total);
        document.getElementById('x01SubmitValue').textContent = String(total);

        const submit = document.getElementById('x01Submit');
        submit.firstChild.textContent = isManual ? 'Verwerk score ' : 'Verwerk worp ';
        submit.disabled = this.isLocked || pending || (isManual
            ? this.manualScore === ''
            : result.dartsUsed === 0 || (!this.keyboardDarts.every(Boolean) && !terminal));
        document.getElementById('x01Bust').disabled = !hasPlayers || this.isLocked || pending ||
            (!isManual && (result.type !== 'continue' || result.dartsUsed >= 3));

        document.querySelectorAll('[data-x01-dart]').forEach(button => {
            button.disabled = keysLocked;
        });
        document.getElementById('x01DartboardMiss').disabled = keysLocked;
        if (this.dartboard) this.dartboard.setEnabled(!keysLocked && this.inputMode === 'dartboard');
    }

    submitKeyboardVisit() {
        if (this.isLocked) return;
        const result = this.evaluateKeyboardDarts();
        if (result.type === 'bust') {
            this.prepareVisit(result.points, 'bust', this.players[this.currentPlayerIndex].remaining, 'Bust. Je score blijft staan.');
        } else if (result.type === 'checkout') {
            this.prepareVisit(result.points, 'checkout', 0, '');
        } else if (result.dartsUsed < 3) {
            this.setStatus('Vul alle 3 darts in, tenzij je al checkout of bust bent.', 'error');
        } else {
            this.prepareVisit(result.points, 'scored', result.remaining, `Je gooit ${result.points}. Nog ${result.remaining}.`);
        }
    }

    static isFinishDouble(score) {
        return score === 50 || (score >= 2 && score <= 40 && score % 2 === 0);
    }

    static possibleCheckoutAttempts(start, outcome, points, knownDarts, dartsUsed = null) {
        if (start < 2 || start > 170 || !CheckoutEngine.isCheckable(start, 3)) return 0;
        if (!X01Game.checkoutDarts) {
            const darts = [CheckoutEngine.getDart('Miss'), CheckoutEngine.getDart('Bull'), CheckoutEngine.getDart('DBull')];
            for (let number = 1; number <= 20; number++) {
                for (const prefix of ['S', 'D', 'T']) darts.push(CheckoutEngine.getDart(`${prefix}${number}`));
            }
            X01Game.checkoutDarts = darts.filter((dart, index) =>
                darts.findIndex(other => other.points === dart.points && other.isDouble === dart.isDouble) === index);
        }
        const search = (remaining, total, index, opportunities) => {
            if (index >= 3 || (dartsUsed !== null && index >= dartsUsed)) return -1;
            const candidates = index < knownDarts.length ? [knownDarts[index]] :
                knownDarts.complete ? [] : X01Game.checkoutDarts;
            let best = -1;
            for (const dart of candidates) {
                const nextTotal = total + dart.points;
                if (points !== null && nextTotal > points) continue;
                const next = remaining - dart.points;
                const count = opportunities + (X01Game.isFinishDouble(remaining) ? 1 : 0);
                const bust = next < 0 || next === 1 || (next === 0 && !dart.isDouble);
                const finished = next === 0 && dart.isDouble;
                const matches = points === null || nextTotal === points;
                const lengthMatches = dartsUsed === null || index + 1 === dartsUsed;
                if (matches && lengthMatches &&
                    ((outcome === 'bust' && bust) || (outcome === 'checkout' && finished) ||
                    (outcome === 'scored' && !bust && !finished && index === 2))) {
                    best = Math.max(best, count);
                } else if (!bust && !finished && index < 2) {
                    best = Math.max(best, search(next, nextTotal, index + 1, count));
                }
                if (best === 3) break;
            }
            return best;
        };
        return Math.max(0, search(start, 0, 0, 0));
    }

    static possibleCheckoutDartCounts(points, attempts) {
        const routes = CheckoutEngine.getAllValidCheckouts(points, 3);
        return [1, 2, 3].filter(count => routes.some(route => route.length === count) &&
            (attempts === null ||
                X01Game.possibleCheckoutAttempts(points, 'checkout', points, [], count) >= attempts));
    }

    completeManualCheckoutAttempts(pending, attempts) {
        const counts = X01Game.possibleCheckoutDartCounts(pending.points, attempts);
        if (!counts.length) return;
        if (counts.length === 1) {
            this.pendingCheckout = null;
            this.completePreparedVisit({ ...pending, dartsUsed: counts[0] }, attempts);
        } else {
            this.pendingCheckout = { ...pending, stage: 'darts', attempts };
            this.renderInput();
            this.persistCheckpoint();
        }
    }

    prepareVisit(points, outcome, remaining, message) {
        const manual = this.inputMode === 'manual';
        const knownDarts = manual ? [] : this.keyboardDarts.filter(Boolean);
        knownDarts.complete = !manual && points !== null;
        const pending = {
            stage: 'attempts',
            points, outcome, remaining, message, dartsUsed: null, maxAttempts: 0,
            visitId: Statistics.newGameId(),
            ...(manual && outcome === 'checkout' ? { countMode: 'attempts-first' } : {})
        };
        pending.maxAttempts = X01Game.possibleCheckoutAttempts(
            this.players[this.currentPlayerIndex].remaining, outcome, points, knownDarts);
        if (pending.maxAttempts === 0) {
            this.completePreparedVisit(pending, null);
            return;
        }
        if (outcome === 'checkout' && pending.maxAttempts === 1) {
            if (pending.countMode === 'attempts-first') this.completeManualCheckoutAttempts(pending, 1);
            else this.completePreparedVisit(pending, 1);
            return;
        }
        this.pendingCheckout = pending;
        this.setStatus(outcome === 'bust' ? 'Bust. Je score blijft staan.' : '');
        this.renderInput();
        this.persistCheckpoint();
    }

    renderCheckoutQuestion() {
        const pending = this.pendingCheckout;
        const isDarts = pending.stage === 'darts';
        document.getElementById('x01CheckoutQuestionText').textContent = isDarts
            ? 'Hoeveel pijlen gebruikte je in totaal deze beurt, inclusief voorbereiding?'
            : 'Hoeveel pijlen gooide je op een finishdubbel (inclusief bullseye)?';
        const routes = isDarts ? CheckoutEngine.getAllValidCheckouts(pending.points, 3) : [];
        const counts = isDarts && pending.countMode === 'attempts-first'
            ? X01Game.possibleCheckoutDartCounts(pending.points, pending.attempts) : null;
        document.querySelectorAll('[data-checkout-answer]').forEach(button => {
            const value = button.dataset.checkoutAnswer;
            const number = Number(value);
            button.hidden = value !== 'skip' && (isDarts
                ? number === 0 || (counts ? !counts.includes(number) : !routes.some(route => route.length === number))
                : number > pending.maxAttempts || (pending.outcome === 'checkout' && number === 0));
        });
    }

    answerCheckoutQuestion(answer) {
        const pending = this.pendingCheckout;
        if (!pending) return;
        const value = answer === 'skip' ? null : Number(answer);
        if (value !== null && (!Number.isInteger(value) || value < 0 || value > 3)) return;
        if (pending.stage === 'darts') {
            if (pending.countMode === 'attempts-first') {
                if (value !== null && !X01Game.possibleCheckoutDartCounts(pending.points, pending.attempts).includes(value)) return;
                this.pendingCheckout = null;
                this.completePreparedVisit({ ...pending, dartsUsed: value }, pending.attempts);
                return;
            }
            if (value !== null && !CheckoutEngine.getAllValidCheckouts(pending.points, 3)
                .some(route => route.length === value)) return;
            const knownDarts = [];
            const maxAttempts = X01Game.possibleCheckoutAttempts(pending.points, 'checkout',
                pending.points, knownDarts, value);
            this.pendingCheckout = { ...pending, stage: 'attempts', dartsUsed: value, maxAttempts };
            this.renderInput();
            this.persistCheckpoint();
            return;
        }
        if (value !== null && (value > pending.maxAttempts || (pending.outcome === 'checkout' && value === 0))) return;
        if (pending.countMode === 'attempts-first') {
            this.completeManualCheckoutAttempts(pending, value);
            return;
        }
        this.pendingCheckout = null;
        this.completePreparedVisit(pending, value);
    }

    completePreparedVisit(pending, attempts) {
        const checkout = {
            opportunity: pending.maxAttempts > 0,
            attempts,
            dartsUsed: pending.dartsUsed,
            visitId: pending.visitId
        };
        if (pending.outcome === 'checkout') this.finishLeg(pending.points, null, checkout);
        else this.endTurn(pending.points, pending.outcome === 'bust', pending.remaining, pending.message, null, checkout);
    }

    recordCareerVisit(points, outcome, checkout, botDartsUsed) {
        if (!this.careerMatch) return;
        const player = this.players[this.currentPlayerIndex];
        if (!player.careerStats) player.careerStats = { points: 0, darts: 0, complete: false };
        const stats = player.careerStats;
        const darts = player.kind === 'ai' ? botDartsUsed
            : this.inputMode !== 'manual' && points !== null ? this.evaluateKeyboardDarts().dartsUsed
                : checkout && checkout.dartsUsed;
        if (!Number.isInteger(darts) || darts < 1 || darts > 3 || (points === null && outcome !== 'bust')) {
            stats.complete = false;
            return;
        }
        stats.darts += darts;
        if (outcome !== 'bust') stats.points += points;
    }

    endTurn(points, isBust, remaining, message, botDarts = null, checkout = null, botDartsUsed = null) {
        const player = this.players[this.currentPlayerIndex];
        this.recordCareerVisit(points, isBust ? 'bust' : 'scored', checkout, botDartsUsed);
        this.recordVisit(points, isBust ? 'bust' : 'scored', isBust ? player.remaining : remaining, checkout);
        player.lastVisit = botDarts
            ? `${botDarts} · ${isBust ? 'BUST' : `${points} punten`}`
            : isBust ? (points === null ? 'BUST' : `BUST (${points})`) : `${points} punten`;
        if (!isBust) player.remaining = remaining;

        this.resetVisitInput();
        this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;
        this.setInputMode(this.players[this.currentPlayerIndex].inputMode || 'manual');
        this.statusMessage = message;
        this.statusType = isBust ? 'error' : '';
        this.renderMatch();
        Caller.score(isBust ? 0 : points);
        const sessionId = this.statisticsGameId;
        const generation = this.opponentGeneration;
        this.persistCheckpoint().then(saved => {
            if (saved && sessionId === this.statisticsGameId && generation === this.opponentGeneration) {
                this.scheduleOpponentTurn();
            }
        });
    }

    finishLeg(points, botDarts = null, checkout = null, botDartsUsed = null) {
        const player = this.players[this.currentPlayerIndex];
        this.recordCareerVisit(points, 'checkout', checkout, botDartsUsed);
        this.recordVisit(points, 'checkout', 0, checkout);
        player.remaining = 0;
        player.lastVisit = `${botDarts ? `${botDarts} · ` : ''}${points} punten · finish`;
        player.legs++;
        this.legFinished = true;

        const legScore = this.players.map(p => p.legs).join('-');
        if (player.legs >= this.legsToWinSet) {
            player.sets++;
            if (player.sets >= this.setsToWinMatch) {
                this.finished = true;
                const finalScore = this.format.sets > 1
                    ? `${this.players.map(p => p.sets).join('-')} in sets`
                    : `${legScore} in legs`;
                this.statusMessage = `${player.name} wint de wedstrijd (${finalScore})!`;
            } else {
                this.statusMessage = `${player.name} wint set ${this.setNumber} met ${legScore}. Stand in sets: ${this.players.map(p => p.sets).join('-')}.`;
                this.setWon = true;
                this.players.forEach(p => { p.legs = 0; });
            }
        } else {
            this.statusMessage = `${player.name} wint leg ${this.legNumber}. Stand in legs: ${legScore}.`;
        }

        this.statusType = 'success';
        this.resetVisitInput();
        this.renderMatch();
        Caller.score(points, this.finished);
        this.completionWrite = this.persistCompletedLeg(player);
        this.persistCheckpoint();
    }

    recordVisit(points, outcome, scoreAfter, checkout = null) {
        const player = this.players[this.currentPlayerIndex];
        if (player.kind === 'ai' || player.kind === 'ghost') return;
        const keyboard = this.inputMode !== 'manual';
        const dartsUsed = keyboard ? this.evaluateKeyboardDarts().dartsUsed : 0;
        Statistics.recordVisit({
            gameId: this.statisticsGameId, sessionId: this.statisticsGameId, playerId: player.playerId,
            game: 'x01', player: player.name,
            playerIndex: this.currentPlayerIndex, startingScore: this.startingScore,
            set: this.setNumber, leg: this.legNumber, target: null,
            detail: keyboard ? (points === null ? 'partial' : 'darts') : 'visit', visitPoints: points,
            scoreBefore: player.remaining, scoreAfter, outcome,
            ...(checkout ? {
                id: checkout.visitId,
                checkoutOpportunity: checkout.opportunity,
                checkoutAttempts: checkout.attempts,
                ...(checkout.dartsUsed !== null ? { dartsThrown: checkout.dartsUsed } : {})
            } : {}),
            darts: keyboard ? this.keyboardDarts.slice(0, dartsUsed).map((dart, index) => ({
                position: index + 1, label: dart.label, points: dart.points,
                isDouble: dart.isDouble, onTarget: null,
                ...(dart.coordinates ? { coordinates: dart.coordinates } : {})
            })) : []
        });
    }

    async leave() {
        if (!this.statisticsGameId || this.finished) {
            this.cancelOpponentTurn();
            if (this.careerMatch) {
                await this.completionWrite;
                await dartLabCareerController.open(this.careerMatch.playerId);
            } else {
                this.showScreen('gameSelectionScreen');
            }
            return;
        }
        if (!confirm('Deze X01-wedstrijd afbreken en teruggaan?')) return;
        this.cancelOpponentTurn();
        try {
            const event = await dartLabStore.finishSession(
                this.statisticsGameId, 'abandoned', [], 'game.abandoned'
            );
            if (event) await dartLabEvents.dispatchPersisted(event);
            await refreshActiveSessions();
            if (this.careerMatch) await dartLabCareerController.open(this.careerMatch.playerId);
            else this.showScreen('gameSelectionScreen');
        } catch (error) {
            console.error('X01-sessie kon niet als afgebroken worden opgeslagen:', error);
            showToast('De wedstrijd kon niet als afgebroken worden opgeslagen.', 'error');
            this.scheduleOpponentTurn();
        }
    }

    describeTally(player) {
        return this.format.sets > 1
            ? `Sets ${player.sets} · Legs ${player.legs}`
            : `Legs ${player.legs}`;
    }

    describeProgress() {
        return this.format.sets > 1
            ? `Set ${this.setNumber} · Leg ${this.legNumber}`
            : `Leg ${this.legNumber}`;
    }

    setStatus(message, type = '') {
        this.statusMessage = message;
        this.statusType = type;
        const status = document.getElementById('x01Status');
        status.textContent = message;
        status.classList.remove('error', 'success', 'warning');
        if (type) status.classList.add(type);
    }

    renderMatch() {
        this.players.forEach((player, index) => {
            document.getElementById(`x01PlayerNameDisplay${index}`).textContent = player.name;
            document.getElementById(`x01PlayerTally${index}`).textContent = this.describeTally(player);
            document.getElementById(`x01PlayerScore${index}`).textContent = player.remaining;
            if (player.kind === 'ghost') {
                document.getElementById(`x01Checkout${index}`).textContent = '';
            } else {
                this.renderCheckout(index, player.remaining);
            }
            const visit = document.getElementById(`x01PlayerVisit${index}`);
            visit.textContent = player.lastVisit || '';
            visit.hidden = !player.lastVisit;
            document.getElementById(`x01PlayerCard${index}`).classList.toggle(
                'active',
                !this.finished && !this.legFinished && index === this.currentPlayerIndex
            );
        });

        document.getElementById('x01MatchProgress').textContent = this.describeProgress();
        document.getElementById('x01Status').textContent = this.statusMessage;
        const status = document.getElementById('x01Status');
        status.classList.remove('error', 'success', 'warning');
        if (this.statusType) status.classList.add(this.statusType);

        document.getElementById('x01InputPanel').hidden = this.finished || this.legFinished || this.isOpponentTurn;
        document.getElementById('x01NextLeg').classList.toggle('hidden', !this.legFinished || this.finished);
        document.getElementById('x01NewGame').classList.toggle('hidden', !this.finished);
        document.getElementById('x01NewGame').setAttribute('aria-label',
            this.careerMatch ? 'Terug naar carrière' : 'Nieuw X01 spel');
        document.getElementById('x01NewGame').textContent = this.careerMatch ? '↩' : '↻';
        this.renderInput();
    }

    renderCheckout(index, score) {
        const route = score >= 2 && score <= 170 ? CheckoutEngine.getRecommendedCheckout(score, 3) : null;
        document.getElementById(`x01Checkout${index}`).textContent = route ? route.map(dart => dart.label).join(' → ') : '';
    }
}

window.X01Game = X01Game;
