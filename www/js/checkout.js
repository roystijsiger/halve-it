class CheckoutTrainer {
    constructor() {
        this.correctCount = 0;
        this.questionCount = 0;
        this.streak = 0;
        this.currentQuestion = null;
        this.answered = false;
        this.dartsPerCheckout = 2;
        this.route = [];
    }

    init() {
        document.getElementById('checkoutTrainerBtn').addEventListener('click', () => this.open());
        document.getElementById('checkoutBackBtn').addEventListener('click', () => this.showScreen('gameSelectionScreen'));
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
            });
        });
        document.getElementById('checkoutClearBtn').addEventListener('click', () => {
            if (this.answered) return;
            this.route.pop();
            this.renderRoute();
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
        if (!this.currentQuestion) this.nextQuestion(true);
        else Caller.start(this.currentQuestion.score);
    }

    showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(screen => screen.classList.remove('active'));
        document.getElementById(screenId).classList.add('active');
    }

    nextQuestion(starting = false) {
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

    answer() {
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
            const recovery = CheckoutEngine.getRecoveryOptions(score, this.dartsPerCheckout, `S${first.number}`);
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
