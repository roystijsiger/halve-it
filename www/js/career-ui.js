class DartLabCareerController {
    constructor(store) {
        this.store = store;
        this.playerId = null;
        this.busy = false;
    }

    init() {
        dartLabEvents.subscribe('achievement.unlocked', async event => {
            const playerId = event.payload && event.payload.playerId;
            if (!playerId) return;
            await this.syncCosmetics(await this.reconcile(playerId));
        });
        document.getElementById('careerBtn').addEventListener('click', () => this.open());
        document.getElementById('careerBackBtn').addEventListener('click', () => showScreen('gameSelectionScreen'));
        document.getElementById('careerContent').addEventListener('click', event => {
            const action = event.target.closest('[data-career-action]');
            if (!action || this.busy) return;
            this.run(() => this.handleAction(action.dataset.careerAction, action.dataset));
        });
        document.getElementById('avatarStudioBackBtn').addEventListener('click', () => {
            showScreen('careerScreen');
            const button = document.querySelector('[data-career-action="studio-open"]');
            if (button) button.focus({ preventScroll: true });
        });
        document.getElementById('avatarStudioContent').addEventListener('click', event => {
            const category = event.target.closest('[data-avatar-category]');
            if (category && !this.busy) {
                this.avatarSlot = category.dataset.avatarCategory;
                this.renderStudio(this.studioState);
                const active = Array.from(document.querySelectorAll('[data-avatar-category]'))
                    .find(button => button.dataset.avatarCategory === this.avatarSlot);
                if (active) active.focus({ preventScroll: true });
                return;
            }
            const action = event.target.closest('[data-career-action]');
            if (!action || this.busy) return;
            this.run(() => this.handleAction(action.dataset.careerAction, action.dataset));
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
            await dartLabGamification.backfillCosmeticAchievements(selected);
            this.cosmeticMetrics = await dartLabGamification.cosmeticMetrics(selected);
            if (this.playerId !== selected) this.cosmeticPreview = null;
            this.playerId = selected;
            const state = await this.syncCosmetics(await this.reconcile(selected));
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

    async syncCosmetics(state) {
        if (!state) return null;
        for (let attempt = 0; attempt < 3; attempt++) {
            const achievements = await this.store.list('achievementProgress');
            if (state.playerId === this.playerId) {
                this.cosmeticAchievements = achievements.filter(row => row.playerId === state.playerId);
            }
            const next = DartLabAvatar.grantRewards(state, achievements);
            if (!next) return state;
            if (await this.store.saveCareer(next, state.revision)) return next;
            state = await this.reconcile(state.playerId);
            if (!state) throw new Error('De carrière bestaat niet meer.');
        }
        throw new Error('De carrière is tegelijk gewijzigd. Open de carrière opnieuw.');
    }

    async handleAction(action, data = {}) {
        const scrollPosition = window.scrollY;
        const studioScroll = document.getElementById('avatarStudioScreen').scrollTop;
        const player = await this.store.get('players', this.playerId);
        if (!player) throw new Error('Dit spelersprofiel bestaat niet meer.');
        let state = await this.syncCosmetics(await this.reconcile(this.playerId));
        if (action === 'create') {
            if (state) throw new Error('Dit profiel heeft al een carrière.');
            const choice = document.getElementById('careerSeasonLength').value;
            const seed = crypto.getRandomValues(new Uint32Array(1))[0];
            state = DartLabCareer.create(this.playerId, choice, seed);
            if (!await this.store.saveCareer(state, null)) throw new Error('De carrière bestaat al. Open de carrière opnieuw.');
            state = await this.syncCosmetics(state);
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
            state = await this.syncCosmetics(next);
        } else if (action === 'studio-open') {
            if (!state) throw new Error('Er is geen carrière.');
            this.renderStudio(state);
            showScreen('avatarStudioScreen');
            document.getElementById('avatarStudioScreen').scrollTop = 0;
            document.getElementById('avatarStudioBackBtn').focus({ preventScroll: true });
            return;
        } else if (action === 'studio-shop') {
            if (!state) throw new Error('Er is geen carrière.');
            this.cosmeticPanel = 'shop';
            this.render(player, state);
            showScreen('careerScreen');
            document.querySelector('.cosmetic-shop').scrollIntoView({ block: 'start' });
            return;
        } else if (action === 'studio-cycle') {
            if (!state) throw new Error('Er is geen carrière.');
            const slot = this.avatarSlot;
            const options = (DartLabAvatar.catalog.options[slot] || [])
                .filter(option => DartLabAvatar.owned(state, slot, option));
            const current = DartLabAvatar.configuration(state)[slot];
            const index = options.findIndex(option => option.id === current);
            if (index < 0 || !['-1', '1'].includes(data.direction)) throw new Error('Ongeldige avatarkeuze.');
            const nextOption = options[(index + Number(data.direction) + options.length) % options.length];
            const next = DartLabAvatar.equip(state, slot, nextOption.id);
            if (!await this.store.saveCareer(next, state.revision)) throw new Error('De carrière is gewijzigd. Open deze opnieuw.');
            this.render(player, next);
            this.renderStudio(next);
            document.getElementById('avatarStudioScreen').scrollTop = studioScroll;
            const button = Array.from(document.querySelectorAll('[data-career-action="studio-cycle"]'))
                .find(item => item.dataset.direction === data.direction);
            if (button) button.focus({ preventScroll: true });
            return;
        } else if (action === 'preview' || action === 'preview-reset') {
            if (!state) throw new Error('Er is geen carrière.');
            const previousPreview = this.cosmeticPreview;
            if (action === 'preview') {
                const options = DartLabAvatar.catalog.options[data.slot];
                if (!Array.isArray(options)) throw new Error('Dit item is niet beschikbaar om te passen.');
                const option = options.find(item => item.id === data.item);
                if (!option || !option.price && !option.unlock || DartLabAvatar.owned(state, data.slot, option)) {
                    throw new Error('Dit item is niet beschikbaar om te passen.');
                }
                this.cosmeticPreview = { slot: data.slot, id: data.item };
            } else {
                this.cosmeticPreview = null;
            }
            this.cosmeticPanel = 'shop';
            this.render(player, state);
            window.scrollTo(0, scrollPosition);
            const buttons = Array.from(document.querySelectorAll('[data-career-action]'));
            const selected = action === 'preview' ? { slot: data.slot, id: data.item } : previousPreview;
            const focus = selected && buttons.find(button => button.dataset.careerAction === 'preview' &&
                button.dataset.slot === selected.slot && button.dataset.item === selected.id);
            if (focus) focus.focus({ preventScroll: true });
            return;
        } else if (action === 'buy' || action === 'equip') {
            if (!state) throw new Error('Er is geen carrière.');
            const next = action === 'buy' ? DartLabAvatar.purchase(state, data.slot, data.item)
                : DartLabAvatar.equip(state, data.slot, data.item);
            if (!await this.store.saveCareer(next, state.revision)) throw new Error('De carrière is gewijzigd. Open deze opnieuw.');
            state = next;
            if (this.cosmeticPreview && this.cosmeticPreview.slot === data.slot &&
                this.cosmeticPreview.id === data.item) this.cosmeticPreview = null;
            this.cosmeticPanel = action === 'buy' ? 'shop' : this.cosmeticPanel || 'editor';
        } else {
            throw new Error('Onbekende carrièreactie.');
        }
        this.render(player, state);
        if (action === 'buy' || action === 'equip') {
            window.scrollTo(0, scrollPosition);
        }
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

    cosmeticButton(text, action, slot, item) {
        const button = this.button(text, action, true);
        button.dataset.slot = slot;
        button.dataset.item = item;
        return button;
    }

    cosmeticSummary(title, description) {
        const summary = this.element('summary', '', 'cosmetic-summary');
        const text = this.element('span', '', 'cosmetic-summary-text');
        text.append(this.element('strong', title), this.element('span', description));
        summary.appendChild(text);
        return summary;
    }

    renderStudio(state) {
        this.studioState = state;
        const content = document.getElementById('avatarStudioContent');
        const previousCategories = content.querySelector('.avatar-categories');
        const categoryOffset = previousCategories ? previousCategories.scrollLeft : 0;
        content.replaceChildren();
        const slots = Object.keys(DartLabAvatar.catalog.options);
        if (!slots.includes(this.avatarSlot)) this.avatarSlot = slots[0];
        const config = DartLabAvatar.configuration(state);
        const options = DartLabAvatar.catalog.options[this.avatarSlot]
            .filter(option => DartLabAvatar.owned(state, this.avatarSlot, option));
        const index = options.findIndex(option => option.id === config[this.avatarSlot]);
        if (index < 0) throw new Error('De geselecteerde avataroptie is niet beschikbaar.');
        const stage = this.element('div', '', 'avatar-studio-stage');
        stage.append(this.element('span', 'JOUW LOOK', 'avatar-stage-label'), DartLabAvatar.render(state));
        const categories = this.element('div', '', 'avatar-categories');
        categories.setAttribute('role', 'group');
        categories.setAttribute('aria-label', 'Avatarcategorieën');
        slots.forEach(slot => {
            const button = this.element('button', DartLabAvatar.labels[slot] || slot, 'avatar-category');
            button.type = 'button';
            button.dataset.avatarCategory = slot;
            button.setAttribute('aria-pressed', String(slot === this.avatarSlot));
            categories.appendChild(button);
        });
        const selector = this.element('div', '', 'avatar-selector');
        const previous = this.button('‹', 'studio-cycle');
        previous.className = 'avatar-arrow';
        previous.dataset.direction = '-1';
        previous.setAttribute('aria-label', `Vorige ${DartLabAvatar.labels[this.avatarSlot] || this.avatarSlot}`);
        previous.disabled = options.length < 2;
        const selection = this.element('div', '', 'avatar-selection');
        selection.setAttribute('aria-live', 'polite');
        selection.append(this.element('span', DartLabAvatar.labels[this.avatarSlot] || this.avatarSlot),
            this.element('strong', options[index].label),
            this.element('span', `${index + 1} / ${options.length}`));
        const next = this.button('›', 'studio-cycle');
        next.className = 'avatar-arrow';
        next.dataset.direction = '1';
        next.setAttribute('aria-label', `Volgende ${DartLabAvatar.labels[this.avatarSlot] || this.avatarSlot}`);
        next.disabled = options.length < 2;
        selector.append(previous, selection, next);
        const controls = this.element('section', '', 'avatar-studio-controls');
        controls.append(categories, selector,
            this.element('p', 'Je keuzes worden direct opgeslagen.', 'avatar-studio-note'),
            this.button('Meer items in de shop', 'studio-shop', true));
        content.append(stage, controls);
        categories.scrollLeft = categoryOffset;
    }

    renderCosmetics(state) {
        const wrapper = this.element('div', '', 'career-cosmetics');
        const config = DartLabAvatar.configuration(state);
        if (this.cosmeticPreview) {
            const options = DartLabAvatar.catalog.options[this.cosmeticPreview.slot];
            const option = Array.isArray(options) && options.find(item => item.id === this.cosmeticPreview.id);
            if (!option || DartLabAvatar.owned(state, this.cosmeticPreview.slot, option)) this.cosmeticPreview = null;
        }
        const editor = this.button('', 'studio-open');
        editor.className = 'avatar-entry';
        const editorText = this.element('span', '', 'cosmetic-summary-text');
        editorText.append(this.element('strong', 'Avatar aanpassen'), this.element('span', 'Open de Avatar Studio'));
        editor.append(editorText, this.element('span', '→', 'avatar-entry-arrow'));
        wrapper.appendChild(editor);

        const shop = this.element('details', '', 'x01-card career-panel cosmetic-panel cosmetic-shop');
        shop.open = this.cosmeticPanel === 'shop';
        shop.addEventListener('toggle', () => { if (shop.open) this.cosmeticPanel = 'shop'; });
        shop.append(this.cosmeticSummary('Cosmetic Shop', 'Ontdek nieuwe items'),
            this.element('p', `Beschikbaar prijzengeld: £${state.prizeMoney}`, 'cosmetic-balance'));
        const preview = this.element('div', '', 'cosmetic-preview');
        const previewStage = this.element('div', '', 'cosmetic-preview-stage');
        previewStage.appendChild(DartLabAvatar.render(state, this.cosmeticPreview));
        const previewInfo = this.element('div', '', 'cosmetic-preview-info');
        previewInfo.appendChild(this.element('strong', this.cosmeticPreview ? 'Pasvoorbeeld · niet gekocht' : 'Pasvoorbeeld'));
        if (this.cosmeticPreview) {
            const option = DartLabAvatar.catalog.options[this.cosmeticPreview.slot]
                .find(item => item.id === this.cosmeticPreview.id);
            previewInfo.appendChild(this.element('p', `${DartLabAvatar.labels[this.cosmeticPreview.slot]} · ${option.label}`));
            previewInfo.appendChild(this.button('Voorbeeld wissen', 'preview-reset', true));
        } else {
            previewInfo.appendChild(this.element('p', 'Kies Passen om een item te bekijken zonder het te kopen.'));
        }
        preview.append(previewStage, previewInfo);
        shop.appendChild(preview);
        const inventory = this.element('details', '', 'x01-card career-panel cosmetic-panel');
        inventory.open = this.cosmeticPanel === 'inventory';
        inventory.addEventListener('toggle', () => { if (inventory.open) this.cosmeticPanel = 'inventory'; });
        inventory.appendChild(this.cosmeticSummary('Inventory', 'Jouw verzameling'));
        const shopItems = this.element('div', '', 'cosmetic-items');
        const inventoryItems = this.element('div', '', 'cosmetic-items');
        const groups = new Map();
        if (!this.cosmeticOpenGroups) this.cosmeticOpenGroups = { rewards: true };
        const addShopItem = (slot, option, row) => {
            const groupId = option.unlock ? 'rewards' : `premium-${slot}`;
            if (!groups.has(groupId)) {
                const group = this.element('details', '', 'cosmetic-group');
                group.open = Boolean(this.cosmeticOpenGroups[groupId]);
                group.addEventListener('toggle', () => { this.cosmeticOpenGroups[groupId] = group.open; });
                const title = option.unlock ? 'Achievement & carrière' : `${DartLabAvatar.labels[slot] || slot} · Premium`;
                group.appendChild(this.element('summary', title));
                const items = this.element('div', '', 'cosmetic-items');
                group.appendChild(items);
                shopItems.appendChild(group);
                groups.set(groupId, items);
            }
            groups.get(groupId).appendChild(row);
        };
        let count = 0;
        Object.entries(DartLabAvatar.catalog.options).forEach(([slot, options]) => options.forEach(option => {
            if (!option.price && !option.unlock) return;
            const itemOwned = DartLabAvatar.owned(state, slot, option);
            const row = this.element('div', '', 'cosmetic-item');
            const swatch = this.element('span', '', 'cosmetic-swatch');
            if (option.color) swatch.style.setProperty('--item-color', option.color);
            swatch.setAttribute('aria-hidden', 'true');
            const info = this.element('div', '', 'cosmetic-item-info');
            const category = option.unlock
                ? option.unlock.achievement ? 'Achievement' : 'Carrière'
                : 'Premium';
            info.append(this.element('span', `${DartLabAvatar.labels[slot] || slot} · ${category}`, 'cosmetic-item-category'),
                this.element('strong', option.label));
            if (option.rarity) {
                info.appendChild(this.element('span', option.rarity,
                    `cosmetic-rarity cosmetic-rarity-${option.rarity.toLowerCase()}`));
            }
            row.append(swatch, info);
            if (itemOwned) {
                count++;
                const button = this.cosmeticButton(config[slot] === option.id ? 'Gedragen' : 'Dragen', 'equip', slot, option.id);
                button.disabled = config[slot] === option.id;
                row.appendChild(button);
                inventoryItems.appendChild(row);
            } else if (option.price) {
                const actions = this.element('div', '', 'cosmetic-actions');
                const tryOn = this.cosmeticButton('Passen', 'preview', slot, option.id);
                tryOn.setAttribute('aria-label', `${option.label} passen`);
                tryOn.setAttribute('aria-pressed', String(Boolean(this.cosmeticPreview &&
                    this.cosmeticPreview.slot === slot && this.cosmeticPreview.id === option.id)));
                const button = this.cosmeticButton(`Koop voor £${option.price}`, 'buy', slot, option.id);
                button.disabled = state.prizeMoney < option.price;
                actions.append(tryOn, button);
                row.appendChild(actions);
                addShopItem(slot, option, row);
            } else {
                info.appendChild(this.element('span', `🔒 ${option.unlock.label}`, 'cosmetic-unlock'));
                if (option.unlock.achievement) {
                    const definition = DartLabGamificationConfig.ACHIEVEMENTS.find(item =>
                        item.id === option.unlock.achievement);
                    if (definition) {
                        const progress = (this.cosmeticAchievements || []).filter(item =>
                            [definition.id, option.unlock.legacyAchievement].includes(item.achievementId))
                            .reduce((highest, item) => Math.max(highest, item.progress || 0), 0);
                        const current = option.unlock.displayMetric && this.cosmeticMetrics
                            ? this.cosmeticMetrics[option.unlock.displayMetric] : undefined;
                        info.appendChild(this.element('span',
                            `Voortgang: ${Math.min(current !== undefined ? current : progress, definition.target)} / ${definition.target}`,
                            'cosmetic-progress'));
                    }
                }
                const tryOn = this.cosmeticButton('Passen', 'preview', slot, option.id);
                tryOn.setAttribute('aria-label', `${option.label} passen`);
                tryOn.setAttribute('aria-pressed', String(Boolean(this.cosmeticPreview &&
                    this.cosmeticPreview.slot === slot && this.cosmeticPreview.id === option.id)));
                row.appendChild(tryOn);
                addShopItem(slot, option, row);
            }
        }));
        shop.appendChild(shopItems);
        inventory.appendChild(inventoryItems);
        if (!count) inventory.appendChild(this.element('p', 'Gekochte en vrijgespeelde items verschijnen hier.', 'cosmetic-empty'));
        wrapper.append(shop, inventory);
        return wrapper;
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
        const heroTop = this.element('div', '', 'career-hero-top');
        const heroText = this.element('div', '', 'career-hero-intro');
        heroText.append(
            this.element('p', 'JOUW CARRIÈRE', 'career-eyebrow'),
            this.element('h2', tier.name),
            this.element('p', `Seizoen ${state.season}`, 'career-season-label')
        );
        const heroAvatar = this.element('div', '', 'career-avatar-stage');
        heroAvatar.appendChild(DartLabAvatar.render(state));
        heroTop.append(heroText, heroAvatar);
        summary.appendChild(heroTop);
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
        content.appendChild(this.renderCosmetics(state));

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
