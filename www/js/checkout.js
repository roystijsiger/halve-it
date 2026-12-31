class CheckoutTrainer {
    constructor() {
        this.correctCount = 0;
        this.questionCount = 0;
        this.streak = 0;
        this.currentQuestion = null;
        this.answered = false;
        this.dartsPerCheckout = 2;
        this.route = [];
        this.sessionId = null;
        this.player = null;
        this.checkpointWrite = Promise.resolve();
    }

    init() {
        document.getElementById('checkoutTrainerBtn').addEventListener('click', () => this.open());
        document.getElementById('checkoutBackBtn').addEventListener('click', () => this.leave());
        document.getElementById('checkoutStartBtn').addEventListener('click', () => this.startTraining());
        PlayerNames.renderField(document.getElementById('checkoutPlayerField'), 'checkoutPlayer', 1);
        document.getElementById('checkoutNextBtn').addEventListener('click', () => this.nextQuestion());
        document.getElementById('checkoutAnswerForm').addEventListener('submit', event => {
            event.preventDefault();
            this.answer();
        });
        DartKeyboard.build({ singles: 'checkoutSingles', doubles: 'checkoutDoubles', triples: 'checkoutTriples' }, 'data-checkout-dart');
        document.querySelectorAll('[data-checkout-dart]').forEach(button => {
            button.addEventListener('click', () => {
                if (this.answered || this.route.length >= this.dartsPerCheckout) return;
                this.route.push(CheckoutEngine.getDart(button.dataset.label));
                this.renderRoute();
                this.persistCheckpoint();
            });
        });
        document.getElementById('checkoutClearBtn').addEventListener('click', () => {
            if (this.answered) return;
            this.route.pop();
            this.renderRoute();
            this.persistCheckpoint();
        });
        for (const darts of [1, 2, 3]) {
            document.getElementById(`checkoutMode${darts}`).addEventListener('click', () => this.setDartsPerCheckout(darts));
        }
    }

    setDartsPerCheckout(darts) {
        if (![1, 2, 3].includes(darts)) throw new RangeError('De checkoutmodus moet 1, 2 of 3 darts gebruiken.');
        if (this.dartsPerCheckout === darts) return;
        this.dartsPerCheckout = darts;
        for (const mode of [1, 2, 3]) {
            const button = document.getElementById(`checkoutMode${mode}`);
            button.classList.toggle('active', mode === darts);
            button.setAttribute('aria-pressed', String(mode === darts));
        }
        document.getElementById('checkoutDartsLabel').textContent = `MAX. ${darts} DART${darts === 1 ? '' : 'S'}`;
        this.nextQuestion();
    }

    open() {
        this.showScreen('checkoutTrainerScreen');
        document.getElementById('checkoutTrainerSetup').hidden = false;
        document.getElementById('checkoutTrainerGame').hidden = true;
    }

    async startTraining() {
        try {
            const name = PlayerNames.readField('checkoutPlayer', 1);
            const [player] = await PlayerNames.saveAll([name]);
            const started = await dartLabStore.startSession('checkout-trainer', {
                dartsPerCheckout: this.dartsPerCheckout
            }, [player]);
            this.player = player;
            this.sessionId = started.session.id;
            this.correctCount = 0;
            this.questionCount = 0;
            this.streak = 0;
            await dartLabEvents.dispatchPersisted(started.event);
            document.getElementById('checkoutTrainerSetup').hidden = true;
            document.getElementById('checkoutTrainerGame').hidden = false;
            await this.nextQuestion(true);
        } catch (error) {
            console.error('Checkout Trainer kon niet worden gestart:', error);
            showToast('De training kon niet worden opgeslagen en is niet gestart.', 'error');
        }
    }

    checkpointState() {
        return {
            player: this.player,
            correctCount: this.correctCount,
            questionCount: this.questionCount,
            streak: this.streak,
            currentQuestion: this.currentQuestion,
            answered: this.answered,
            dartsPerCheckout: this.dartsPerCheckout,
            route: this.route
        };
    }

    persistCheckpoint() {
        if (!dartLabStore || !this.sessionId || !this.currentQuestion) return Promise.resolve(false);
        const sessionId = this.sessionId;
        const state = this.checkpointState();
        this.checkpointWrite = this.checkpointWrite.catch(() => false)
            .then(() => dartLabStore.saveCheckpoint(sessionId, 'checkout-trainer', state))
            .catch(error => {
                console.error('Checkout Trainer-status kon niet worden opgeslagen:', error);
                showToast('De trainingsstatus kon niet worden opgeslagen.', 'error');
                return false;
            });
        return this.checkpointWrite;
    }

    resume(session, checkpoint) {
        const state = checkpoint.state;
        if (!state || !state.player || !Number.isInteger(state.correctCount) ||
            !Number.isInteger(state.questionCount) || !Number.isInteger(state.streak) ||
            !state.currentQuestion || !Number.isInteger(state.currentQuestion.score) ||
            ![1, 2, 3].includes(state.dartsPerCheckout) || !Array.isArray(state.route) ||
            !CheckoutEngine.isCheckable(state.currentQuestion.score, state.dartsPerCheckout) ||
            state.route.length > state.dartsPerCheckout ||
            !state.route.every(dart => dart && typeof dart.label === 'string' &&
                CheckoutEngine.getDart(dart.label))) {
            throw new Error('De opgeslagen Checkout Trainer-status is ongeldig.');
        }
        this.player = state.player;
        this.correctCount = state.correctCount;
        this.questionCount = state.questionCount;
        this.streak = state.streak;
        this.currentQuestion = state.currentQuestion;
        this.answered = state.answered === true;
        this.dartsPerCheckout = state.dartsPerCheckout;
        this.route = [];
        this.sessionId = session.id;
        this.checkpointWrite = Promise.resolve();
        for (const darts of [1, 2, 3]) {
            const button = document.getElementById(`checkoutMode${darts}`);
            button.classList.toggle('active', darts === this.dartsPerCheckout);
            button.setAttribute('aria-pressed', String(darts === this.dartsPerCheckout));
        }
        document.getElementById('checkoutDartsLabel').textContent =
            `MAX. ${this.dartsPerCheckout} DART${this.dartsPerCheckout === 1 ? '' : 'S'}`;
        document.getElementById('checkoutTrainerSetup').hidden = true;
        document.getElementById('checkoutTrainerGame').hidden = false;
        this.showScreen('checkoutTrainerScreen');
        this.renderQuestion();
        this.route = state.route.map(dart => CheckoutEngine.getDart(dart.label));
        this.renderRoute();
        this.updateStats();
        if (this.answered) {
            const evaluation = CheckoutEngine.evaluateCheckout(
                this.currentQuestion.score, this.dartsPerCheckout, this.route
            );
            this.renderAnswered(
                evaluation,
                CheckoutEngine.getRecommendedCheckout(this.currentQuestion.score, this.dartsPerCheckout),
                CheckoutEngine.getAlternativeCheckouts(this.currentQuestion.score, this.dartsPerCheckout)
            );
        }
    }

    async leave() {
        if (this.sessionId) {
            const sessionId = this.sessionId;
            const status = this.questionCount > 0 ? 'completed' : 'abandoned';
            const result = [{
                playerId: this.player ? this.player.id : null,
                name: this.player ? this.player.displayName : null,
                rank: null,
                won: null,
                score: this.correctCount,
                correctCount: this.correctCount,
                questionCount: this.questionCount,
                dartsPerCheckout: this.dartsPerCheckout,
                bestStreak: this.streak
            }];
            try {
                const event = await dartLabStore.finishSession(
                    sessionId,
                    status,
                    result,
                    status === 'completed' ? 'training.completed' : 'game.abandoned'
                );
                if (event) await dartLabEvents.dispatchPersisted(event);
                this.sessionId = null;
            } catch (error) {
                console.error('Checkout Trainer-resultaat kon niet worden opgeslagen:', error);
                showToast('De training kon niet worden opgeslagen.', 'error');
                return;
            }
        }
        this.currentQuestion = null;
        this.showScreen('gameSelectionScreen');
        await refreshActiveSessions();
    }

    showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(screen => screen.classList.remove('active'));
        document.getElementById(screenId).classList.add('active');
    }

    async nextQuestion(starting = false) {
        const scores = [];
        for (let score = 2; score <= 170; score++) {
            if (CheckoutEngine.isCheckable(score, this.dartsPerCheckout)) scores.push(score);
        }
        const score = scores[Math.floor(Math.random() * scores.length)];
        this.currentQuestion = { score };
        this.answered = false;
        this.renderQuestion();
        this.updateStats();
        if (starting) Caller.start(score);
        else Caller.score(score);
        await this.persistCheckpoint();
    }

    renderQuestion() {
        document.getElementById('checkoutScore').textContent = this.currentQuestion.score;
        const input = document.getElementById('checkoutRouteInput');
        this.route = [];
        this.renderRoute();
        input.disabled = false;
        document.getElementById('checkoutSubmitBtn').disabled = false;
        document.getElementById('checkoutSubmitBtn').hidden = false;
        document.getElementById('checkoutKeyboard').hidden = false;
        document.getElementById('checkoutClearBtn').hidden = false;
        this.clearInputError();
        const feedback = document.getElementById('checkoutFeedback');
        feedback.classList.add('hidden');
        feedback.classList.remove('correct', 'incorrect');
        document.getElementById('checkoutNextBtn').classList.add('hidden');
    }

    renderRoute() {
        document.getElementById('checkoutRouteInput').value = this.route.map(dart => dart.label).join(' → ');
        document.querySelectorAll('[data-checkout-dart]').forEach(button => {
            button.disabled = this.route.length >= this.dartsPerCheckout;
        });
        document.getElementById('checkoutClearBtn').disabled = !this.route.length;
        this.clearInputError();
    }

    clearInputError() {
        document.getElementById('checkoutRouteInput').setAttribute('aria-invalid', 'false');
        const error = document.getElementById('checkoutInputError');
        error.textContent = '';
        error.classList.add('hidden');
    }

    async answer() {
        if (this.answered) return;
        const input = document.getElementById('checkoutRouteInput');
        if (!this.route.length) {
            input.setAttribute('aria-invalid', 'true');
            const error = document.getElementById('checkoutInputError');
            error.textContent = 'Kies ten minste één pijl.';
            error.classList.remove('hidden');
            input.focus();
            return;
        }

        const score = this.currentQuestion.score;
        const evaluation = CheckoutEngine.evaluateCheckout(score, this.dartsPerCheckout, this.route);
        const recommended = CheckoutEngine.getRecommendedCheckout(score, this.dartsPerCheckout);
        const alternatives = CheckoutEngine.getAlternativeCheckouts(score, this.dartsPerCheckout);
        const correct = evaluation.classification === 'PREFERRED' || evaluation.classification === 'ALTERNATIVE';
        this.answered = true;
        this.questionCount++;
        this.streak = correct ? this.streak + 1 : 0;
        if (correct) this.correctCount++;
        this.renderAnswered(evaluation, recommended, alternatives);
        await this.persistCheckpoint();
    }

    renderAnswered(evaluation, recommended, alternatives) {
        const correct = evaluation.classification === 'PREFERRED' || evaluation.classification === 'ALTERNATIVE';
        const input = document.getElementById('checkoutRouteInput');
        input.disabled = true;
        document.getElementById('checkoutKeyboard').hidden = true;
        document.getElementById('checkoutClearBtn').hidden = true;
        document.getElementById('checkoutSubmitBtn').hidden = true;
        const feedback = document.getElementById('checkoutFeedback');
        feedback.classList.add(correct ? 'correct' : 'incorrect');
        const titles = { PREFERRED: 'Aanbevolen route', ALTERNATIVE: 'Goed alternatief', RISKY: 'Geldig, maar riskant', INVALID: 'Deze route werkt niet' };
        document.getElementById('checkoutFeedbackTitle').textContent = titles[evaluation.classification];
        document.getElementById('checkoutFeedbackReason').textContent = evaluation.reason;
        document.getElementById('checkoutInsightRoute').textContent = CheckoutEngine.formatRoute(recommended);
        document.getElementById('checkoutInsightWhy').textContent = alternatives.length
            ? `Alternatief: ${CheckoutEngine.formatRoute(alternatives[0])}` : '';
        let recoveryText = '';
        const first = recommended[0];
        if (first.segment === 'triple' && this.dartsPerCheckout > 1) {
            const recovery = CheckoutEngine.getRecoveryOptions(
                this.currentQuestion.score, this.dartsPerCheckout, `S${first.number}`
            );
            recoveryText = recovery.route
                ? `Bij S${first.number}: ${recovery.remaining} over, ${CheckoutEngine.formatRoute(recovery.route)}.`
                : `Bij S${first.number} is geen finish meer mogelijk met de overgebleven pijlen.`;
        }
        document.getElementById('checkoutFallback').textContent = recoveryText;
        feedback.classList.remove('hidden');
        this.updateStats();
        document.getElementById('checkoutNextBtn').classList.remove('hidden');
    }

    updateStats() {
        document.getElementById('checkoutCorrectCount').textContent = this.correctCount;
        document.getElementById('checkoutQuestionCount').textContent = this.questionCount;
        document.getElementById('checkoutStreak').textContent = this.streak;
    }
}

window.CheckoutTrainer = CheckoutTrainer;
