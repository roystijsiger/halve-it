class DartLabCareerController {
    constructor(store) {
        this.store = store;
        this.playerId = null;
        this.busy = false;
    }

    init() {
        document.getElementById('careerBtn').addEventListener('click', () => this.open());
        document.getElementById('careerBackBtn').addEventListener('click', () => showScreen('gameSelectionScreen'));
        document.getElementById('careerContent').addEventListener('click', event => {
            const action = event.target.closest('[data-career-action]');
            if (!action || this.busy) return;
            this.run(() => this.handleAction(action.dataset.careerAction));
        });
    }

    async run(action) {
        if (this.busy) return;
        this.busy = true;
        try {
            await action();
        } catch (error) {
            console.error('Carrière kon niet worden bijgewerkt:', error);
            showToast(error.message || 'Carrière kon niet worden bijgewerkt.', 'error');
        } finally {
            this.busy = false;
        }
    }

    async open(playerId = null) {
        const selected = playerId || dartLabGamificationUI.activePlayerId;
        if (!selected) {
            showToast('Maak eerst een spelersprofiel en selecteer het op het startscherm.', 'error');
            return;
        }
        try {
            const player = await this.store.get('players', selected);
            if (!player || player.kind === 'guest') throw new Error('Dit spelersprofiel bestaat niet meer.');
            this.playerId = selected;
            const state = await this.reconcile(selected);
            this.render(player, state);
            showScreen('careerScreen');
            window.scrollTo(0, 0);
        } catch (error) {
            console.error('Carrière kon niet worden geopend:', error);
            showToast(error.message || 'Carrière kon niet worden geopend.', 'error');
        }
    }

    async reconcile(playerId) {
        for (let attempt = 0; attempt < 3; attempt++) {
            const record = await this.store.get('settings', `career:${playerId}`);
            if (!record) return null;
            const state = DartLabCareer.validate(record.value);
            if (state.playerId !== playerId) throw new Error('De carrière hoort niet bij dit profiel.');
            if (!state.pendingSessionId) return state;
            const session = await this.store.get('gameSessions', state.pendingSessionId);
            if (!session || session.gameMode !== 'x01' || !session.metadata || !session.metadata.career ||
                session.metadata.career.playerId !== playerId ||
                session.metadata.career.matchId !== state.nextMatchId) {
                throw new Error('De opgeslagen carrièrewedstrijd ontbreekt of hoort niet bij deze carrière.');
            }
            if (session.status === 'active') return state;
            let next;
            if (session.status === 'abandoned') {
                next = { ...state, pendingSessionId: null, revision: state.revision + 1 };
            } else if (session.status === 'completed') {
                const results = (await this.store.list('gameResults')).filter(result => result.sessionId === session.id);
                const human = results.find(result => result.playerId === playerId);
                const bot = results.find(result => result.playerId === null);
                if (results.length !== 2 || !human || !bot || !human.data || !bot.data ||
                    human.won === bot.won || human.won !== (human.data.legs > bot.data.legs)) {
                    throw new Error('De uitslag van de carrièrewedstrijd is onvolledig of ongeldig.');
                }
                next = DartLabCareer.applyResult(state, session.id, human.data.legs, bot.data.legs);
            } else {
                throw new Error('De carrièrewedstrijd heeft een onbekende status.');
            }
            if (await this.store.saveCareer(next, state.revision)) return next;
        }
        throw new Error('De carrière is tegelijk gewijzigd. Open de carrière opnieuw.');
    }

    async handleAction(action) {
        const player = await this.store.get('players', this.playerId);
        if (!player) throw new Error('Dit spelersprofiel bestaat niet meer.');
        let state = await this.reconcile(this.playerId);
        if (action === 'create') {
            if (state) throw new Error('Dit profiel heeft al een carrière.');
            const choice = document.getElementById('careerSeasonLength').value;
            const seed = crypto.getRandomValues(new Uint32Array(1))[0];
            state = DartLabCareer.create(this.playerId, choice, seed);
            if (!await this.store.saveCareer(state, null)) throw new Error('De carrière bestaat al. Open de carrière opnieuw.');
        } else if (action === 'start') {
            if (!state || state.pendingSessionId) throw new Error('Rond eerst de openstaande carrièrewedstrijd af.');
            const match = DartLabCareer.currentMatch(state);
            const rivalId = match.home === DartLabCareer.HUMAN ? match.away : match.home;
            const rival = DartLabCareer.opponent(rivalId);
            await x01GameController.start({
                player,
                startingScore: DartLabCareer.TIERS[state.tier].score,
                config: DartLabCareer.opponentConfig(state.tier, rival.index),
                career: { playerId: state.playerId, matchId: match.id, revision: state.revision }
            });
            return;
        } else if (action === 'resume') {
            if (!state || !state.pendingSessionId) throw new Error('Er is geen openstaande carrièrewedstrijd.');
            const session = await this.store.get('gameSessions', state.pendingSessionId);
            if (!session || session.status !== 'active') throw new Error('Deze wedstrijd is niet meer actief.');
            await resumeGameSession(session);
            return;
        } else if (action === 'abandon') {
            if (!state || !state.pendingSessionId) throw new Error('Er is geen openstaande carrièrewedstrijd.');
            if (!confirm('Deze wedstrijd afbreken? Je kunt dezelfde wedstrijd daarna opnieuw spelen.')) return;
            const event = await this.store.finishSession(state.pendingSessionId, 'abandoned', [], 'game.abandoned');
            if (event) await dartLabEvents.dispatchPersisted(event);
            state = await this.reconcile(this.playerId);
            await refreshActiveSessions();
        } else if (action === 'next-season') {
            if (!state) throw new Error('Er is geen carrière.');
            const choice = document.getElementById('careerSeasonLength').value;
            const next = DartLabCareer.nextSeason(state, choice);
            if (!await this.store.saveCareer(next, state.revision)) throw new Error('De carrière is gewijzigd. Open deze opnieuw.');
            state = next;
        } else {
            throw new Error('Onbekende carrièreactie.');
        }
        this.render(player, state);
    }

    element(tag, text, className = '') {
        const element = document.createElement(tag);
        element.textContent = text;
        if (className) element.className = className;
        return element;
    }

    button(text, action, secondary = false) {
        const button = this.element('button', text, secondary ? 'btn-secondary' : 'btn-primary');
        button.type = 'button';
        button.dataset.careerAction = action;
        return button;
    }

    seasonSelect(selected = 'standard') {
        const wrapper = this.element('div', '', 'career-season-choice');
        const label = this.element('label', 'Seizoenslengte');
        label.htmlFor = 'careerSeasonLength';
        const select = document.createElement('select');
        select.id = 'careerSeasonLength';
        Object.entries(DartLabCareer.SEASONS).forEach(([id, season]) => {
            const option = this.element('option',
                `${season.label}: ${season.leagueRounds} competitiewedstrijden + toernooi (${season.tournamentPlayers} spelers)`);
            option.value = id;
            select.appendChild(option);
        });
        select.value = selected;
        wrapper.append(label, select);
        return wrapper;
    }

    name(id, player) {
        return id === DartLabCareer.HUMAN ? player.displayName : DartLabCareer.opponent(id).name;
    }

    render(player, state) {
        const content = document.getElementById('careerContent');
        content.replaceChildren();
        content.appendChild(this.element('p', `Carrière van ${player.displayName}`, 'career-subtitle'));
        if (!state) {
            const setup = this.element('section', '', 'x01-card career-panel');
            setup.append(
                this.element('h2', 'Van kroeg naar wereldtop'),
                this.element('p', 'Speel offline competities en toernooien tegen fictieve darters. Verdien rankingpunten, virtueel prijzengeld en trofeeën.'),
                this.seasonSelect(),
                this.button('Start carrière', 'create')
            );
            content.appendChild(setup);
            return;
        }
        const tier = DartLabCareer.TIERS[state.tier];
        const summary = this.element('section', '', 'x01-card career-panel');
        summary.append(
            this.element('h2', `${tier.name} · seizoen ${state.season}`),
            this.element('p', `${state.rankingPoints} rankingpunten · £${state.prizeMoney} virtueel · ${state.trophies.length} trofeeën`),
            this.element('p', tier.promotion === null ? 'Je speelt op het hoogste niveau.' :
                `Volgende tour: ${DartLabCareer.TIERS[state.tier + 1].name} vanaf ${tier.promotion} rankingpunten aan het einde van een seizoen.`)
        );
        content.appendChild(summary);

        const next = this.element('section', '', 'x01-card career-panel');
        if (state.phase === 'season-complete') {
            next.append(this.element('h2', 'Seizoen afgerond'),
                this.element('p', 'Bekijk hieronder je uitslagen en begin daarna aan een nieuw seizoen.'),
                this.seasonSelect(state.seasonLength), this.button('Volgend seizoen', 'next-season'));
        } else {
            const match = DartLabCareer.currentMatch(state);
            const rival = DartLabCareer.opponent(match.home === DartLabCareer.HUMAN ? match.away : match.home);
            const config = DartLabCareer.opponentConfig(state.tier, rival.index);
            next.append(
                this.element('h2', state.phase === 'league'
                    ? `Competitie · ronde ${state.round + 1}/${state.league.length}`
                    : `Toernooi · ronde ${state.tournament.rounds.length}`),
                this.element('p', `Tegen ${rival.name} · ${rival.style}`, 'career-opponent'),
                this.element('p', `Richtgemiddelde ${config.targetAverage} · dubbelkans ${Math.round(config.doubleAccuracy * 100)}% per pijl · favoriete dubbel ${config.preferredDoubles[0]}`),
                this.element('p', `${tier.score} · first to 2 legs · dubbel uit`)
            );
            if (state.pendingSessionId) {
                next.append(this.element('p', 'Deze wedstrijd is al gestart. Hervat hem of breek hem af om opnieuw te spelen.'),
                    this.button('Wedstrijd hervatten', 'resume'),
                    this.button('Wedstrijd afbreken', 'abandon', true));
            } else {
                next.appendChild(this.button('Speel wedstrijd', 'start'));
            }
        }
        content.appendChild(next);

        const standings = this.element('details', '', 'x01-card career-panel');
        standings.appendChild(this.element('summary', 'Competitiestand'));
        const table = this.element('ol', '', 'career-standings');
        DartLabCareer.standings(state).forEach(row => {
            table.appendChild(this.element('li',
                `${this.name(row.id, player)} · ${row.points} pt · ${row.won}W ${row.lost}V · legs ${row.legsFor}–${row.legsAgainst}`));
        });
        standings.appendChild(table);
        content.appendChild(standings);

        if (state.tournament) {
            const tournament = this.element('details', '', 'x01-card career-panel');
            tournament.appendChild(this.element('summary', 'Toernooischema'));
            state.tournament.rounds.forEach((round, index) => {
                tournament.appendChild(this.element('h3', `Ronde ${index + 1}`));
                round.forEach(match => tournament.appendChild(this.element('p',
                    `${this.name(match.home, player)} ${match.homeLegs === null ? '–' : match.homeLegs + '–' + match.awayLegs} ${this.name(match.away, player)}`)));
            });
            if (state.tournament.winner) tournament.appendChild(this.element('p',
                `Winnaar: ${this.name(state.tournament.winner, player)}`));
            content.appendChild(tournament);
        }
        const history = this.element('details', '', 'x01-card career-panel');
        history.appendChild(this.element('summary', `Carrièrehistorie en trofeeën (${state.history.length})`));
        if (!state.history.length) history.appendChild(this.element('p', 'Je hebt nog geen wedstrijden gespeeld.'));
        [...state.history].reverse().forEach(entry => {
            const tour = DartLabCareer.TIERS.find(item => item.id === entry.tier);
            history.appendChild(this.element('p', entry.type === 'match'
                ? `Seizoen ${entry.season} · ${tour.name} · ${entry.stage === 'league' ? 'competitie' : 'toernooi'}: ${entry.won ? 'winst' : 'verlies'} ${entry.humanLegs}–${entry.opponentLegs} tegen ${this.name(entry.opponentId, player)} (+${entry.ranking} pt, £${entry.money})`
                : `Seizoen ${entry.season} · ${tour.name}: competitieplek ${entry.leaguePosition}, toernooiwinnaar ${this.name(entry.tournamentWinner, player)}.`));
        });
        state.trophies.forEach(trophy => history.appendChild(this.element('p',
            `🏆 Seizoen ${trophy.season}: ${DartLabCareer.TIERS.find(item => item.id === trophy.tier).name} · ${trophy.type === 'league' ? 'competitiewinnaar' : 'toernooiwinnaar'}`)));
        content.appendChild(history);
    }
}
