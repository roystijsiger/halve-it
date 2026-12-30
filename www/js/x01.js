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
        this.keyboardDarts = [null, null, null];
        this.activeDartIndex = 0;
        this.statusMessage = '';
        this.statusType = '';
        this.statisticsGameId = null;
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

    init() {
        document.getElementById('x01Btn').addEventListener('click', () => this.open());
        document.getElementById('x01BackBtn').addEventListener('click', () => this.showScreen('gameSelectionScreen'));
        document.getElementById('x01SetupForm').addEventListener('submit', event => {
            event.preventDefault();
            this.start();
        });
        document.getElementById('x01FormatFirstTo').addEventListener('click', () => this.setFormatMode('firstTo'));
        document.getElementById('x01FormatBestOf').addEventListener('click', () => this.setFormatMode('bestOf'));
        document.getElementById('x01Legs').addEventListener('change', () => this.updateFormatSummary());
        document.getElementById('x01Sets').addEventListener('change', () => this.updateFormatSummary());
        document.getElementById('x01ManualMode').addEventListener('click', () => this.selectInputMode('manual'));
        document.getElementById('x01KeyboardMode').addEventListener('click', () => this.selectInputMode('keyboard'));
        document.getElementById('x01DartboardMode').addEventListener('click', () => this.selectInputMode('dartboard'));
        document.getElementById('x01Submit').addEventListener('click', () => this.submitVisit());
        document.getElementById('x01Clear').addEventListener('click', () => this.clearLast());
        document.getElementById('x01ManualFinishYes').addEventListener('click', () => this.confirmManualFinish(true));
        document.getElementById('x01ManualFinishNo').addEventListener('click', () => this.confirmManualFinish(false));
        document.getElementById('x01NextLeg').addEventListener('click', () => this.startLeg());
        document.getElementById('x01NewGame').addEventListener('click', () => this.open());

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
        this.renderPlayerFields();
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

    start() {
        const startScore = Number(document.getElementById('x01StartScore').value);
        if (startScore !== 301 && startScore !== 501) {
            throw new RangeError('X01 startscore moet 301 of 501 zijn.');
        }

        const playerNames = [1, 2].map(index => PlayerNames.readField('x01Player', index));
        PlayerNames.saveAll(playerNames);

        this.format = this.readFormat();
        this.legsToWinSet = X01Game.winsNeeded(this.format.mode, this.format.legs);
        this.setsToWinMatch = X01Game.winsNeeded(this.format.mode, this.format.sets);

        this.startingScore = startScore;
        this.statisticsGameId = Statistics.newGameId();
        this.players = playerNames.map(name => ({
            name,
            remaining: startScore,
            lastVisit: null,
            legs: 0,
            sets: 0,
            inputMode: PlayerNames.getInputMode(name, 'x01') || 'manual'
        }));
        this.legStarterIndex = 1;
        this.legNumber = 0;
        this.setNumber = 1;
        this.setWon = false;
        this.finished = false;
        this.legFinished = false;
        this.resetVisitInput();
        this.statusMessage = '';
        this.statusType = '';

        document.getElementById('x01MatchFormat').textContent =
            `${startScore} · ${X01Game.describeMatchFormat(this.format)}`;
        document.getElementById('x01Screen').classList.add('match-active');
        document.getElementById('x01Setup').classList.add('hidden');
        document.getElementById('x01Match').classList.remove('hidden');
        this.startLeg();
        window.scrollTo(0, 0);
    }

    startLeg() {
        if (this.finished) return;

        if (this.setWon) {
            this.setNumber++;
            this.legNumber = 0;
            this.setWon = false;
        }
        this.legNumber++;
        this.legStarterIndex = (this.legStarterIndex + 1) % this.players.length;
        this.currentPlayerIndex = this.legStarterIndex;
        this.legFinished = false;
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
    }

    get isLocked() {
        return this.finished || this.legFinished;
    }

    // Wist de huidige beurt en sluit een open finish-bevestiging.
    resetVisitInput() {
        this.manualScore = '';
        this.pendingManualScore = null;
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
    }

    submitVisit() {
        if (this.inputMode === 'manual') this.submitManualScore();
        else this.submitKeyboardVisit();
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
            this.endTurn(score, true, player.remaining, `Bust: ${score} punten is te hoog of laat 1 over. De score blijft ${player.remaining}.`);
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
            return;
        }

        this.endTurn(score, false, remaining, `${player.name} gooit ${score}. Nog ${remaining}.`);
    }

    confirmManualFinish(isDouble) {
        if (this.pendingManualScore === null) return;

        const score = this.pendingManualScore;
        const player = this.players[this.currentPlayerIndex];
        this.pendingManualScore = null;
        document.getElementById('x01ManualFinishConfirm').hidden = true;
        document.getElementById('x01ManualMode').disabled = false;
        document.getElementById('x01KeyboardMode').disabled = false;
        document.getElementById('x01DartboardMode').disabled = false;

        if (isDouble) {
            this.finishLeg(score);
        } else {
            this.endTurn(score, true, player.remaining, 'Geen dubbel als laatste pijl: bust. Je score blijft staan.');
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
        this.activeDartIndex = result.type === 'continue'
            ? this.keyboardDarts.findIndex(dart => dart === null)
            : -1;
        this.setStatus(result.type === 'bust'
            ? 'Bust — verwerk de worp of wis de laatste dart.'
            : result.type === 'checkout' ? 'Checkout! Verwerk de worp om de leg af te sluiten.' : '',
        result.type === 'bust' ? 'error' : result.type === 'checkout' ? 'success' : '');
        this.renderInput();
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
        const pending = this.pendingManualScore !== null;
        const hasPlayers = this.players.length > 0;
        const result = hasPlayers && !isManual
            ? this.evaluateKeyboardDarts()
            : { type: 'continue', dartsUsed: 0 };
        const terminal = result.type === 'bust' || result.type === 'checkout';
        const keysLocked = this.isLocked || this.activeDartIndex === -1;

        document.getElementById('x01Slots').hidden = isManual;
        document.getElementById('x01ManualNumber').hidden = !isManual;
        document.getElementById('x01ManualEntry').hidden = !isManual || pending;
        document.getElementById('x01KeyboardEntry').hidden = this.inputMode !== 'keyboard';
        document.getElementById('x01DartboardEntry').hidden = this.inputMode !== 'dartboard';
        document.getElementById('x01InputFooter').hidden = pending;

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
            this.endTurn(result.points, true, this.players[this.currentPlayerIndex].remaining, 'Bust. Je score blijft staan.');
        } else if (result.type === 'checkout') {
            this.finishLeg(result.points);
        } else if (result.dartsUsed < 3) {
            this.setStatus('Vul alle 3 darts in, tenzij je al checkout of bust bent.', 'error');
        } else {
            this.endTurn(result.points, false, result.remaining, `Je gooit ${result.points}. Nog ${result.remaining}.`);
        }
    }

    endTurn(points, isBust, remaining, message) {
        const player = this.players[this.currentPlayerIndex];
        this.recordVisit(points, isBust ? 'bust' : 'scored', isBust ? player.remaining : remaining);
        player.lastVisit = isBust ? `BUST (${points})` : `${points} punten`;
        if (!isBust) player.remaining = remaining;

        this.resetVisitInput();
        this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;
        this.setInputMode(this.players[this.currentPlayerIndex].inputMode || 'manual');
        this.statusMessage = message;
        this.statusType = isBust ? 'error' : '';
        this.renderMatch();
        Caller.score(isBust ? 0 : points);
    }

    finishLeg(points) {
        const player = this.players[this.currentPlayerIndex];
        this.recordVisit(points, 'checkout', 0);
        player.remaining = 0;
        player.lastVisit = `${points} punten · finish`;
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
    }

    recordVisit(points, outcome, scoreAfter) {
        const player = this.players[this.currentPlayerIndex];
        const keyboard = this.inputMode !== 'manual';
        const dartsUsed = keyboard ? this.evaluateKeyboardDarts().dartsUsed : 0;
        Statistics.recordVisit({
            gameId: this.statisticsGameId, game: 'x01', player: player.name,
            playerIndex: this.currentPlayerIndex, startingScore: this.startingScore,
            set: this.setNumber, leg: this.legNumber, target: null,
            detail: keyboard ? 'darts' : 'visit', visitPoints: points,
            scoreBefore: player.remaining, scoreAfter, outcome,
            darts: keyboard ? this.keyboardDarts.slice(0, dartsUsed).map((dart, index) => ({
                position: index + 1, label: dart.label, points: dart.points,
                isDouble: dart.isDouble, onTarget: null,
                ...(dart.coordinates ? { coordinates: dart.coordinates } : {})
            })) : []
        });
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
            this.renderCheckout(index, player.remaining);
            const visit = document.getElementById(`x01PlayerVisit${index}`);
            visit.textContent = player.lastVisit || '';
            visit.hidden = !player.lastVisit;
            document.getElementById(`x01PlayerCard${index}`).classList.toggle(
                'active',
                !this.isLocked && index === this.currentPlayerIndex
            );
        });

        document.getElementById('x01MatchProgress').textContent = this.describeProgress();
        document.getElementById('x01Status').textContent = this.statusMessage;
        const status = document.getElementById('x01Status');
        status.classList.remove('error', 'success', 'warning');
        if (this.statusType) status.classList.add(this.statusType);

        document.getElementById('x01InputPanel').hidden = this.isLocked;
        document.getElementById('x01NextLeg').classList.toggle('hidden', !this.legFinished || this.finished);
        document.getElementById('x01NewGame').classList.toggle('hidden', !this.finished);
        this.renderInput();
    }

    renderCheckout(index, score) {
        const route = score >= 2 && score <= 170 ? CheckoutEngine.getRecommendedCheckout(score, 3) : null;
        document.getElementById(`x01Checkout${index}`).textContent = route ? route.map(dart => dart.label).join(' → ') : '';
    }
}

window.X01Game = X01Game;
