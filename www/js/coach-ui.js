class DartLabCoachController {
    constructor(store) {
        this.store = store;
        this.player = null;
        this.report = null;
        this.request = 0;
    }

    init() {
        ['homeCoachBtn', 'trainingCoachBtn', 'profileCoachBtn'].forEach(id =>
            document.getElementById(id).addEventListener('click', () => this.open()));
        document.getElementById('coachBackBtn').addEventListener('click', () => showScreen('gameSelectionScreen'));
        document.getElementById('coachContent').addEventListener('click', event => {
            const button = event.target.closest('button[data-coach-action]');
            if (!button) return;
            if (button.dataset.coachAction === 'heatmap') {
                showStatistics();
                const playerSelect = document.getElementById('statisticsPlayer');
                playerSelect.value = this.player.id;
                if (playerSelect.value !== this.player.id) {
                    closeStatistics();
                    showToast('De speler kon niet voor de heatmap worden geselecteerd.', 'error');
                    return;
                }
                document.getElementById('statisticsGame').value = '';
                renderStatistics();
            } else if (button.dataset.coachAction === 'launch') {
                this.launch(button.dataset.game).catch(error => {
                    console.error('Coachtraining kon niet worden geopend:', error);
                    showToast(error.message || 'Coachtraining kon niet worden geopend.', 'error');
                });
            }
        });
    }

    async open() {
        const playerId = dartLabGamificationUI.activePlayerId;
        if (!playerId) {
            showToast('Maak eerst een spelersprofiel en selecteer het op het startscherm.', 'error');
            return;
        }
        const request = ++this.request;
        try {
            const [player, visits, sessions, results, events] = await Promise.all([
                this.store.get('players', playerId), this.store.list('visits'),
                this.store.list('gameSessions'), this.store.list('gameResults'), this.store.list('events')
            ]);
            if (request !== this.request || dartLabGamificationUI.activePlayerId !== playerId) return;
            if (!player || player.kind === 'ai') throw new Error('Dit spelersprofiel bestaat niet meer.');
            this.player = player;
            this.report = DartLabCoach.analyze({ playerId, visits, sessions, results, events });
            this.render();
            showScreen('coachScreen');
            window.scrollTo(0, 0);
        } catch (error) {
            console.error('Persoonlijke coach kon niet worden geladen:', error);
            showToast(error.message || 'Persoonlijke coach kon niet worden geladen.', 'error');
        }
    }

    async launch(gameId) {
        const player = await this.store.get('players', this.player.id);
        if (!player || player.kind === 'ai') throw new Error('Dit spelersprofiel bestaat niet meer.');
        const game = window.DartLabGameCatalog.find(item => item.id === gameId && item.category === 'training');
        if (!game) throw new Error('Deze training is niet beschikbaar.');
        const launch = document.getElementById(game.launchButtonId);
        if (!launch) throw new Error('Deze training kan niet worden geopend.');
        if (gameId === 'checkout-trainer') {
            const field = document.getElementById('checkoutPlayerField');
            field.replaceChildren();
            PlayerNames.renderField(field, 'checkoutPlayer', 1);
        }
        launch.click();
        const prefix = gameId === 'checkout-trainer' ? 'checkoutPlayer' : 'proPlayer';
        const select = document.getElementById(`${prefix}1Select`);
        const input = document.getElementById(`${prefix}1Name`);
        if (select) {
            select.value = player.displayName;
            if (select.value !== player.displayName) throw new Error('De speler kon niet voor deze training worden geselecteerd.');
            select.dispatchEvent(new Event('change'));
        } else if (input) {
            input.value = player.displayName;
        } else {
            throw new Error('Het spelersveld voor deze training ontbreekt.');
        }
    }

    node(tag, text, className = '') {
        const element = document.createElement(tag);
        element.textContent = text;
        if (className) element.className = className;
        return element;
    }

    section(title) {
        const section = this.node('section', '', 'x01-card coach-panel');
        section.appendChild(this.node('h2', title));
        return section;
    }

    launchButton(exercise) {
        const button = this.node('button', `Open ${exercise.name}`, 'btn-secondary');
        button.type = 'button';
        button.dataset.coachAction = 'launch';
        button.dataset.game = exercise.game;
        return button;
    }

    render() {
        const report = this.report;
        const content = document.getElementById('coachContent');
        content.replaceChildren();
        content.appendChild(this.node('p', `Persoonlijke coach voor ${this.player.displayName} · volledig offline`));

        const profile = this.section('Vaardigheidsprofiel');
        profile.appendChild(this.node('p', report.rating === null
            ? 'Vaardigheidsscore: nog onvoldoende bekende X01-pijlen.'
            : `Vaardigheidsscore: ${report.rating}/100 · op basis van ${report.components.map(item => item.name).join(', ')}.`));
        profile.appendChild(this.node('p', report.scoring.value === null
            ? `X01-scoring: ${report.scoring.visits}/10 beurten en ${report.scoring.darts}/30 bekende pijlen in de laatste 90 dagen.`
            : `X01-scoring: ${report.scoring.value.toFixed(1)} per drie pijlen (${report.scoring.visits} beurten, ${report.scoring.darts} bekende pijlen; laatste 90 dagen).`));
        const previous = report.monthly.previous;
        const current = report.monthly.current;
        profile.appendChild(this.node('p', previous.value !== null && current.value !== null
            ? `Vorige maand ${previous.value.toFixed(1)} → deze maand ${current.value.toFixed(1)} per drie pijlen.`
            : 'Maandontwikkeling: nog onvoldoende bekende X01-pijlen in beide maanden.'));
        profile.appendChild(this.node('p', report.consistency
            ? `Consistentie: spreiding ${report.consistency.deviation.toFixed(1)} punten over ${report.consistency.visits} beurten met drie bekende pijlen. Lager betekent gelijkmatiger, niet automatisch beter.`
            : 'Consistentie: minimaal 10 beurten met drie bekende pijlen nodig.'));
        profile.appendChild(this.node('p', 'Indicatie, geen officiële rating: scoring weegt 60, dubbels 25 en routekeuze 15. Ontbrekende onderdelen tellen niet mee; meer gegevens kunnen de score veranderen.', 'coach-note'));
        content.appendChild(profile);

        const insights = this.section('Sterke punten en aandachtspunten');
        const notes = [];
        if (report.scoring.value !== null) notes.push(report.scoring.value >= 50
            ? 'Scoring: je recente gemiddelde ligt op of boven 50.'
            : 'Scoring: werk aan een hoger gemiddelde per drie pijlen.');
        if (report.doubles.rate !== null) notes.push(report.doubles.rate >= 0.30
            ? 'Dubbels: minstens 30% raak in oefeningen met een bekend dubbeldoel.'
            : 'Dubbels: minder dan 30% raak in oefeningen met een bekend dubbeldoel.');
        if (report.routes.rate !== null) notes.push(report.routes.rate >= 0.70
            ? 'Routekeuze: minstens 70% van de antwoorden was aanbevolen of een goed alternatief.'
            : 'Routekeuze: oefen vaker aanbevolen routes en alternatieven.');
        if (!notes.length) notes.push('Nog onvoldoende gegevens voor een betrouwbare sterkte-zwakteanalyse. Registreer X01-pijlen en speel trainingsoefeningen.');
        notes.forEach(note => insights.appendChild(this.node('p', note)));
        content.appendChild(insights);

        const doubles = this.section('Dubbels en checkoutkeuzes');
        doubles.appendChild(this.node('p', report.doubles.rate === null
            ? `Dubbels: ${report.doubles.attempts}/${DartLabCoach.MIN_TARGET_DARTS} pogingen met bekend doel in de laatste 30 dagen.`
            : `Dubbels in oefeningen: ${Math.round(report.doubles.rate * 100)}% raak (${report.doubles.hits}/${report.doubles.attempts}); ${report.doubles.attempts - report.doubles.hits} gemist.`));
        report.segments.filter(segment => segment.label.startsWith('D') && segment.recent.attempts >= 3)
            .sort((a, b) => a.recent.hits / a.recent.attempts - b.recent.hits / b.recent.attempts)
            .slice(0, 3).forEach(segment => doubles.appendChild(this.node('p',
                `${segment.label}: ${segment.recent.attempts - segment.recent.hits} gemist van ${segment.recent.attempts} pogingen.`)));
        doubles.appendChild(this.node('p', report.routes.rate === null
            ? `Checkout Trainer: ${report.routes.questions}/${DartLabCoach.MIN_ROUTES} antwoorden in de laatste 90 dagen.`
            : `Checkout Trainer: ${report.routes.recommended}/${report.routes.questions} antwoorden waren aanbevolen of een goed alternatief.`));
        doubles.appendChild(this.node('p', 'Dubbelpogingen komen uit Bob’s 27 en Around the Clock met dubbeldoelen. Per dubbel zijn kleine aantallen voorlopig. Routeantwoorden meten kennis, geen geworpen checkouts; andere geldige routes kunnen riskant zijn.', 'coach-note'));
        content.appendChild(doubles);

        const plan = this.section('Persoonlijk trainingsschema');
        plan.appendChild(this.node('p', report.personalized
            ? 'Voorstel op basis van je beschikbare metingen; speel de onderdelen op dagen die jou uitkomen.'
            : report.hasMeasurements
                ? 'Je metingen geven geen specifiek aandachtspunt binnen de coachgrenzen. Dit is een algemeen balansschema.'
                : 'Startvoorstel: speel deze oefeningen om persoonlijke gegevens op te bouwen.'));
        report.plan.forEach((exercise, index) => {
            const item = this.node('div', '', 'coach-plan-item');
            item.append(this.node('h3', `${index === 0 ? 'Vandaag' : `Sessie ${index + 1}`} · ${exercise.name}`),
                this.node('p', exercise.reason), this.launchButton(exercise));
            plan.appendChild(item);
        });
        content.appendChild(plan);

        const detail = this.node('details', '', 'x01-card coach-panel');
        detail.appendChild(this.node('summary', 'Ontwikkeling per segment · laatste 30 dagen'));
        if (!report.segments.length) {
            detail.appendChild(this.node('p', 'Nog geen geregistreerde pijlen met een bekend segmentdoel.'));
        }
        report.segments.forEach(segment => {
            const recent = segment.recent;
            const previous = segment.previous;
            const rate = value => value.attempts ? `${Math.round(value.hits / value.attempts * 100)}% (${value.hits}/${value.attempts})` : 'geen gegevens';
            detail.appendChild(this.node('p', `${segment.label}: ${rate(recent)} · 30 dagen daarvoor: ${rate(previous)}`));
        });
        detail.appendChild(this.node('p', 'Vergelijk alleen voldoende grote aantallen; losse doeltypes worden niet samengevoegd.', 'coach-note'));
        content.appendChild(detail);

        const heatmap = this.section('Dartboard heatmap');
        heatmap.appendChild(this.node('p', 'Bekijk geregistreerde bordlocaties van deze speler in de bestaande statistieken.'));
        const heatmapButton = this.node('button', 'Open heatmap', 'btn-secondary');
        heatmapButton.type = 'button';
        heatmapButton.dataset.coachAction = 'heatmap';
        heatmap.appendChild(heatmapButton);
        content.appendChild(heatmap);
    }
}
