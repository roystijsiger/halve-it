/* Offline progression projections driven by completed and corrected sessions. */

class DartLabGamification {
    constructor(store, eventBus, config = DartLabGamificationConfig) {
        if (!store || !eventBus) throw new TypeError('Gamification vereist de lokale database en eventbus.');
        this.store = store;
        this.eventBus = eventBus;
        this.config = config;
        this.subscriptions = [];
    }

    async init() {
        const players = (await this.store.list('players')).filter(player => player.kind !== 'ai');
        for (const player of players) await this.ensurePlayer(player);

        let launchMarker = await this.store.get('settings', 'gamification-enabled-since');
        if (!launchMarker) {
            launchMarker = { key: 'gamification-enabled-since', value: new Date().toISOString() };
            await this.store.put('settings', launchMarker);
        }
        this.subscribeSafely('game.completed', event => this.handleCompletion(event));
        this.subscribeSafely('training.completed', event => this.handleCompletion(event));
        this.subscribeSafely('visit.corrected', event => this.handleCorrection(event));
        this.subscribeSafely('dart.corrected', event => this.handleCorrection(event));

        const [domainEvents, sessions, gameSessions] = await Promise.all([
            this.store.list('events'),
            this.store.list('gamificationSessions'),
            this.store.list('gameSessions')
        ]);
        const sessionIdsWithProgress = new Set(sessions.map(record => record.sessionId));
        const completedSessionIds = new Set(gameSessions.filter(session => session.status === 'completed')
            .map(session => session.id));
        const pendingEvents = domainEvents.filter(event => {
            if (event.occurredAt <= launchMarker.value) return false;
            if (['game.completed', 'training.completed'].includes(event.type)) {
                return event.payload.status === 'completed';
            }
            return ['visit.corrected', 'dart.corrected'].includes(event.type) &&
                (sessionIdsWithProgress.has(event.sessionId) || completedSessionIds.has(event.sessionId));
        }).sort((left, right) => left.occurredAt.localeCompare(right.occurredAt));
        for (const event of pendingEvents) {
            if (await this.store.get('processedGamificationEvents', event.eventId)) continue;
            try {
                if (['game.completed', 'training.completed'].includes(event.type)) {
                    await this.handleCompletion(event);
                } else {
                    await this.handleCorrection(event);
                }
            } catch (error) {
                this.reportProgressError(error);
            }
        }
        for (const player of players) {
            try {
                await this.backfillCosmeticAchievements(player.id);
            } catch (error) {
                this.reportProgressError(error);
            }
        }
        try {
            await this.flushOutbox();
        } catch (error) {
            this.reportProgressError(error);
        }
    }

    subscribeSafely(type, handler) {
        this.subscriptions.push(this.eventBus.subscribe(type, async event => {
            try {
                await handler(event);
            } catch (error) {
                this.reportProgressError(error);
            }
        }));
    }

    reportProgressError(error) {
        console.error('Lokale voortgang kon niet worden bijgewerkt:', error);
        if (typeof showToast === 'function') {
            showToast('Voortgang is tijdelijk niet bijgewerkt. DartLab probeert dit opnieuw bij de volgende start.', 'error');
        }
    }

    async ensurePlayer(player) {
        if (!player || !player.id || player.kind === 'ai') return null;
        let progress = await this.store.get('playerProgress', player.id);
        if (!progress) {
            progress = {
                id: player.id,
                playerId: player.id,
                totalXp: 0,
                level: 1,
                currentLevelXp: 0,
                nextLevelXp: this.config.xpForLevel(1),
                currentStreak: 0,
                longestStreak: 0,
                lastTrainingDate: null,
                trainingDays: 0,
                streakMilestonesUnlocked: [],
                equipped: { titleId: null, badgeId: null },
                updatedAt: new Date().toISOString()
            };
            await this.store.put('playerProgress', progress);
        }
        await this.ensureMissionAssignments(player, progress);
        return progress;
    }

    async cosmeticEvidence() {
        const [sessions, participants, visits, darts, results, events] = await Promise.all([
            this.store.list('gameSessions'), this.store.list('gameParticipants'),
            this.store.list('visits'), this.store.list('dartThrows'),
            this.store.list('gameResults'), this.store.list('events')
        ]);
        return { sessions, participants, visits, darts, results, events };
    }

    async cosmeticMetrics(playerId) {
        return cosmeticMetrics(playerId, await this.cosmeticEvidence());
    }

    async backfillCosmeticAchievements(playerId) {
        const marker = `cosmetic-achievements-v1:${playerId}`;
        if (await this.store.get('processedGamificationEvents', marker)) return false;
        const player = await this.store.get('players', playerId);
        if (!player || player.kind === 'ai') return false;
        const state = await this.ensurePlayer(player);
        const evidence = await this.cosmeticEvidence();
        const summaries = evidence.sessions.filter(session => session.status === 'completed' &&
            evidence.participants.some(participant => participant.sessionId === session.id &&
                participant.playerId === playerId && participant.role !== 'ai'));
        const event = {
            eventId: marker,
            sessionId: summaries.length ? summaries[summaries.length - 1].id : marker,
            occurredAt: new Date().toISOString()
        };
        const records = createRecordBatch();
        const saved = (await this.store.list('achievementProgress')).filter(row => row.playerId === playerId);
        evaluateAchievements(playerId, cosmeticMetrics(playerId, evidence), saved, event, records, state, {
            ...this.config, ACHIEVEMENTS: this.config.ACHIEVEMENTS.filter(definition => definition.cosmetic)
        });
        const committed = await this.store.commitGamificationEvent(marker, records.collections, records.deleteIds);
        if (committed) await this.flushOutbox();
        return committed;
    }

    async ensureMissionAssignments(player, progress) {
        const now = new Date();
        const date = localDateKey(now);
        const week = localWeekKey(now);
        const all = await this.store.list('gamificationSessions');
        const playerSessions = all.filter(record => record.playerId === player.id);
        const hasDetailedDarts = playerSessions.some(record => record.doubles > 0 || record.triples > 0);
        const highestVisit = playerSessions.reduce((highest, record) =>
            Math.max(highest, record.highVisitScore || 0), 0);
        const isExperienced = playerSessions.length >= 10;
        const recentSessions = playerSessions.slice().sort((left, right) =>
            right.completedAt.localeCompare(left.completedAt)).slice(0, 10);
        const recentVisitCount = recentSessions.reduce((sum, record) => sum + record.visitCount, 0);
        const recentAverage = recentVisitCount
            ? recentSessions.reduce((sum, record) => sum + (record.visitScoreTotal || 0), 0) / recentVisitCount
            : null;
        const targetFactor = playerSessions.length < 5 || (recentAverage !== null && recentAverage < 35)
            ? 0.6
            : playerSessions.length < 20 || (recentAverage !== null && recentAverage < 50) ? 0.8 : 1;
        const existing = await this.store.list('missions');
        const required = [
            { period: 'daily', key: date, templates: this.config.DAILY_MISSIONS },
            { period: 'weekly', key: week, templates: this.config.WEEKLY_MISSIONS }
        ];
        for (const group of required) {
            const assigned = existing.filter(mission => mission.playerId === player.id &&
                mission.period === group.period && mission.periodKey === group.key);
            if (assigned.length >= 3) continue;
            const available = group.templates.filter(template =>
                (!template.requiresDetailedDarts || hasDetailedDarts) &&
                (isExperienced || !['daily-180', 'weekly-maximums', 'weekly-visits'].includes(template.id)) &&
                (template.threshold !== 180 || highestVisit >= 140));
            const seed = hashString(`${player.id}:${group.key}:${group.period}`);
            const selected = [];
            const slots = Math.max(0, 3 - assigned.length);
            for (let offset = 0; selected.length < slots && offset < available.length; offset++) {
                const template = available[(seed + offset) % available.length];
                if (!selected.some(item => item.id === template.id) &&
                    !assigned.some(item => item.templateId === template.id)) selected.push(template);
            }
            for (const template of selected) {
                const startsAt = group.period === 'daily' ? localDateStart(now) : localWeekStart(now);
                const end = new Date(startsAt);
                end.setDate(end.getDate() + (group.period === 'daily' ? 1 : 7));
                const target = Math.max(1, Math.ceil(template.target * targetFactor));
                const threshold = template.threshold === 140 && highestVisit < 100
                    ? 100 : template.threshold;
                const description = template.description
                    .replace(/\{target\}/g, String(target))
                    .replace(/\{threshold\}/g, String(threshold));
                await this.store.put('missions', {
                    id: `${player.id}:${group.period}:${group.key}:${template.id}`,
                    playerId: player.id,
                    templateId: template.id,
                    title: template.title,
                    description,
                    objective: template.objective,
                    target,
                    threshold,
                    gameMode: template.gameMode,
                    period: group.period,
                    periodKey: group.key,
                    startsAt: startsAt.toISOString(),
                    expiresAt: end.toISOString(),
                    xpReward: template.xpReward,
                    progress: 0,
                    completedAt: null,
                    createdAt: now.toISOString()
                });
            }
        }
        return progress;
    }

    async handleCompletion(event) {
        if (!event || !event.eventId || !event.sessionId ||
            (event.payload && event.payload.status && event.payload.status !== 'completed')) return false;
        if (await this.store.get('processedGamificationEvents', event.eventId)) return false;
        const session = await this.store.get('gameSessions', event.sessionId);
        if (!session || session.status !== 'completed') return false;

        const [participants, allVisits, allDarts, allResults, allEvents, allSessions, gameSessions] = await Promise.all([
            this.store.list('gameParticipants'),
            this.store.list('visits'),
            this.store.list('dartThrows'),
            this.store.list('gameResults'),
            this.store.list('events'),
            this.store.list('gamificationSessions'),
            this.store.list('gameSessions')
        ]);
        const sessionPlayers = participants.filter(participant =>
            participant.sessionId === event.sessionId && participant.playerId &&
            participant.role !== 'ai');
        const playerIds = [...new Set(sessionPlayers.map(participant => participant.playerId))];
        for (const playerId of playerIds) {
            const player = await this.store.get('players', playerId);
            if (!player || player.kind === 'ai') continue;
            await this.ensurePlayer(player);
        }
        const records = createRecordBatch();
        const notifications = [];
        for (const playerId of playerIds) {
            const player = await this.store.get('players', playerId);
            if (!player || player.kind === 'ai') continue;
            const summary = summarizeSession(
                session, playerId, allVisits, allDarts, allResults, allEvents, event.occurredAt
            );
            const prior = allSessions.filter(record => record.playerId === playerId);
            const summaries = [...prior.filter(record => record.sessionId !== session.id), summary];
            const state = await this.store.get('playerProgress', playerId);
            const previousXp = state.totalXp;
            const previousStreak = state.currentStreak;
            const sessionDate = localDateKey(new Date(event.occurredAt));
            updateStreak(state, sessionDate);
            state.trainingDays = Math.max(state.trainingDays || 0, countUniqueDates(summaries));

            records.collections.gamificationSessions.push(summary);
            const dailyId = `${playerId}:${sessionDate}`;
            const daily = await this.store.get('activityDays', dailyId) || {
                id: dailyId,
                playerId,
                date: sessionDate,
                sessionsCompleted: 0,
                trainingSessions: 0,
                visits: 0,
                darts: 0,
                xpEarned: 0
            };
            daily.sessionsCompleted++;
            if (summary.isTraining) daily.trainingSessions++;
            daily.visits += summary.visitCount;
            daily.darts += summary.knownDarts;
            daily.updatedAt = event.occurredAt;
            records.collections.activityDays.push(daily);

            const ownedRecords = (await this.store.list('personalRecords'))
                .filter(record => record.playerId === playerId);
            const oldRecordIds = new Set(ownedRecords.map(record => record.id));
            const recordProjection = projectRecords(summaries);
            summary.recordsImproved = recordProjection.improvedBySession[summary.id] || 0;
            for (const record of recordProjection.records) {
                records.collections.personalRecords.push({
                    ...record,
                    id: `${playerId}:${record.recordKey}`,
                    playerId
                });
                oldRecordIds.delete(`${playerId}:${record.recordKey}`);
            }
            records.deleteIds.personalRecords.push(...oldRecordIds);
            if (summary.recordsImproved) {
                for (let index = 0; index < summary.recordsImproved; index++) {
                    awardXp(records, event, playerId, state, this.config.XP.personalRecord,
                        `record-${summary.id}-${index}`, 'personal-record');
                }
                addProgressEvent(records, event, playerId, 'personal_record.improved',
                    { count: summary.recordsImproved }, `records-${summary.id}`);
                records.notifications.push({
                    playerId,
                    xpEarned: summary.recordsImproved * this.config.XP.personalRecord,
                    unlocks: [`${summary.recordsImproved} persoonlijk(e) record(s) verbeterd`]
                });
            }

            const missions = (await this.store.list('missions'))
                .filter(mission => mission.playerId === playerId);
            const missionResult = updateMissions(
                missions, [summary], event, records, playerId, state, this.config
            );
            records.notifications.push(...missionResult.notifications);
            const allMissions = [...missions.filter(mission =>
                !missionResult.updated.some(updated => updated.id === mission.id)), ...missionResult.updated];
            const previousProgress = await this.store.list('achievementProgress');
            const playerProgress = previousProgress.filter(progress => progress.playerId === playerId);
            const metrics = summarizeMetrics(
                summaries,
                allMissions.filter(mission => mission.completedAt),
                state
            );
            Object.assign(metrics, cosmeticMetrics(playerId, {
                sessions: gameSessions, participants, visits: allVisits, darts: allDarts,
                results: allResults, events: allEvents
            }));
            evaluateAchievements(
                playerId, metrics, playerProgress, event, records, state, this.config
            );

            const baseXp = this.config.XP.sessionCompletion[session.gameMode] || 10;
            const sessionXp = session.gameMode === 'boss-battle'
                ? Math.ceil(baseXp * Math.min(1, summary.knownDarts / this.config.XP.bossBattleFullXpDarts))
                : session.gameMode === 'tower-climb'
                    ? Math.ceil(baseXp * Math.min(1, summary.knownDarts / this.config.XP.towerClimbFullXpDarts))
                    : session.gameMode === 'combo-rush'
                        ? Math.ceil(baseXp * Math.min(1, summary.knownDarts / this.config.XP.comboRushFullXpDarts))
                        : session.gameMode === 'sniper'
                            ? Math.ceil(baseXp * Math.min(1, summary.knownDarts / this.config.XP.sniperFullXpDarts))
                            : session.gameMode === 'capture-board'
                                ? Math.ceil(baseXp * Math.min(1, summary.knownDarts / this.config.XP.captureBoardFullXpDarts))
                                : session.gameMode === 'treasure-hunt'
                                    ? Math.ceil(baseXp * Math.min(1, summary.knownDarts / this.config.XP.treasureHuntFullXpDarts))
                                    : session.gameMode === 'time-attack'
                                        ? Math.ceil(baseXp * Math.min(1, summary.knownDarts / this.config.XP.timeAttackFullXpDarts))
                                        : baseXp;
            awardXp(records, event, playerId, state,
                sessionXp,
                `session-${session.id}`, 'session-completion');
            evaluateStreakMilestones(state, previousStreak, event, records, playerId, this.config);
            updateLevel(state, previousXp, records, event, playerId, this.config);
            const ownedUnlockables = (await this.store.list('unlockables'))
                .filter(item => item.playerId === playerId);
            evaluateUnlockables(
                playerId, metrics, records.collections.achievementProgress, ownedUnlockables,
                event, records, state, this.config
            );
            daily.xpEarned += state.totalXp - previousXp;
            notifications.push(makeNotification(event, playerId, player.displayName,
                state.totalXp - previousXp, records, this.config));
            records.collections.playerProgress.push(state);
        }
        records.collections.gamificationNotifications.push(...notifications);
        if (!(await this.store.commitGamificationEvent(event.eventId, records.collections, records.deleteIds))) return false;
        await this.flushOutbox();
        await this.showCompletionNotifications(notifications);
        return true;
    }

    async handleCorrection(event) {
        if (!event || !event.eventId || !event.sessionId ||
            await this.store.get('processedGamificationEvents', event.eventId)) return false;
        const session = await this.store.get('gameSessions', event.sessionId);
        if (!session || session.status !== 'completed') return false;
        const allSessionRecords = await this.store.list('gamificationSessions');
        const affected = allSessionRecords.filter(record => record.sessionId === event.sessionId);
        const [allVisits, allDarts, allResults, allEvents, gameSessions, participants] = await Promise.all([
            this.store.list('visits'),
            this.store.list('dartThrows'),
            this.store.list('gameResults'),
            this.store.list('events'),
            this.store.list('gameSessions'),
            this.store.list('gameParticipants')
        ]);
        const evidence = {
            sessions: gameSessions, participants, visits: allVisits, darts: allDarts,
            results: allResults, events: allEvents
        };
        const records = createRecordBatch();
        const notifications = [];
        for (const oldSummary of affected) {
            const player = await this.store.get('players', oldSummary.playerId);
            if (!player) continue;
            const correctedSummary = summarizeSession(
                session, player.id, allVisits, allDarts, allResults, allEvents, oldSummary.completedAt
            );
            let summaries = allSessionRecords.filter(record => record.playerId === player.id).map(record =>
                record.id === oldSummary.id ? correctedSummary : record);
            const ownedRecords = (await this.store.list('personalRecords'))
                .filter(record => record.playerId === player.id);
            const existingIds = new Set(ownedRecords.map(record => record.id));
            const projection = projectRecords(summaries);
            summaries = summaries.map(summary => ({
                ...summary,
                recordsImproved: projection.improvedBySession[summary.id] || 0
            }));
            for (const record of projection.records) {
                records.collections.personalRecords.push({ ...record, id: `${player.id}:${record.recordKey}`, playerId: player.id });
                existingIds.delete(`${player.id}:${record.recordKey}`);
            }
            records.deleteIds.personalRecords.push(...existingIds);
            const state = await this.store.get('playerProgress', player.id);
            const previousXp = state.totalXp;
            records.collections.gamificationSessions.push(...summaries);
            const newRecords = projection.records.filter(record => {
                const previous = ownedRecords.find(item => item.recordKey === record.recordKey);
                return !previous || (record.lowerIsBetter
                    ? record.value < previous.value : record.value > previous.value);
            });
            newRecords.forEach((record, index) => {
                awardXp(records, event, player.id, state, this.config.XP.personalRecord,
                    `record-correction-${record.recordKey}-${index}`, 'personal-record');
            });
            if (newRecords.length) {
                addProgressEvent(records, event, player.id, 'personal_record.improved',
                    { count: newRecords.length }, `correction-records-${event.eventId}`);
                records.notifications.push({
                    playerId: player.id,
                    xpEarned: newRecords.length * this.config.XP.personalRecord,
                    unlocks: [`${newRecords.length} persoonlijk(e) record(s) verbeterd`]
                });
            }

            const playerMissions = (await this.store.list('missions'))
                .filter(mission => mission.playerId === player.id);
            const missionResult = updateMissions(
                playerMissions, summaries.filter(item => isWithinPeriod(item.completedAt, playerMissions)),
                event, records, player.id, state, this.config, { allowRegression: true }
            );
            records.notifications.push(...missionResult.notifications);
            const mergedMissions = playerMissions.map(mission =>
                missionResult.updated.find(updated => updated.id === mission.id) || mission);

            const oldAchievements = (await this.store.list('achievementProgress'))
                .filter(progress => progress.playerId === player.id);
            const metrics = summarizeMetrics(summaries, mergedMissions.filter(mission => mission.completedAt), state);
            Object.assign(metrics, cosmeticMetrics(player.id, evidence));
            evaluateAchievements(
                player.id, metrics, oldAchievements, event, records, state, this.config
            );
            updateLevel(state, previousXp, records, event, player.id, this.config);
            const ownedUnlockables = (await this.store.list('unlockables'))
                .filter(item => item.playerId === player.id);
            evaluateUnlockables(
                player.id, metrics, records.collections.achievementProgress, ownedUnlockables,
                event, records, state, this.config
            );
            const sessionDate = localDateKey(new Date(oldSummary.completedAt));
            const dailyId = `${player.id}:${sessionDate}`;
            const daySummaries = summaries.filter(item =>
                localDateKey(new Date(item.completedAt)) === sessionDate);
            const daily = await this.store.get('activityDays', dailyId);
            if (daily) {
                daily.visits = daySummaries.reduce((sum, item) => sum + item.visitCount, 0);
                daily.darts = daySummaries.reduce((sum, item) => sum + item.knownDarts, 0);
                daily.updatedAt = event.occurredAt;
                records.collections.activityDays.push(daily);
            }
            records.collections.playerProgress.push(state);
            const earnedXp = state.totalXp - previousXp;
            if (earnedXp || records.notifications.some(item => item.playerId === player.id)) {
                notifications.push(makeNotification(event, player.id, player.displayName, earnedXp, records));
            }
        }
        const affectedIds = new Set(affected.map(summary => summary.playerId));
        const historicalPlayers = new Set(participants.filter(participant =>
            participant.sessionId === event.sessionId && participant.playerId &&
            participant.role !== 'ai' && !affectedIds.has(participant.playerId))
            .map(participant => participant.playerId));
        for (const playerId of historicalPlayers) {
            const player = await this.store.get('players', playerId);
            if (!player || player.kind === 'ai') continue;
            const state = await this.ensurePlayer(player);
            const saved = (await this.store.list('achievementProgress')).filter(row => row.playerId === playerId);
            evaluateAchievements(playerId, cosmeticMetrics(playerId, evidence), saved, event, records, state, {
                ...this.config, ACHIEVEMENTS: this.config.ACHIEVEMENTS.filter(definition => definition.cosmetic)
            });
        }
        if (!affected.length && !historicalPlayers.size) return false;
        records.collections.gamificationNotifications.push(...notifications);
        const committed = await this.store.commitGamificationEvent(event.eventId, records.collections, records.deleteIds);
        if (!committed) return false;
        await this.flushOutbox();
        await this.showCompletionNotifications(notifications);
        return true;
    }

    async getDashboard(playerId) {
        const player = await this.store.get('players', playerId);
        if (!player) throw new Error('Spelersprofiel bestaat niet meer.');
        const progress = await this.ensurePlayer(player);
        const [missions, achievements, records, activityDays, unlockables, notifications, xpTransactions] = await Promise.all([
            this.store.list('missions'),
            this.store.list('achievementProgress'),
            this.store.list('personalRecords'),
            this.store.list('activityDays'),
            this.store.list('unlockables'),
            this.store.list('gamificationNotifications'),
            this.store.list('xpTransactions')
        ]);
        const unlockedAchievements = achievements.filter(item =>
            item.playerId === playerId && item.unlockedAt);
        const currentDate = localDateKey(new Date());
        const currentWeek = localWeekKey(new Date());
        const currentMissions = missions.filter(item => item.playerId === playerId &&
            ((item.period === 'daily' && item.periodKey === currentDate) ||
                (item.period === 'weekly' && item.periodKey === currentWeek)));
        const missionHistory = missions.filter(item => item.playerId === playerId && item.completedAt)
            .sort((left, right) => right.completedAt.localeCompare(left.completedAt)).slice(0, 10);
        const achievementRows = this.config.ACHIEVEMENTS.map(definition => {
            const saved = achievements.find(item =>
                item.playerId === playerId && item.achievementId === definition.id);
            return { ...definition, progress: saved ? saved.progress : 0, unlockedAt: saved && saved.unlockedAt };
        });
        const earnedUnlockables = unlockables.filter(item => item.playerId === playerId && item.unlockedAt);
        const availableUnlockables = this.config.UNLOCKABLES.map(definition => {
            const saved = earnedUnlockables.find(item => item.unlockableId === definition.id);
            return { ...definition, unlockedAt: saved && saved.unlockedAt };
        });
        const sortedDays = activityDays.filter(item => item.playerId === playerId)
            .sort((left, right) => left.date.localeCompare(right.date));
        const displayProgress = { ...progress };
        if (progress.lastTrainingDate &&
            dateDifferenceInDays(progress.lastTrainingDate, currentDate) > 1) {
            displayProgress.currentStreak = 0;
        }
        const unread = notifications.filter(item => item.playerId === playerId && !item.readAt)
            .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
        const setting = await this.store.get('settings', 'gamificationNotificationsEnabled');
        return {
            player,
            progress: displayProgress,
            missions: currentMissions,
            missionHistory,
            achievements: achievementRows,
            unlockedAchievementCount: unlockedAchievements.length,
            personalRecords: records.filter(item => item.playerId === playerId)
                .sort((left, right) => right.value - left.value),
            activityDays: sortedDays.slice(-28),
            unlockables: availableUnlockables,
            xpHistory: xpTransactions.filter(item => item.playerId === playerId)
                .sort((left, right) => right.createdAt.localeCompare(left.createdAt)).slice(0, 10),
            notifications: unread,
            notificationsEnabled: !setting || setting.value !== false
        };
    }

    async equip(playerId, unlockableId, type) {
        if (!unlockableId && ['title', 'badge'].includes(type)) {
            const progress = await this.store.get('playerProgress', playerId);
            if (!progress) throw new Error('Spelersvoortgang bestaat niet meer.');
            progress.equipped = { ...progress.equipped, [`${type}Id`]: null };
            progress.updatedAt = new Date().toISOString();
            await this.store.put('playerProgress', progress);
            return progress;
        }
        const definition = this.config.UNLOCKABLES.find(item => item.id === unlockableId);
        if (!definition || definition.type !== type) throw new RangeError('Onbekende cosmetische beloning.');
        const unlocked = (await this.store.list('unlockables')).some(item =>
            item.playerId === playerId && item.unlockableId === unlockableId && item.unlockedAt);
        if (!unlocked) throw new Error('Deze cosmetische beloning is nog niet ontgrendeld.');
        const progress = await this.store.get('playerProgress', playerId);
        if (!progress) throw new Error('Spelersvoortgang bestaat niet meer.');
        progress.equipped = { ...progress.equipped, [`${definition.type}Id`]: unlockableId };
        progress.updatedAt = new Date().toISOString();
        await this.store.put('playerProgress', progress);
        return progress;
    }

    async markNotificationRead(id) {
        const notification = await this.store.get('gamificationNotifications', id);
        if (!notification) return false;
        notification.readAt = new Date().toISOString();
        await this.store.put('gamificationNotifications', notification);
        return true;
    }

    async flushOutbox() {
        const queued = (await this.store.list('progressionOutbox'))
            .filter(item => !item.deliveredAt)
            .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
        for (const item of queued) {
            await this.eventBus.dispatchPersisted(item.event);
            item.deliveredAt = new Date().toISOString();
            await this.store.put('progressionOutbox', item);
        }
    }

    async showCompletionNotifications(notifications) {
        if (typeof showToast !== 'function' || !notifications.length) return;
        const setting = await this.store.get('settings', 'gamificationNotificationsEnabled');
        if (setting && setting.value === false) return;
        notifications.forEach(notification => {
            const unlockText = notification.unlocks.length
                ? ` · ${notification.unlocks.slice(0, 2).join(', ')}${notification.unlocks.length > 2 ? '…' : ''}`
                : '';
            showToast(`${notification.playerName}: +${notification.xpEarned} XP${unlockText}`);
        });
    }
}

function createRecordBatch() {
    return {
        collections: {
            playerProgress: [],
            xpTransactions: [],
            achievementProgress: [],
            missions: [],
            personalRecords: [],
            activityDays: [],
            unlockables: [],
            gamificationSessions: [],
            progressionOutbox: [],
            gamificationNotifications: [],
            events: []
        },
        deleteIds: { personalRecords: [] },
        notifications: []
    };
}

function summarizeSession(session, playerId, visits, darts, results, events, completedAt) {
    const playerVisits = visits.filter(visit => visit.sessionId === session.id &&
        visit.playerId === playerId && visit.outcome !== 'undone');
    const scoredVisits = playerVisits.filter(visit => Number.isFinite(visit.visitPoints) &&
        visit.visitPoints >= 0 && visit.scoreSource !== 'unknown');
    const playerDarts = darts.filter(dart => dart.sessionId === session.id &&
        dart.playerId === playerId && dart.source === 'recorded');
    const playerResults = results.filter(result => result.sessionId === session.id &&
        result.playerId === playerId);
    const visitIds = new Set(playerVisits.map(visit => visit.id));
    const countedDarts = playerDarts.filter(dart => visitIds.has(dart.visitId));
    const actionDarts = recordedActionDarts(session.id, playerId, events);
    const modeResults = playerResults.map(result => result.data || {});
    const bobResult = session.gameMode === 'pro-practice'
        ? modeResults.find(result => result.mode === 'bob' && Number.isFinite(result.score) &&
            Number.isInteger(result.startingScore) && typeof result.continueBelowZero === 'boolean')
        : null;
    const clockResult = session.gameMode === 'pro-practice'
        ? modeResults.find(result => result.mode === 'around-clock' &&
            result.completedAllTargets === true && Number.isInteger(result.darts) && result.darts > 0 &&
            ['single', 'double', 'triple', 'any'].includes(result.targetType) &&
            Number.isInteger(result.requiredHits) && result.requiredHits >= 1 && result.requiredHits <= 10 &&
            Number.isInteger(result.dartLimit) && result.dartLimit >= 0 && result.dartLimit <= 10000 &&
            Number.isInteger(result.minutes) && result.minutes >= 0 && result.minutes <= 180 &&
            typeof result.bullFinish === 'boolean')
        : null;
    const catch40Result = session.gameMode === 'pro-practice'
        ? modeResults.find(result => result.mode === 'catch-40' && result.completedAllTargets === true &&
            Number.isInteger(result.score) && result.score >= 0 && result.score <= 120)
        : null;
    const challenge121Result = session.gameMode === 'pro-practice'
        ? modeResults.find(result => result.mode === 'challenge-121' &&
            Number.isInteger(result.initialTarget) && result.initialTarget >= 2 &&
            Number.isInteger(result.maximumTarget) && result.maximumTarget >= result.initialTarget &&
            result.maximumTarget <= 501 && Number.isInteger(result.dartLimit) &&
            result.dartLimit >= 1 && result.dartLimit <= 99 &&
            Number.isInteger(result.maximumAttempts) && result.maximumAttempts >= 1 &&
            result.maximumAttempts <= 10000 && Number.isInteger(result.score) &&
            result.score >= result.initialTarget && result.score <= result.maximumTarget)
        : null;
    const jdcResult = session.gameMode === 'pro-practice'
        ? modeResults.find(result => result.mode === 'jdc-challenge' &&
            result.ruleset === 'jdc-shanghai-10-15-doubles-16-20-v1' &&
            result.completedAllStages === true && Number.isInteger(result.score) &&
            result.score >= 0 && result.score <= 3190)
        : null;
    const scoringResult = session.gameMode === 'pro-practice'
        ? modeResults.find(result => result.mode === 'scoring-challenge' &&
            result.completedAllDarts === true && [30, 60, 100].includes(result.dartLimit) &&
            ['any', '20', '19', 'random'].includes(result.scoringTarget) &&
            Number.isInteger(result.score) && result.score >= 0 && result.score <= result.dartLimit * 60)
        : null;
    const survivalResult = session.gameMode === 'survival'
        ? modeResults.find(result => result.mode === 'survival' && result.lives === 0 &&
            ['beginner', 'amateur', 'intermediate', 'advanced', 'professional'].includes(result.difficulty) &&
            Number.isInteger(result.startingLives) && result.startingLives >= 1 && result.startingLives <= 10 &&
            Number.isInteger(result.score) && result.score >= 0)
        : null;
    const bossResult = session.gameMode === 'boss-battle'
        ? modeResults.find(result => result.mode === 'boss-battle' &&
            ['guardian', 'knight', 'titan', 'king', 'shifter'].includes(result.bossId) &&
            ['beginner', 'amateur', 'intermediate', 'advanced', 'professional'].includes(result.difficulty) &&
            typeof result.bossWon === 'boolean' && Number.isInteger(result.darts) && result.darts > 0)
        : null;
    const towerResult = session.gameMode === 'tower-climb'
        ? modeResults.find(result => result.mode === 'tower-climb' &&
            ['beginner', 'amateur', 'intermediate', 'advanced', 'professional'].includes(result.difficulty) &&
            [0, 10, 25, 50].includes(result.floorLimit) &&
            Number.isInteger(result.highestFloor) && result.highestFloor >= 1 &&
            (!result.floorLimit || result.highestFloor <= result.floorLimit) &&
            Number.isInteger(result.completedFloors) && result.completedFloors >= 0 &&
            Number.isInteger(result.failedChallenges) && result.failedChallenges >= 0 &&
            Number.isInteger(result.darts) && result.darts > 0)
        : null;
    const comboResult = session.gameMode === 'combo-rush'
        ? modeResults.find(result => result.mode === 'combo-rush' &&
            ['beginner', 'amateur', 'intermediate', 'advanced', 'professional'].includes(result.difficulty) &&
            [10, 20, 30].includes(result.roundLimit) &&
            result.completedRounds === result.roundLimit &&
            Number.isInteger(result.score) && result.score >= 0 && result.score <= result.roundLimit * 500 &&
            Number.isInteger(result.highestMultiplier) && result.highestMultiplier >= 1 && result.highestMultiplier <= 5 &&
            Number.isInteger(result.darts) && result.darts > 0)
        : null;
    const sniperResult = session.gameMode === 'sniper'
        ? modeResults.find(result => result.mode === 'sniper' &&
            ['beginner', 'amateur', 'intermediate', 'advanced', 'professional'].includes(result.difficulty) &&
            [10, 20, 30].includes(result.targetLimit) && result.completedTargets === result.targetLimit &&
            Number.isInteger(result.successfulTargets) && result.successfulTargets >= 0 &&
            result.successfulTargets <= result.targetLimit &&
            result.score === result.successfulTargets * 100 &&
            Number.isInteger(result.darts) && result.darts >= result.targetLimit &&
            Number.isInteger(result.dartLimit) && result.dartLimit >= 1 && result.dartLimit <= 3 &&
            result.darts <= result.targetLimit * result.dartLimit)
        : null;
    const captureResult = session.gameMode === 'capture-board'
        ? modeResults.find(result => result.mode === 'capture-board' &&
            [3, 5, 7].includes(result.threshold) &&
            ((result.ending === 'rounds' && [5, 10, 20].includes(result.roundLimit) && result.targetLimit === null) ||
                (result.ending === 'target' && [5, 10, 20].includes(result.targetLimit) && result.roundLimit === null) ||
                (result.ending === 'full' && result.roundLimit === null && result.targetLimit === null)) &&
            Number.isInteger(result.score) && result.score >= 0 && result.score <= 20)
        : null;
    const treasureResult = session.gameMode === 'treasure-hunt'
        ? modeResults.find(result => result.mode === 'treasure-hunt' &&
            ['beginner', 'amateur', 'intermediate', 'advanced', 'professional'].includes(result.difficulty) &&
            Number.isInteger(result.treasureLimit) && result.treasureLimit >= 4 && result.treasureLimit <= 8 &&
            Number.isInteger(result.found) && result.found >= 0 && result.found <= result.treasureLimit &&
            typeof result.allFound === 'boolean' && result.allFound === (result.found === result.treasureLimit) &&
            Number.isInteger(result.score) && result.score >= 0)
        : null;
    const timeAttackResult = session.gameMode === 'time-attack'
        ? modeResults.find(result => result.mode === 'time-attack' &&
            ['beginner', 'amateur', 'intermediate', 'advanced', 'professional'].includes(result.difficulty) &&
            [2, 5, 10].includes(result.minutes) && Number.isInteger(result.completedTargets) &&
            result.completedTargets >= 0 && Number.isInteger(result.darts) &&
            result.darts >= result.completedTargets && result.score === result.completedTargets * 100)
        : null;
    const checkoutAnswers = modeResults.reduce((sum, result) =>
        sum + (Number.isInteger(result.correctCount) ? result.correctCount : 0), 0);
    const checkoutQuestions = modeResults.reduce((sum, result) =>
        sum + (Number.isInteger(result.questionCount) ? result.questionCount : 0), 0);
    const halfItScore = session.gameMode === 'half-it'
        ? playerResults.reduce((highest, result) =>
            Number.isFinite(result.score) ? Math.max(highest, result.score) : highest, 0)
        : null;
    const visitScores = scoredVisits.map(visit => visit.visitPoints);
    const checkoutVisits = playerVisits.filter(visit =>
        session.gameMode === 'x01' && visit.outcome === 'checkout' &&
        Number.isFinite(visit.scoreBefore) && visit.scoreBefore >= 0);
    const knownDarts = playerVisits.reduce((sum, visit) => {
        if (Number.isInteger(visit.dartsThrown) && visit.dartsThrown >= 0) return sum + visit.dartsThrown;
        if (['darts', 'partial'].includes(visit.detail)) {
            return sum + playerDarts.filter(dart => dart.visitId === visit.id).length;
        }
        return sum;
    }, 0);
    const summary = {
        id: `${session.id}:${playerId}`,
        sessionId: session.id,
        playerId,
        gameMode: session.gameMode,
        completedAt,
        visitCount: scoredVisits.length,
        visitScoreTotal: visitScores.reduce((sum, score) => sum + score, 0),
        maximums: visitScores.filter(score => score === 180).length,
        score100Plus: visitScores.filter(score => score >= 100).length,
        score140Plus: visitScores.filter(score => score >= 140).length,
        checkouts: checkoutVisits.length,
        highestCheckout: checkoutVisits.reduce((highest, visit) =>
            Math.max(highest, visit.scoreBefore), 0),
        doubles: countedDarts.filter(dart =>
            dart.multiplier === 2 || dart.segment === 'double' || dart.segment === 'doubleBull').length +
            actionDarts.filter(dart => dart.type === 'double').length,
        triples: countedDarts.filter(dart =>
            dart.multiplier === 3 || dart.segment === 'triple').length +
            actionDarts.filter(dart => dart.type === 'triple').length,
        knownDarts: knownDarts + actionDarts.length,
        x01Wins: session.gameMode === 'x01' && playerResults.some(result => result.won === true) ? 1 : 0,
        x01Bot: session.gameMode === 'x01' && session.metadata && session.metadata.opponent &&
            session.metadata.opponent.type === 'bot' ? {
                difficulty: session.metadata.opponent.difficulty,
                selection: session.metadata.opponent.selection,
                won: playerResults.some(result => result.won === true)
            } : null,
        x01GhostWin: session.gameMode === 'x01' && session.metadata && session.metadata.opponent &&
            session.metadata.opponent.type === 'ghost' &&
            playerResults.some(result => result.won === true) ? 1 : 0,
        halfItScore,
        bob27: bobResult ? {
            score: bobResult.score,
            startingScore: bobResult.startingScore,
            continueBelowZero: bobResult.continueBelowZero,
            completedAllTargets: bobResult.completedAllTargets === true
        } : null,
        aroundClock: clockResult ? {
            darts: clockResult.darts,
            targetType: clockResult.targetType,
            requiredHits: clockResult.requiredHits,
            dartLimit: clockResult.dartLimit,
            minutes: clockResult.minutes,
            bullFinish: clockResult.bullFinish
        } : null,
        catch40: catch40Result ? { score: catch40Result.score } : null,
        challenge121: challenge121Result ? {
            score: challenge121Result.score,
            initialTarget: challenge121Result.initialTarget,
            maximumTarget: challenge121Result.maximumTarget,
            dartLimit: challenge121Result.dartLimit,
            maximumAttempts: challenge121Result.maximumAttempts
        } : null,
        jdcChallenge: jdcResult ? { score: jdcResult.score } : null,
        scoringChallenge: scoringResult ? {
            score: scoringResult.score,
            dartLimit: scoringResult.dartLimit,
            scoringTarget: scoringResult.scoringTarget
        } : null,
        survival: survivalResult ? {
            score: survivalResult.score,
            difficulty: survivalResult.difficulty,
            startingLives: survivalResult.startingLives
        } : null,
        bossBattle: bossResult ? {
            bossId: bossResult.bossId,
            difficulty: bossResult.difficulty,
            won: bossResult.bossWon,
            darts: bossResult.darts
        } : null,
        towerClimb: towerResult ? {
            difficulty: towerResult.difficulty,
            floorLimit: towerResult.floorLimit,
            highestFloor: towerResult.highestFloor,
            completedFloors: towerResult.completedFloors,
            failedChallenges: towerResult.failedChallenges,
            darts: towerResult.darts
        } : null,
        comboRush: comboResult ? {
            difficulty: comboResult.difficulty,
            roundLimit: comboResult.roundLimit,
            score: comboResult.score,
            highestMultiplier: comboResult.highestMultiplier
        } : null,
        sniper: sniperResult ? {
            difficulty: sniperResult.difficulty,
            targetLimit: sniperResult.targetLimit,
            score: sniperResult.score,
            successfulTargets: sniperResult.successfulTargets,
            darts: sniperResult.darts
        } : null,
        captureBoard: captureResult ? {
            threshold: captureResult.threshold,
            ending: captureResult.ending,
            roundLimit: captureResult.roundLimit,
            targetLimit: captureResult.targetLimit,
            score: captureResult.score,
            won: playerResults.some(result => result.won === true)
        } : null,
        treasureHunt: treasureResult ? {
            difficulty: treasureResult.difficulty,
            score: treasureResult.score,
            found: treasureResult.found,
            allFound: treasureResult.allFound
        } : null,
        timeAttack: timeAttackResult ? {
            difficulty: timeAttackResult.difficulty,
            minutes: timeAttackResult.minutes,
            score: timeAttackResult.score,
            completedTargets: timeAttackResult.completedTargets
        } : null,
        correctCheckoutAnswers: checkoutAnswers,
        checkoutQuestions,
        isTraining: ['pro-practice', 'checkout-trainer'].includes(session.gameMode),
        recordsImproved: 0,
        score100Visits: visitScores.filter(score => score >= 100).length,
        highVisitScore: visitScores.reduce((highest, score) => Math.max(highest, score), 0),
        mostDoublesInSession: countedDarts.filter(dart =>
            dart.multiplier === 2 || dart.segment === 'double' || dart.segment === 'doubleBull').length +
            actionDarts.filter(dart => dart.type === 'double').length
    };
    return summary;
}

function recordedActionDarts(sessionId, playerId, events) {
    const sessionEvents = events.filter(event => event.sessionId === sessionId);
    const correctedIds = new Set(sessionEvents
        .filter(event => event.type === 'dart.corrected' && event.payload.action === 'undo')
        .map(event => event.payload.actionId));
    return sessionEvents.filter(event => event.type === 'dart.thrown' &&
        event.payload.playerId === playerId && !correctedIds.has(event.payload.actionId))
        .map(event => {
            const label = event.payload.label;
            return {
                label,
                type: typeof label !== 'string' || !label ? 'unknown' :
                    label === 'DBull' || label.startsWith('D') ? 'double' :
                    label.startsWith('T') ? 'triple' : 'other'
            };
        });
}

function cosmeticDart(dart) {
    let number;
    let multiplier;
    if (dart.label === 'DBull') {
        number = 25;
        multiplier = 2;
    } else if (dart.label === 'Bull') {
        number = 25;
        multiplier = 1;
    } else if (dart.label === 'Miss') {
        number = 0;
        multiplier = 1;
    } else if (typeof dart.label === 'string') {
        const match = /^([SDT])([1-9]|1[0-9]|20)$/.exec(dart.label);
        if (!match) return null;
        number = Number(match[2]);
        multiplier = { S: 1, D: 2, T: 3 }[match[1]];
    } else if (dart.segment === 'doubleBull') {
        number = 25;
        multiplier = 2;
    } else if (dart.number === 25 && [1, 2].includes(dart.multiplier)) {
        number = 25;
        multiplier = dart.multiplier;
    } else if (Number.isInteger(dart.number) && dart.number >= 1 && dart.number <= 20) {
        number = dart.number;
        multiplier = dart.multiplier || { single: 1, double: 2, triple: 3 }[dart.segment];
        if (![1, 2, 3].includes(multiplier)) return null;
    } else {
        return null;
    }
    const points = number * multiplier;
    if (dart.points != null && dart.points !== points) return null;
    return { number, multiplier, points };
}

function completeVisitDarts(visit, dartRows) {
    if (visit.detail !== 'darts' || visit.dartsThrown !== 3 || dartRows.length !== 3) return null;
    const sorted = dartRows.slice().sort((a, b) => a.position - b.position);
    if (sorted.some((dart, index) => dart.position !== index + 1)) return null;
    const darts = sorted.map(cosmeticDart);
    return darts.every(Boolean) ? darts : null;
}

function validX01Visit(visit, darts, finish) {
    if (!darts || !Number.isInteger(visit.scoreBefore) || visit.scoreBefore < 2) return false;
    let remaining = visit.scoreBefore;
    for (let index = 0; index < darts.length; index++) {
        const dart = darts[index];
        remaining -= dart.points;
        if (remaining < 0 || remaining === 1 ||
            (remaining === 0 && (index !== darts.length - 1 || dart.multiplier !== 2))) return false;
    }
    return visit.visitPoints === darts.reduce((sum, dart) => sum + dart.points, 0) &&
        visit.scoreAfter === remaining &&
        (finish ? remaining === 0 && visit.outcome === 'checkout' :
            remaining >= 2 && visit.outcome === 'scored');
}

function cosmeticMetrics(playerId, evidence, now = new Date()) {
    const participantSessions = new Set(evidence.participants.filter(item =>
        item.playerId === playerId && item.role !== 'ai').map(item => item.sessionId));
    const sessions = evidence.sessions.filter(session =>
        session.status === 'completed' && participantSessions.has(session.id));
    const sessionIds = new Set(sessions.map(session => session.id));
    const visitsBySession = new Map();
    const dartsByVisit = new Map();
    const eventsBySession = new Map();
    const append = (map, key, value) => {
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(value);
    };
    evidence.visits.filter(visit => sessionIds.has(visit.sessionId) &&
        visit.playerId === playerId && visit.outcome !== 'undone' && !visit.voided)
        .forEach(visit => append(visitsBySession, visit.sessionId, visit));
    evidence.darts.filter(dart => sessionIds.has(dart.sessionId) &&
        dart.playerId === playerId && dart.source === 'recorded')
        .forEach(dart => append(dartsByVisit, dart.visitId, dart));
    evidence.events.filter(event => sessionIds.has(event.sessionId))
        .forEach(event => append(eventsBySession, event.sessionId, event));
    const winningSessions = new Set(evidence.results.filter(result =>
        result.playerId === playerId && result.won === true).map(result => result.sessionId));
    const metrics = {
        cosmeticMaximums: 0, bullseyes: 0, legs501: 0, triple20s: 0,
        verified170: 0, nineDarters: 0, cosmeticCheckouts: 0, matchWins: 0,
        cosmeticTrainingSessions: 0, trainingStreak: 0, trainingStreakCurrent: 0, shanghais: 0
    };
    const trainingDates = new Set();
    sessions.forEach(session => {
        const visits = visitsBySession.get(session.id) || [];
        if (winningSessions.has(session.id)) metrics.matchWins++;
        if (['pro-practice', 'checkout-trainer'].includes(session.gameMode)) {
            metrics.cosmeticTrainingSessions++;
            const date = new Date(session.completedAt);
            if (Number.isFinite(date.getTime())) trainingDates.add(localDateKey(date));
        }
        const actions = recordedActionDarts(session.id, playerId, eventsBySession.get(session.id) || []);
        const individualDarts = [
            ...visits.flatMap(visit => dartsByVisit.get(visit.id) || []),
            ...actions
        ].map(cosmeticDart).filter(Boolean);
        metrics.bullseyes += individualDarts.filter(dart => dart.number === 25 && dart.multiplier === 2).length;
        metrics.triple20s += individualDarts.filter(dart => dart.number === 20 && dart.multiplier === 3).length;
        const legs = new Map();
        visits.forEach(visit => {
            if (visit.scoreSource !== 'unknown' && visit.visitPoints === 180) metrics.cosmeticMaximums++;
            const darts = completeVisitDarts(visit, dartsByVisit.get(visit.id) || []);
            if (darts && darts[0].number >= 1 && darts[0].number <= 20 &&
                darts.every(dart => dart.number === darts[0].number) &&
                new Set(darts.map(dart => dart.multiplier)).size === 3) metrics.shanghais++;
            if (session.gameMode !== 'x01') return;
            if (visit.outcome === 'checkout' && visit.scoreAfter === 0 &&
                Number.isInteger(visit.scoreBefore) && visit.scoreBefore >= 2 &&
                visit.scoreBefore <= 170 && visit.visitPoints === visit.scoreBefore) {
                metrics.cosmeticCheckouts++;
                if (session.metadata && session.metadata.startingScore === 501) metrics.legs501++;
            }
            if (visit.scoreBefore === 170 && validX01Visit(visit, darts, true)) metrics.verified170++;
            if (Number.isInteger(visit.set) && Number.isInteger(visit.leg)) {
                append(legs, `${visit.set}:${visit.leg}`, { visit, darts });
            }
        });
        if (session.gameMode === 'x01' && session.metadata && session.metadata.startingScore === 501) {
            legs.forEach(leg => {
                if (leg.length !== 3) return;
                leg.sort((a, b) => b.visit.scoreBefore - a.visit.scoreBefore);
                if (leg[0].visit.scoreBefore !== 501 ||
                    !leg.every((entry, index) => validX01Visit(entry.visit, entry.darts, index === 2)) ||
                    leg[0].visit.scoreAfter !== leg[1].visit.scoreBefore ||
                    leg[1].visit.scoreAfter !== leg[2].visit.scoreBefore) return;
                metrics.nineDarters++;
            });
        }
    });
    let previous = null;
    let streak = 0;
    [...trainingDates].sort().forEach(date => {
        streak = previous && dateDifferenceInDays(previous, date) === 1 ? streak + 1 : 1;
        metrics.trainingStreak = Math.max(metrics.trainingStreak, streak);
        previous = date;
    });
    if (previous && [0, 1].includes(dateDifferenceInDays(previous, localDateKey(now)))) {
        metrics.trainingStreakCurrent = streak;
    }
    return metrics;
}

function projectRecords(summaries) {
    const candidates = new Map();
    const improvedBySession = {};
    const add = (recordKey, value, summary, label, allowNegative = false, lowerIsBetter = false) => {
        if (!Number.isFinite(value) || (!allowNegative && value < 0)) return;
        const current = candidates.get(recordKey);
        if (!current || (lowerIsBetter ? value < current.value : value > current.value)) {
            candidates.set(recordKey, {
                recordKey,
                value,
                gameMode: summary.gameMode,
                sessionId: summary.sessionId,
                achievedAt: summary.completedAt,
                label,
                ...(lowerIsBetter ? { lowerIsBetter: true } : {})
            });
            improvedBySession[summary.id] = (improvedBySession[summary.id] || 0) + 1;
        }
    };
    summaries.slice().sort((left, right) =>
        left.completedAt.localeCompare(right.completedAt)).forEach(summary => {
        if (summary.visitCount) add('highestVisit', summary.highVisitScore, summary, 'Hoogste beurtscore');
        if (summary.checkouts) add('highestCheckout', summary.highestCheckout, summary, 'Hoogste checkout');
        if (summary.gameMode === 'half-it') {
            add('bestHalfItScore', summary.halfItScore, summary, 'Beste Half-It-score');
        }
        if (summary.bob27) {
            const { score, startingScore, continueBelowZero } = summary.bob27;
            const ending = continueBelowZero ? 'doorgaan' : 'stoppen';
            const label = startingScore === 27 && !continueBelowZero ? 'standaard' : 'oefenvariant';
            add(`bob27:${startingScore}:${ending}`, score, summary,
                `Bob's 27 · ${startingScore} startpunten · ${label}${continueBelowZero ? ' (doorgaan)' : ''}`, true);
        }
        if (summary.aroundClock) {
            const { darts, targetType, requiredHits, dartLimit, minutes, bullFinish } = summary.aroundClock;
            const key = `around-clock:${targetType}:${requiredHits}:${dartLimit}:${minutes}:${bullFinish ? 'bull' : 'no-bull'}`;
            const label = `Around the Clock · ${targetType} · ${requiredHits} raak · ${dartLimit || 'geen'} dartlimiet · ${minutes || 'geen'} min · ${bullFinish ? 'bull' : 'geen bull'} (pijlen)`;
            add(key, darts, summary, label, false, true);
        }
        if (summary.catch40) {
            add('catch-40:standard', summary.catch40.score, summary, 'Catch 40 · standaard');
        }
        if (summary.challenge121) {
            const { score, initialTarget, maximumTarget, dartLimit, maximumAttempts } = summary.challenge121;
            add(`challenge-121:${initialTarget}:${maximumTarget}:${dartLimit}:${maximumAttempts}`, score, summary,
                `121 Challenge · ${initialTarget}–${maximumTarget} · ${dartLimit} pijlen · ${maximumAttempts} pogingen`);
        }
        if (summary.jdcChallenge) {
            add('jdc-challenge:rules-v1', summary.jdcChallenge.score, summary, 'JDC Challenge · regels v1');
        }
        if (summary.scoringChallenge) {
            const { score, dartLimit, scoringTarget } = summary.scoringChallenge;
            add(`scoring-challenge:${dartLimit}:${scoringTarget}`, score, summary,
                `Scoring Challenge · ${dartLimit} pijlen · ${scoringTarget}`);
        }
        if (summary.survival) {
            const { score, difficulty, startingLives } = summary.survival;
            add(`survival:v1:${difficulty}:${startingLives}`, score, summary,
                `Survival · ${difficulty} · ${startingLives} levens`);
        }
        if (summary.bossBattle && summary.bossBattle.won) {
            const { bossId, difficulty, darts } = summary.bossBattle;
            add(`boss-battle:v1:${bossId}:${difficulty}`, darts, summary,
                `Boss Battle · ${bossId} · ${difficulty} (pijlen)`, false, true);
        }
        if (summary.towerClimb) {
            const { difficulty, floorLimit, highestFloor } = summary.towerClimb;
            add(`tower-climb:v1:${difficulty}:${floorLimit}`, highestFloor, summary,
                `Tower Climb · ${difficulty} · ${floorLimit || 'eindeloos'} verdiepingen`);
        }
        if (summary.comboRush) {
            const { difficulty, roundLimit, score } = summary.comboRush;
            add(`combo-rush:v1:${difficulty}:${roundLimit}`, score, summary,
                `Combo Rush · ${difficulty} · ${roundLimit} rondes`);
        }
        if (summary.sniper) {
            const { difficulty, targetLimit, score } = summary.sniper;
            add(`sniper:v1:${difficulty}:${targetLimit}`, score, summary,
                `Sniper · ${difficulty} · ${targetLimit} doelen`);
        }
        if (summary.captureBoard) {
            const { threshold, ending, roundLimit, targetLimit, score } = summary.captureBoard;
            const variant = roundLimit || targetLimit || 0;
            add(`capture-board:v1:${threshold}:${ending}:${variant}`, score, summary,
                `Capture the Board · ${threshold} punten · ${ending} ${variant || ''}`.trim());
        }
        if (summary.treasureHunt) {
            const { difficulty, score } = summary.treasureHunt;
            add(`treasure-hunt:v1:${difficulty}`, score, summary, `Treasure Hunt · ${difficulty}`);
        }
        if (summary.timeAttack) {
            const { difficulty, minutes, score } = summary.timeAttack;
            add(`time-attack:v1:${difficulty}:${minutes}`, score, summary,
                `Time Attack · ${difficulty} · ${minutes} minuten`);
        }
        if (summary.doubles > 0) {
            add('mostDoublesInSession', summary.mostDoublesInSession, summary, 'Meeste dubbels in een sessie');
        }
    });
    return { records: [...candidates.values()], improvedBySession };
}

function summarizeMetrics(summaries, completedMissions, state) {
    const sum = key => summaries.reduce((total, summary) => total + (summary[key] || 0), 0);
    return {
        sessionsCompleted: summaries.length,
        trainingSessions: summaries.filter(summary => summary.isTraining).length,
        bob27Completed: summaries.filter(summary => summary.bob27 &&
            summary.bob27.startingScore === 27 && !summary.bob27.continueBelowZero &&
            summary.bob27.completedAllTargets).length,
        survivalBest: summaries.reduce((best, summary) =>
            Math.max(best, summary.survival ? summary.survival.score : 0), 0),
        bossesDefeated: summaries.filter(summary => summary.bossBattle && summary.bossBattle.won).length,
        distinctBossesDefeated: new Set(summaries.filter(summary => summary.bossBattle && summary.bossBattle.won)
            .map(summary => summary.bossBattle.bossId)).size,
        towerBestFloor: summaries.reduce((best, summary) =>
            Math.max(best, summary.towerClimb ? summary.towerClimb.highestFloor : 0), 0),
        comboBestMultiplier: summaries.reduce((best, summary) =>
            Math.max(best, summary.comboRush ? summary.comboRush.highestMultiplier : 0), 0),
        sniperPerfectSessions: summaries.filter(summary => summary.sniper &&
            summary.sniper.successfulTargets === summary.sniper.targetLimit &&
            summary.sniper.darts === summary.sniper.targetLimit).length,
        captureBoardWins: summaries.filter(summary => summary.captureBoard && summary.captureBoard.won).length,
        treasureHuntClears: summaries.filter(summary => summary.treasureHunt && summary.treasureHunt.allFound).length,
        timeAttackBest: summaries.reduce((best, summary) =>
            Math.max(best, summary.timeAttack ? summary.timeAttack.completedTargets : 0), 0),
        visits: sum('visitCount'),
        maximums: sum('maximums'),
        checkouts: sum('checkouts'),
        doubles: sum('doubles'),
        triples: sum('triples'),
        trainingDays: countUniqueDates(summaries),
        x01Wins: sum('x01Wins'),
        advancedBotWins: summaries.filter(summary => summary.x01Bot && summary.x01Bot.won &&
            ['advanced', 'professional'].includes(summary.x01Bot.difficulty)).length,
        ghostWins: sum('x01GhostWin'),
        halfItBestScore: summaries.reduce((highest, summary) =>
            Number.isFinite(summary.halfItScore) ? Math.max(highest, summary.halfItScore) : highest, 0),
        score100Plus: sum('score100Plus'),
        score140Plus: sum('score140Plus'),
        missionsCompleted: completedMissions.length,
        recordsImproved: sum('recordsImproved'),
        highestCheckout: summaries.reduce((highest, summary) =>
            Math.max(highest, summary.highestCheckout || 0), 0),
        streakLongest: state.longestStreak || 0
    };
}

function updateMissions(missions, summaries, event, records, playerId, state, config, options = {}) {
    const updates = [];
    const notifications = [];
    missions.forEach(mission => {
        if (mission.completedAt) return;
        const applicable = summaries.filter(summary =>
            summary.completedAt >= mission.startsAt && summary.completedAt < mission.expiresAt);
        const gained = applicable.reduce((sum, summary) =>
            sum + missionProgressFor(mission, summary), 0);
        const nextProgress = Math.min(mission.target,
            options.allowRegression ? gained : (mission.progress || 0) + gained);
        if (!options.allowRegression && nextProgress <= (mission.progress || 0)) return;
        mission.progress = nextProgress;
        if (nextProgress >= mission.target) {
            mission.completedAt = event.occurredAt;
            const reward = mission.xpReward + config.XP.missionCompletion;
            awardXp(records, event, playerId, state, reward, `mission-${mission.id}`, 'mission-completion');
            addProgressEvent(records, event, playerId, 'mission.completed', {
                missionId: mission.id,
                templateId: mission.templateId,
                name: mission.title,
                xpReward: reward
            }, `mission-${mission.id}`);
            notifications.push({
                playerId,
                missionTitle: mission.title,
                xpEarned: reward,
                unlocks: [`missie: ${mission.title}`]
            });
        }
        updates.push(mission);
        records.collections.missions.push(mission);
    });
    return { updated: updates, notifications };
}

function missionProgressFor(mission, summary) {
    if (mission.gameMode && summary.gameMode !== mission.gameMode) return 0;
    switch (mission.objective) {
        case 'complete_sessions': return 1;
        case 'complete_training': return summary.isTraining ? 1 : 0;
        case 'game_sessions': return 1;
        case 'visits': return summary.visitCount;
        case 'score_visits': {
            if (mission.threshold === 180) return summary.maximums;
            if (mission.threshold >= 140) return summary.score140Plus;
            return summary.score100Plus;
        }
        case 'checkout_answers': return summary.correctCheckoutAnswers;
        case 'checkouts': return summary.checkouts;
        case 'x01_wins': return summary.x01Wins;
        case 'adaptive_bot_wins': return summary.x01Bot && summary.x01Bot.won &&
            summary.x01Bot.selection === 'adaptive' ? 1 : 0;
        case 'boss_wins': return summary.bossBattle && summary.bossBattle.won ? 1 : 0;
        case 'tower_floor': return summary.towerClimb && summary.towerClimb.highestFloor >= mission.threshold ? 1 : 0;
        case 'double_hits': return summary.doubles;
        case 'triple_hits': return summary.triples;
        case 'records_improved': return summary.recordsImproved;
        default: return 0;
    }
}

function evaluateAchievements(playerId, metrics, savedProgress, event, records, state, config) {
    const current = new Map(savedProgress.map(item => [item.achievementId, item]));
    config.ACHIEVEMENTS.forEach(definition => {
        const previous = current.get(definition.id);
        const unlockedAt = previous && previous.unlockedAt;
        const reached = metrics[definition.metric] || 0;
        const row = {
            id: `${playerId}:${definition.id}`,
            playerId,
            achievementId: definition.id,
            progress: Math.max(0, Math.min(definition.target, reached)),
            target: definition.target,
            unlockedAt: unlockedAt || null,
            updatedAt: event.occurredAt
        };
        if (!unlockedAt && reached >= definition.target) {
            row.unlockedAt = event.occurredAt;
            awardXp(records, event, playerId, state, definition.xpReward,
                `achievement-${definition.id}`, 'achievement');
            addProgressEvent(records, event, playerId, 'achievement.unlocked', {
                playerId,
                achievementId: definition.id,
                name: definition.name,
                xpReward: definition.xpReward
            }, `achievement-${definition.id}`);
            records.notifications.push({
                playerId,
                achievementName: definition.name,
                xpEarned: definition.xpReward,
                unlocks: [definition.name]
            });
        }
        records.collections.achievementProgress.push(row);
    });
}

function evaluateUnlockables(playerId, metrics, achievementRows, existingUnlockables, event, records, state, config) {
    const known = new Set([
        ...records.collections.unlockables
            .filter(item => item.playerId === playerId).map(item => item.unlockableId),
        ...existingUnlockables.filter(item => item.playerId === playerId).map(item => item.unlockableId)
    ]);
    config.UNLOCKABLES.forEach(definition => {
        const existing = records.collections.unlockables.find(item =>
            item.playerId === playerId && item.unlockableId === definition.id);
        if (existing || known.has(definition.id)) return;
        const requirement = definition.requirement;
        const earnedAchievement = requirement.achievement &&
            achievementRows.some(item => item.playerId === playerId &&
                item.achievementId === requirement.achievement && item.unlockedAt);
        const unlocked = (requirement.level && state.level >= requirement.level) ||
            (requirement.streak && state.longestStreak >= requirement.streak) || earnedAchievement;
        if (!unlocked) return;
        const row = {
            id: `${playerId}:${definition.id}`,
            playerId,
            unlockableId: definition.id,
            type: definition.type,
            name: definition.name,
            unlockedAt: event.occurredAt
        };
        records.collections.unlockables.push(row);
        known.add(definition.id);
        addProgressEvent(records, event, playerId, 'unlockable.unlocked', {
            unlockableId: definition.id,
            name: definition.name,
            cosmeticType: definition.type
        }, `unlockable-${definition.id}`);
        records.notifications.push({
            playerId,
            unlockableName: definition.name,
            xpEarned: 0,
            unlocks: [definition.name]
        });
    });
}

function awardXp(records, sourceEvent, playerId, state, amount, reasonId, source) {
    const safeAmount = Math.max(0, Math.floor(amount));
    if (!safeAmount) return;
    if (!Number.isSafeInteger(state.totalXp + safeAmount)) {
        throw new RangeError('De XP-teller heeft de veilige opslaglimiet bereikt.');
    }
    const id = `${sourceEvent.eventId}:${playerId}:${reasonId}`;
    if (records.collections.xpTransactions.some(item => item.id === id)) return;
    records.collections.xpTransactions.push({
        id,
        playerId,
        sourceEventId: sourceEvent.eventId,
        source,
        amount: safeAmount,
        createdAt: sourceEvent.occurredAt
    });
    state.totalXp += safeAmount;
    addProgressEvent(records, sourceEvent, playerId, 'xp.awarded', {
        amount: safeAmount,
        source,
        reasonId,
        playerId
    }, `xp-${reasonId}`);
}

function updateLevel(state, previousXp, records, event, playerId, config) {
    const previousLevel = config.levelFromXp(previousXp).level;
    const current = config.levelFromXp(state.totalXp);
    state.level = current.level;
    state.currentLevelXp = current.currentLevelXp;
    state.nextLevelXp = current.nextLevelXp;
    if (current.level > previousLevel) {
        addProgressEvent(records, event, playerId, 'player.leveled_up', {
            playerId,
            previousLevel,
            level: current.level,
            totalXp: state.totalXp
        }, `level-${current.level}`);
        records.notifications.push({
            playerId,
            level: current.level,
            xpEarned: 0,
            unlocks: [`level ${current.level}`]
        });
    }
    state.updatedAt = event.occurredAt;
}

function evaluateStreakMilestones(state, previousStreak, event, records, playerId, config) {
    const milestones = [3, 7, 14, 30, 60, 100];
    state.streakMilestonesUnlocked = state.streakMilestonesUnlocked || [];
    milestones.filter(value => value <= state.currentStreak &&
        value > previousStreak && !state.streakMilestonesUnlocked.includes(value))
        .forEach(value => {
            state.streakMilestonesUnlocked.push(value);
            awardXp(records, event, playerId, state, config.XP.streakMilestone,
                `streak-${value}`, 'streak-milestone');
            addProgressEvent(records, event, playerId, 'streak.milestone', {
                playerId,
                days: value,
                xpReward: config.XP.streakMilestone
            }, `streak-${value}`);
            records.notifications.push({
                playerId,
                streak: value,
                xpEarned: config.XP.streakMilestone,
                unlocks: [`${value} dagen streak`]
            });
        });
}

function addProgressEvent(records, sourceEvent, playerId, type, payload, suffix) {
    const eventId = `${sourceEvent.eventId}:${playerId}:${suffix}`;
    if (records.collections.progressionOutbox.some(item => item.id === eventId)) return;
    const event = DartLabDomain.createEvent(type, sourceEvent.sessionId,
        { ...payload, sourceEventId: sourceEvent.eventId },
        { eventId, occurredAt: sourceEvent.occurredAt });
    records.collections.progressionOutbox.push({
        id: eventId,
        playerId,
        sourceEventId: sourceEvent.eventId,
        event,
        createdAt: sourceEvent.occurredAt,
        deliveredAt: null
    });
    records.collections.events.push(event);
}

function makeNotification(event, playerId, playerName, xpEarned, records) {
    const id = `${event.eventId}:${playerId}:summary`;
    const details = records.notifications.filter(item => item.playerId === playerId);
    const uniqueUnlocks = [...new Set(details.flatMap(item => item.unlocks || []))];
    return {
        id,
        playerId,
        sourceEventId: event.eventId,
        playerName,
        xpEarned,
        unlocks: uniqueUnlocks,
        message: `+${xpEarned} XP${uniqueUnlocks.length ? ` · ${uniqueUnlocks.join(', ')}` : ''}`,
        createdAt: event.occurredAt,
        readAt: null
    };
}

function updateStreak(state, date) {
    if (!state.lastTrainingDate) {
        state.currentStreak = 1;
    } else if (state.lastTrainingDate === date) {
        state.currentStreak = Math.max(1, state.currentStreak || 0);
    } else {
        const gap = dateDifferenceInDays(state.lastTrainingDate, date);
        state.currentStreak = gap === 1 ? (state.currentStreak || 0) + 1 : 1;
    }
    state.longestStreak = Math.max(state.longestStreak || 0, state.currentStreak);
    state.lastTrainingDate = date;
}

function countUniqueDates(summaries) {
    return new Set(summaries.map(summary => localDateKey(new Date(summary.completedAt)))).size;
}

function isWithinPeriod(timestamp, missions) {
    return missions.some(mission => timestamp >= mission.startsAt && timestamp < mission.expiresAt);
}

function localDateKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function localDateStart(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function localWeekStart(date) {
    const start = localDateStart(date);
    const daysSinceMonday = (start.getDay() + 6) % 7;
    start.setDate(start.getDate() - daysSinceMonday);
    return start;
}

function localWeekKey(date) {
    return localDateKey(localWeekStart(date));
}

function dateDifferenceInDays(from, to) {
    const start = new Date(`${from}T12:00:00`);
    const end = new Date(`${to}T12:00:00`);
    return Math.round((end - start) / 86400000);
}

function hashString(value) {
    let hash = 0;
    for (let index = 0; index < value.length; index++) {
        hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
    }
    return hash;
}

if (typeof window !== 'undefined') window.DartLabGamification = DartLabGamification;
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { DartLabGamification, localDateKey, localWeekKey, dateDifferenceInDays };
}
