/* Player-facing progression dashboard. */

class DartLabGamificationUI {
    constructor(gamification, store) {
        this.gamification = gamification;
        this.store = store;
        this.modal = document.getElementById('gamificationModal');
        this.playerSelect = document.getElementById('gamificationPlayer');
        this.achievementFilter = document.getElementById('achievementCategory');
        this.homePlayerSelect = document.getElementById('homePlayerSelect');
        this.playerId = null;
        this.activePlayerId = null;
        this.dashboard = null;
        this.homeDashboard = null;
    }

    init() {
        document.getElementById('showGamificationBtn').addEventListener('click', () =>
            this.open().catch(error => this.showError('Voortgang kon niet worden geladen.', error)));
        document.getElementById('closeGamificationBtn').addEventListener('click', () => this.close());
        this.modal.addEventListener('click', event => {
            if (event.target === this.modal) this.close();
        });
        this.playerSelect.addEventListener('change', () =>
            this.selectPlayer(this.playerSelect.value)
                .catch(error => this.showError('Spelersvoortgang kon niet worden geladen.', error)));
        this.homePlayerSelect.addEventListener('change', () =>
            this.setActivePlayer(this.homePlayerSelect.value)
                .catch(error => this.showError('Actieve speler kon niet worden bijgewerkt.', error)));
        window.addEventListener('playerprofileschanged', () =>
            this.refreshHome().catch(error => this.showError('Startdashboard kon niet worden bijgewerkt.', error)));
        window.addEventListener('gamecatalogchanged', () => this.renderQuickLinks());
        this.achievementFilter.addEventListener('change', () => this.renderAchievements());
        document.getElementById('gamificationNotificationsEnabled').addEventListener('change', event => {
            this.store.put('settings', {
                key: 'gamificationNotificationsEnabled',
                value: event.target.checked
            }).catch(error => {
                console.error('Meldingsvoorkeur kon niet worden opgeslagen:', error);
                showToast('Meldingsvoorkeur kon niet worden opgeslagen.', 'error');
            });
        });
        document.getElementById('gamificationContent').addEventListener('click', event => {
            const button = event.target.closest('button[data-gamification-action]');
            if (!button) return;
            if (button.dataset.gamificationAction === 'equip') {
                this.equip(button.dataset.unlockableType);
            } else if (button.dataset.gamificationAction === 'read') {
                this.markRead(button.dataset.notificationId);
            }
        });
        const categories = [...new Set(this.gamification.config.ACHIEVEMENTS.map(item => item.category))];
        categories.forEach(category => {
            const option = document.createElement('option');
            option.value = category;
            option.textContent = categoryLabel(category);
            this.achievementFilter.appendChild(option);
        });
    }

    async open(playerId = null) {
        const players = (await this.store.list('players')).filter(player => player.kind !== 'ai');
        this.playerSelect.replaceChildren();
        players.forEach(player => {
            const option = document.createElement('option');
            option.value = player.id;
            option.textContent = player.displayName;
            this.playerSelect.appendChild(option);
        });
        const selectedPlayerId = playerId || this.activePlayerId;
        this.playerId = players.some(player => player.id === selectedPlayerId)
            ? selectedPlayerId
            : players[0] && players[0].id;
        if (!this.playerId) {
            document.getElementById('gamificationContent').replaceChildren(
                makeElement('p', 'progress-empty', 'Maak eerst een spelersprofiel aan om voortgang bij te houden.')
            );
        } else {
            this.playerSelect.value = this.playerId;
            await this.render();
        }
        this.modal.classList.add('active');
    }

    close() {
        this.modal.classList.remove('active');
    }

    async selectPlayer(playerId) {
        this.playerId = playerId;
        await this.setActivePlayer(playerId);
        await this.render();
    }

    async refreshHome() {
        const players = (await this.store.list('players')).filter(player => player.kind !== 'ai');
        this.homePlayerSelect.replaceChildren();
        players.forEach(player => {
            const option = document.createElement('option');
            option.value = player.id;
            option.textContent = player.displayName;
            this.homePlayerSelect.appendChild(option);
        });
        const saved = await this.store.get('settings', 'activePlayerId');
        this.activePlayerId = players.some(player => player.id === (saved && saved.value))
            ? saved.value
            : players[0] && players[0].id;
        this.homePlayerSelect.value = this.activePlayerId || '';
        if (!this.activePlayerId) {
            this.homeDashboard = null;
            document.getElementById('homeProgressSummary').replaceChildren(
                makeElement('p', 'progress-empty', 'Maak of selecteer een spelersprofiel om voortgang te zien.')
            );
            document.getElementById('homeDailyMissions').replaceChildren();
            document.getElementById('homeRecentActivity').replaceChildren(
                makeElement('p', 'progress-muted', 'Je recente activiteit verschijnt na je eerste sessie.')
            );
            return;
        }
        if (!saved || saved.value !== this.activePlayerId) {
            await this.store.put('settings', { key: 'activePlayerId', value: this.activePlayerId });
        }
        this.homeDashboard = await this.gamification.getDashboard(this.activePlayerId);
        await this.renderHome();
    }

    async setActivePlayer(playerId) {
        if (!playerId || playerId === this.activePlayerId) return;
        this.activePlayerId = playerId;
        await this.store.put('settings', { key: 'activePlayerId', value: playerId });
        await this.refreshHome();
        window.dispatchEvent(new Event('activeplayerchanged'));
    }

    async renderHome() {
        if (!this.homeDashboard) return;
        const { player, progress, missions } = this.homeDashboard;
        const summary = document.getElementById('homeProgressSummary');
        summary.replaceChildren();
        const playerLine = makeElement('p', 'home-active-name', player.displayName);
        playerLine.prepend(PlayerProfiles.avatarElement(player));
        const levelLine = makeElement('p', 'home-level', `Niveau ${progress.level} · ${progress.totalXp} XP`);
        const bar = document.createElement('progress');
        bar.max = progress.nextLevelXp;
        bar.value = progress.currentLevelXp;
        bar.setAttribute('aria-label', 'Voortgang naar het volgende niveau');
        const detail = makeElement('p', 'progress-muted',
            `${progress.currentLevelXp} / ${progress.nextLevelXp} XP naar niveau ${progress.level + 1}`);
        const streak = makeElement('p', 'home-streak',
            `🔥 ${progress.currentStreak} dagen op rij · Beste reeks ${progress.longestStreak}`);
        summary.append(playerLine, levelLine, bar, detail, streak);

        const dailyHost = document.getElementById('homeDailyMissions');
        dailyHost.replaceChildren();
        const dailyMissions = missions.filter(mission => mission.period === 'daily').slice(0, 3);
        if (!dailyMissions.length) {
            dailyHost.appendChild(makeElement('p', 'progress-muted', 'Nieuwe dagmissies verschijnen bij je volgende sessie.'));
        }
        dailyMissions.forEach(mission => {
            const row = makeElement('article', 'home-mission');
            row.appendChild(makeElement('strong', '', mission.title));
            const progress = document.createElement('progress');
            progress.max = mission.target;
            progress.value = mission.progress;
            progress.setAttribute('aria-label', `${mission.progress} van ${mission.target}`);
            row.append(progress, makeElement('small', 'progress-muted',
                `${mission.progress} / ${mission.target}`));
            dailyHost.appendChild(row);
        });

        const sessions = (await this.store.list('gamificationSessions'))
            .filter(session => session.playerId === player.id)
            .sort((left, right) => right.completedAt.localeCompare(left.completedAt))
            .slice(0, 3);
        const activityHost = document.getElementById('homeRecentActivity');
        activityHost.replaceChildren();
        if (!sessions.length) {
            activityHost.appendChild(makeElement('p', 'progress-muted', 'Je recente activiteit verschijnt na je eerste sessie.'));
        }
        sessions.forEach(session => {
            const row = makeElement('article', 'home-activity');
            row.append(
                makeElement('strong', '', formatGameMode(session.gameMode)),
                makeElement('span', '', `${session.visitCount} beurten · ${new Date(session.completedAt).toLocaleDateString()}`)
            );
            activityHost.appendChild(row);
        });
    }

    async render() {
        if (!this.playerId) return;
        this.dashboard = await this.gamification.getDashboard(this.playerId);
        document.getElementById('gamificationNotificationsEnabled').checked =
            this.dashboard.notificationsEnabled;
        this.renderSummary();
        this.renderXpHistory();
        this.renderMissions();
        this.renderAchievements();
        this.renderRecords();
        this.renderCalendar();
        this.renderUnlockables();
        this.renderNotifications();
    }

    renderSummary() {
        const { progress, player } = this.dashboard;
        const host = document.getElementById('gamificationSummary');
        host.replaceChildren();
        host.appendChild(makeElement('h3', '', player.displayName));
        host.appendChild(makeElement('p', 'progress-level', `Niveau ${progress.level} · ${progress.totalXp} totale XP`));
        const progressBar = document.createElement('progress');
        progressBar.max = progress.nextLevelXp;
        progressBar.value = progress.currentLevelXp;
        progressBar.setAttribute('aria-label', 'Voortgang naar het volgende niveau');
        host.appendChild(progressBar);
        host.appendChild(makeElement('p', 'progress-muted',
            `${progress.currentLevelXp} / ${progress.nextLevelXp} XP naar niveau ${progress.level + 1}`));
        host.appendChild(makeElement('p', '', `🔥 ${progress.currentStreak} dagen op rij · Beste reeks: ${progress.longestStreak}`));
        const equipped = progress.equipped || {};
        const title = this.dashboard.unlockables.find(item =>
            item.id === equipped.titleId && item.unlockedAt);
        const badge = this.dashboard.unlockables.find(item =>
            item.id === equipped.badgeId && item.unlockedAt);
        if (title || badge) {
            host.appendChild(makeElement('p', 'progress-cosmetics',
                [badge && `🏅 ${badge.name}`, title && `«${title.name}»`].filter(Boolean).join(' · ')));
        }
    }

    renderXpHistory() {
        const host = document.getElementById('gamificationXpHistory');
        host.replaceChildren();
        if (!this.dashboard.xpHistory.length) {
            host.appendChild(makeElement('p', 'progress-muted', 'Nog geen XP verdiend.'));
            return;
        }
        this.dashboard.xpHistory.forEach(transaction => {
            host.appendChild(makeElement('div', 'progress-record',
                `+${transaction.amount} XP · ${xpSourceLabel(transaction.source)} · ${new Date(transaction.createdAt).toLocaleDateString()}`));
        });
    }

    renderMissions() {
        const host = document.getElementById('gamificationMissions');
        host.replaceChildren();
        const groups = [
            { key: 'daily', title: 'Dagmissies' },
            { key: 'weekly', title: 'Weekmissies' }
        ];
        groups.forEach(group => {
            const section = makeElement('section', 'progress-mission-group');
            section.appendChild(makeElement('h4', '', group.title));
            const missions = this.dashboard.missions.filter(item => item.period === group.key);
            if (!missions.length) section.appendChild(makeElement('p', 'progress-muted', 'Nieuwe missies verschijnen bij je volgende sessie.'));
            missions.forEach(mission => {
                const card = makeElement('article', 'progress-mission');
                card.appendChild(makeElement('strong', '', mission.title));
                card.appendChild(makeElement('p', '', mission.description));
                const bar = document.createElement('progress');
                bar.max = mission.target;
                bar.value = mission.progress;
                bar.setAttribute('aria-label', `${mission.progress} van ${mission.target}`);
                card.appendChild(bar);
                card.appendChild(makeElement('small', mission.completedAt ? 'progress-complete' : 'progress-muted',
                    mission.completedAt
                        ? `Voltooid · +${mission.xpReward + this.gamification.config.XP.missionCompletion} XP`
                        :
                        `${mission.progress} / ${mission.target} · ${mission.xpReward} XP`));
                section.appendChild(card);
            });
            host.appendChild(section);
        });
        const history = document.getElementById('gamificationMissionHistory');
        history.replaceChildren();
        if (this.dashboard.missionHistory.length) {
            history.appendChild(makeElement('h4', '', 'Recent afgerond'));
            this.dashboard.missionHistory.forEach(mission => {
                history.appendChild(makeElement('p', 'progress-muted',
                    `${mission.title} · ${new Date(mission.completedAt).toLocaleDateString()}`));
            });
        }
    }

    renderAchievements() {
        if (!this.dashboard) return;
        const host = document.getElementById('gamificationAchievements');
        host.replaceChildren();
        const category = this.achievementFilter.value;
        const achievements = this.dashboard.achievements.filter(item =>
            !category || item.category === category);
        const unlocked = achievements.filter(item => item.unlockedAt).length;
        host.appendChild(makeElement('p', 'progress-muted',
            `${this.dashboard.unlockedAchievementCount} van ${this.dashboard.achievements.length} prestaties ontgrendeld`));
        achievements.forEach(achievement => {
            const row = makeElement('article',
                `progress-achievement${achievement.unlockedAt ? ' is-unlocked' : ''}`);
            row.appendChild(makeElement('span', 'progress-icon', achievement.icon));
            const detail = makeElement('div', 'progress-achievement-detail');
            detail.appendChild(makeElement('strong', '', achievement.unlockedAt
                ? achievement.name
                : achievement.hidden ? 'Verborgen prestatie' : achievement.name));
            detail.appendChild(makeElement('p', '', achievement.unlockedAt || !achievement.hidden
                ? achievement.description
                : 'Ontgrendel deze prestatie om de uitdaging te onthullen.'));
            if (!achievement.unlockedAt) {
                const bar = document.createElement('progress');
                bar.max = achievement.target;
                bar.value = achievement.progress;
                bar.setAttribute('aria-label', `${achievement.progress} van ${achievement.target}`);
                detail.appendChild(bar);
                detail.appendChild(makeElement('small', 'progress-muted',
                    `${achievement.progress} / ${achievement.target} · ${achievement.xpReward} XP`));
            } else {
                detail.appendChild(makeElement('small', 'progress-complete',
                    `Ontgrendeld · ${new Date(achievement.unlockedAt).toLocaleDateString()}`));
            }
            row.appendChild(detail);
            host.appendChild(row);
        });
        if (!unlocked && !achievements.length) {
            host.appendChild(makeElement('p', 'progress-empty', 'Geen prestaties in deze categorie.'));
        }
    }

    renderRecords() {
        const host = document.getElementById('gamificationRecords');
        host.replaceChildren();
        if (!this.dashboard.personalRecords.length) {
            host.appendChild(makeElement('p', 'progress-muted', 'Je persoonlijke records verschijnen na je eerste voltooide sessie.'));
            return;
        }
        this.dashboard.personalRecords.forEach(record => {
            const row = makeElement('div', 'progress-record');
            row.appendChild(makeElement('strong', '', record.label));
            row.appendChild(makeElement('span', '', `${record.value} · ${formatGameMode(record.gameMode)}`));
            host.appendChild(row);
        });
    }

    renderCalendar() {
        const host = document.getElementById('gamificationCalendar');
        host.replaceChildren();
        const byDate = new Map(this.dashboard.activityDays.map(day => [day.date, day]));
        const today = new Date();
        const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        start.setDate(start.getDate() - 27);
        for (let index = 0; index < 28; index++) {
            const date = new Date(start);
            date.setDate(start.getDate() + index);
            const key = localDateKey(date);
            const day = byDate.get(key);
            const intensity = day ? Math.min(4, Math.max(1, day.sessionsCompleted)) : 0;
            const tile = makeElement('span', `progress-calendar-day activity-${intensity}`);
            tile.textContent = String(date.getDate());
            tile.title = day
                ? `${key}: ${day.sessionsCompleted} sessie(s), ${day.visits} beurten`
                : `${key}: geen voltooide sessie`;
            tile.setAttribute('aria-label', tile.title);
            host.appendChild(tile);
        }
    }

    renderUnlockables() {
        const host = document.getElementById('gamificationUnlockables');
        host.replaceChildren();
        ['title', 'badge'].forEach(type => {
            const field = makeElement('label', 'progress-equip-field');
            field.appendChild(makeElement('span', '', type === 'title' ? 'Titel uitrusten' : 'Badge uitrusten'));
            const select = document.createElement('select');
            select.dataset.unlockableType = type;
            const empty = document.createElement('option');
            empty.value = '';
            empty.textContent = 'Geen';
            select.appendChild(empty);
            this.dashboard.unlockables.filter(item => item.type === type && item.unlockedAt)
                .forEach(item => {
                    const option = document.createElement('option');
                    option.value = item.id;
                    option.textContent = item.name;
                    select.appendChild(option);
                });
            const equippedKey = `${type}Id`;
            select.value = this.dashboard.progress.equipped &&
                this.dashboard.progress.equipped[equippedKey] || '';
            const button = makeElement('button', 'btn-secondary', 'Uitrusten');
            button.type = 'button';
            button.dataset.gamificationAction = 'equip';
            button.dataset.unlockableType = type;
            field.append(select, button);
            host.appendChild(field);
        });
        const list = makeElement('div', 'progress-unlockable-list');
        this.dashboard.unlockables.forEach(item => {
            const card = makeElement('span',
                `progress-unlockable${item.unlockedAt ? ' is-unlocked' : ''}`);
            card.textContent = item.unlockedAt ? item.name : '🔒';
            card.title = item.unlockedAt ? item.name : 'Nog niet ontgrendeld';
            list.appendChild(card);
        });
        host.appendChild(list);
    }

    renderNotifications() {
        const host = document.getElementById('gamificationNotifications');
        host.replaceChildren();
        if (!this.dashboard.notifications.length) {
            host.appendChild(makeElement('p', 'progress-muted', 'Geen nieuwe meldingen.'));
            return;
        }
        this.dashboard.notifications.slice(0, 10).forEach(notification => {
            const row = makeElement('article', 'progress-notification');
            row.appendChild(makeElement('p', '', notification.message));
            const button = makeElement('button', 'btn-secondary', 'Gelezen');
            button.type = 'button';
            button.dataset.gamificationAction = 'read';
            button.dataset.notificationId = notification.id;
            row.appendChild(button);
            host.appendChild(row);
        });
    }

    async equip(type) {
        const select = document.querySelector(`#gamificationUnlockables select[data-unlockable-type="${type}"]`);
        if (!select) return;
        try {
            await this.gamification.equip(this.playerId, select.value, type);
            await this.render();
            showToast('Cosmetische beloning uitgerust.');
        } catch (error) {
            console.error('Cosmetische beloning kon niet worden uitgerust:', error);
            showToast(error.message || 'Cosmetische beloning kon niet worden uitgerust.', 'error');
        }
    }

    async markRead(id) {
        try {
            await this.gamification.markNotificationRead(id);
            await this.render();
        } catch (error) {
            console.error('Voortgangsmelding kon niet worden bijgewerkt:', error);
            showToast('Voortgangsmelding kon niet worden bijgewerkt.', 'error');
        }
    }

    showError(message, error) {
        console.error(message, error);
        showToast(message, 'error');
    }
}

function makeElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined && text !== null) element.textContent = text;
    return element;
}

function categoryLabel(category) {
    return {
        games: 'Spellen',
        training: 'Training',
        scoring: 'Scores',
        x01: 'X01',
        'half-it': 'Half-It',
        accuracy: 'Dartdetails',
        streaks: 'Streaks',
        arcade: 'Arcade',
        missions: 'Missies',
        records: 'Records'
    }[category] || category;
}

function formatGameMode(gameMode) {
    return {
        x01: 'X01',
        'half-it': 'Half-It',
        'pro-practice': 'Practice Like a Pro',
        'checkout-trainer': 'Checkout Trainer',
        survival: 'Survival',
        'boss-battle': 'Boss Battle',
        'tower-climb': 'Tower Climb',
        'combo-rush': 'Combo Rush',
        sniper: 'Sniper',
        'capture-board': 'Capture the Board',
        'treasure-hunt': 'Treasure Hunt',
        'time-attack': 'Time Attack'
    }[gameMode] || gameMode;
}

function xpSourceLabel(source) {
    return {
        'session-completion': 'Sessie voltooid',
        'mission-completion': 'Missie voltooid',
        achievement: 'Prestatie ontgrendeld',
        'personal-record': 'Persoonlijk record',
        'streak-milestone': 'Streakmijlpaal'
    }[source] || source;
}

function localDateKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

if (typeof window !== 'undefined') window.DartLabGamificationUI = DartLabGamificationUI;
