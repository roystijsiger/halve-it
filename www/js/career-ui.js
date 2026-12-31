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
                next = DartLabCareer.applyResult(state, session.id, human.data.legs, bot.data.legs,
                    human.data.careerStats === undefined ? null : human.data.careerStats,
                    bot.data.careerStats === undefined ? null : bot.data.careerStats);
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

    average(stats) {
        return stats && stats.darts > 0
            ? `${(stats.points * 3 / stats.darts).toFixed(1)}${stats.complete ? '' : '*'}`
            : '—';
    }

    roundName(matches) {
        return matches === 1 ? 'Finale' : matches === 2 ? 'Halve finale'
            : matches === 4 ? 'Kwartfinale' : `Laatste ${matches * 2}`;
    }

    renderStandings(state, player) {
        const panel = this.element('details', '', 'x01-card career-panel career-data-panel');
        panel.open = state.phase === 'league';
        panel.appendChild(this.element('summary', 'Competitiestand'));
        const scroll = this.element('div', '', 'career-table-scroll');
        scroll.tabIndex = 0;
        scroll.setAttribute('role', 'region');
        scroll.setAttribute('aria-label', 'Competitiestand, horizontaal scrollbaar');
        const table = this.element('table', '', 'career-standings');
        const caption = this.element('caption', 'Competitiestand van dit seizoen');
        table.appendChild(caption);
        const head = document.createElement('thead');
        const header = document.createElement('tr');
        [
            ['#', 'Positie'], ['Speler', 'Speler'], ['G', 'Gespeeld'], ['W', 'Gewonnen'],
            ['V', 'Verloren'], ['Legs', 'Legs voor en tegen'], ['+/-', 'Legsaldo'],
            ['Gem.', 'Gemiddelde per drie pijlen'], ['Ptn', 'Competitiepunten']
        ].forEach(([text, title]) => {
            const cell = this.element('th', text);
            cell.scope = 'col';
            cell.title = title;
            header.appendChild(cell);
        });
        head.appendChild(header);
        table.appendChild(head);
        const body = document.createElement('tbody');
        DartLabCareer.standings(state).forEach((row, index) => {
            const tr = this.element('tr', '', row.id === DartLabCareer.HUMAN ? 'career-row-player' : '');
            const position = this.element('td', String(index + 1), 'career-position');
            const name = this.element('th', this.name(row.id, player), 'career-player-name');
            name.scope = 'row';
            if (row.id === DartLabCareer.HUMAN) name.appendChild(this.element('span', 'Jij', 'career-you'));
            tr.append(position, name);
            const difference = row.legsFor - row.legsAgainst;
            const stats = { points: row.scoredPoints, darts: row.darts, complete: row.averageComplete };
            [row.played, row.won, row.lost, `${row.legsFor}–${row.legsAgainst}`,
                difference > 0 ? `+${difference}` : difference, this.average(stats), row.points]
                .forEach((value, cellIndex) => {
                    tr.appendChild(this.element('td', String(value), cellIndex === 6 ? 'career-points' : ''));
                });
            body.appendChild(tr);
        });
        table.appendChild(body);
        scroll.appendChild(table);
        panel.append(scroll, this.element('p',
            'Gem. = werkelijk gemiddelde per drie pijlen. * = onvolledig; — = geen bekende pijlen. G = gespeeld, W = winst, V = verlies.',
            'career-note'));
        return panel;
    }

    renderTournament(state, player) {
        const panel = this.element('details', '', 'x01-card career-panel career-data-panel');
        panel.open = state.phase === 'tournament' || state.phase === 'season-complete';
        panel.appendChild(this.element('summary', 'Toernooischema'));
        panel.appendChild(this.element('p', 'Volg de wedstrijden van links naar rechts.', 'career-note'));
        const scroll = this.element('div', '', 'career-bracket-scroll');
        scroll.tabIndex = 0;
        scroll.setAttribute('role', 'region');
        scroll.setAttribute('aria-label', 'Toernooischema, horizontaal scrollbaar');
        const bracket = this.element('div', '', 'career-bracket');
        const firstCount = DartLabCareer.SEASONS[state.seasonLength].tournamentPlayers / 2;
        const roundCount = Math.log2(firstCount) + 1;
        const orders = Array(roundCount);
        orders[roundCount - 1] = [0];
        for (let round = roundCount - 2; round >= 0; round--) {
            const count = firstCount / (2 ** round);
            orders[round] = orders[round + 1].flatMap(index => [index, count - 1 - index]);
        }
        orders.forEach((order, roundIndex) => {
            const column = this.element('section', '', 'career-bracket-round');
            column.appendChild(this.element('h3', this.roundName(order.length)));
            const track = this.element('div', '', 'career-bracket-track');
            track.style.setProperty('--bracket-rows', String(firstCount));
            order.forEach((matchIndex, position) => {
                const match = (state.tournament.rounds[roundIndex] || [])[matchIndex];
                const slot = this.element('div', '',
                    `career-bracket-slot${roundIndex === roundCount - 1 ? ' career-bracket-final' : ''}`);
                const span = 2 ** roundIndex;
                slot.style.gridRow = `${position * span + 1} / span ${span}`;
                const card = this.element('div', '', 'career-bracket-match');
                if (match && match.id === state.nextMatchId) card.classList.add('career-bracket-next');
                const finished = match && match.homeLegs !== null;
                ['home', 'away'].forEach(side => {
                    const id = match && match[side];
                    const score = match && match[`${side}Legs`];
                    const other = match && match[`${side === 'home' ? 'away' : 'home'}Legs`];
                    const row = this.element('div', '', 'career-bracket-player');
                    if (id === DartLabCareer.HUMAN) row.classList.add('career-bracket-you');
                    if (finished && score > other) row.classList.add('career-bracket-winner');
                    const name = this.element('span', id ? this.name(id, player) : 'Nog te bepalen', 'career-bracket-name');
                    const average = this.element('span', this.average(match && match[`${side}Stats`]), 'career-bracket-average');
                    average.title = 'Werkelijk gemiddelde per drie pijlen';
                    const result = this.element('strong', finished ? String(score) : '–', 'career-bracket-score');
                    row.setAttribute('aria-label', `${name.textContent}, gemiddelde ${average.textContent}, ` +
                        `legs ${finished ? score : 'nog niet gespeeld'}`);
                    row.append(name, average, result);
                    card.appendChild(row);
                });
                slot.appendChild(card);
                track.appendChild(slot);
            });
            column.appendChild(track);
            bracket.appendChild(column);
        });
        scroll.appendChild(bracket);
        panel.appendChild(scroll);
        panel.appendChild(this.element('p',
            'Getallen naast namen zijn werkelijke driepijlsgemiddelden. * = onvolledig; — = geen bekende pijlen.',
            'career-note'));
        if (state.tournament.winner) panel.appendChild(this.element('p',
            `🏆 Winnaar: ${this.name(state.tournament.winner, player)}`, 'career-champion'));
        return panel;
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
        const summary = this.element('section', '', 'x01-card career-panel career-hero');
        summary.append(
            this.element('p', 'JOUW CARRIÈRE', 'career-eyebrow'),
            this.element('h2', tier.name),
            this.element('p', `Seizoen ${state.season}`, 'career-season-label')
        );
        const stats = this.element('div', '', 'career-hero-stats');
        [[state.rankingPoints, 'Ranking'], [`£${state.prizeMoney}`, 'Prijzengeld'], [state.trophies.length, 'Trofeeën']]
            .forEach(([value, label]) => {
                const tile = this.element('div', '', 'career-hero-stat');
                tile.append(this.element('strong', String(value)), this.element('span', label));
                stats.appendChild(tile);
            });
        summary.append(
            stats,
            this.element('p', tier.promotion === null ? 'Je speelt op het hoogste niveau.' :
                `Volgende tour: ${DartLabCareer.TIERS[state.tier + 1].name} vanaf ${tier.promotion} rankingpunten aan het einde van een seizoen.`,
                'career-note')
        );
        content.appendChild(summary);

        const next = this.element('section', '', 'x01-card career-panel career-next');
        if (state.phase === 'season-complete') {
            next.append(this.element('h2', 'Seizoen afgerond'),
                this.element('p', 'Bekijk hieronder je uitslagen en begin daarna aan een nieuw seizoen.'),
                this.seasonSelect(state.seasonLength), this.button('Volgend seizoen', 'next-season'));
        } else {
            const match = DartLabCareer.currentMatch(state);
            const rival = DartLabCareer.opponent(match.home === DartLabCareer.HUMAN ? match.away : match.home);
            const config = DartLabCareer.opponentConfig(state.tier, rival.index);
            const rivalStanding = DartLabCareer.standings(state).find(row => row.id === rival.id);
            const rivalAverage = rivalStanding ? this.average({
                points: rivalStanding.scoredPoints, darts: rivalStanding.darts, complete: rivalStanding.averageComplete
            }) : '—';
            next.append(
                this.element('p', 'VOLGENDE WEDSTRIJD', 'career-eyebrow'),
                this.element('h2', state.phase === 'league'
                    ? `Competitie · ronde ${state.round + 1}/${state.league.length}`
                    : `Toernooi · ${this.roundName(state.tournament.rounds[state.tournament.rounds.length - 1].length)}`),
                this.element('p', `Tegen ${rival.name} · ${rival.style}`, 'career-opponent'),
                this.element('p', `Competitiegemiddelde ${rivalAverage} · ingestelde dubbelkans ${Math.round(config.doubleAccuracy * 100)}% per pijl · favoriete dubbel ${config.preferredDoubles[0]}`),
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

        if (state.tournament) content.appendChild(this.renderTournament(state, player));
        content.appendChild(this.renderStandings(state, player));
        const history = this.element('details', '', 'x01-card career-panel');
        history.appendChild(this.element('summary', `Carrièrehistorie en trofeeën (${state.history.length})`));
        if (!state.history.length) history.appendChild(this.element('p', 'Je hebt nog geen wedstrijden gespeeld.'));
        [...state.history].reverse().forEach(entry => {
            const tour = DartLabCareer.TIERS.find(item => item.id === entry.tier);
            history.appendChild(this.element('p', entry.type === 'match'
                ? `Seizoen ${entry.season} · ${tour.name} · ${entry.stage === 'league' ? 'competitie' : 'toernooi'}: ${entry.won ? 'winst' : 'verlies'} ${entry.humanLegs}–${entry.opponentLegs} tegen ${this.name(entry.opponentId, player)} (+${entry.ranking} pt, £${entry.money})`
                : `Seizoen ${entry.season} · ${tour.name}: competitieplek ${entry.leaguePosition}, toernooiwinnaar ${this.name(entry.tournamentWinner, player)}.`, 'career-history-entry'));
        });
        state.trophies.forEach(trophy => history.appendChild(this.element('p',
            `🏆 Seizoen ${trophy.season}: ${DartLabCareer.TIERS.find(item => item.id === trophy.tier).name} · ${trophy.type === 'league' ? 'competitiewinnaar' : 'toernooiwinnaar'}`)));
        content.appendChild(history);
    }
}
