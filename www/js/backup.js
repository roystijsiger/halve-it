/* Versioned local backup validation and confirmation-gated restore. */

const DartLabBackup = (() => {
    const FORMAT = 'dartlab-backup';
    const VERSION = 2;

    function nonnegativeInteger(value) {
        return Number.isSafeInteger(value) && value >= 0;
    }

    function validDate(value) {
        return typeof value === 'string' && Number.isFinite(Date.parse(value));
    }

    function validate(snapshot) {
        if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot) ||
            snapshot.format !== FORMAT || ![1, VERSION].includes(snapshot.version)) {
            throw new Error('Dit DartLab-backupformaat of de versie wordt niet ondersteund.');
        }
        if (!snapshot.data || typeof snapshot.data !== 'object' || Array.isArray(snapshot.data)) {
            throw new Error('De backup bevat geen geldige gegevenscollecties.');
        }
        const sourceStores = snapshot.version === 1
            ? DartLabDatabase.LEGACY_STORES
            : DartLabDatabase.STORES;
        if (Object.keys(snapshot.data).length !== sourceStores.length ||
            sourceStores.some(name => !Array.isArray(snapshot.data[name]))) {
            throw new Error('De backup mist verplichte gegevenscollecties of bevat onbekende collecties.');
        }
        if (snapshot.version === 1) {
            snapshot = {
                ...snapshot,
                version: VERSION,
                data: {
                    ...snapshot.data,
                    ...Object.fromEntries(DartLabDatabase.GAMIFICATION_STORES.map(name => [name, []]))
                }
            };
        }
        const expected = DartLabDatabase.STORES;

        expected.forEach(name => {
            const records = snapshot.data[name];
            const keys = new Set();
            records.forEach(record => {
                if (!record || typeof record !== 'object' || Array.isArray(record)) {
                    throw new Error(`De backup bevat een ongeldig record in ${name}.`);
                }
                const key = name === 'settings' ? record.key : name === 'events' ? record.eventId : record.id;
                if (typeof key !== 'string' || !key || keys.has(key)) {
                    throw new Error(`De backup bevat een ontbrekende of dubbele sleutel in ${name}.`);
                }
                keys.add(key);
            });
        });

        const playerIds = new Set();
        snapshot.data.players.forEach(player => {
            if (typeof player.displayName !== 'string' || !player.displayName.trim() ||
                !['local', 'guest', 'ai'].includes(player.kind) ||
                typeof player.createdAt !== 'string' || typeof player.updatedAt !== 'string') {
                throw new Error('De backup bevat een ongeldig spelersprofiel.');
            }
            playerIds.add(player.id);
        });
        const sessions = new Set(snapshot.data.gameSessions.map(record => record.id));
        snapshot.data.gameSessions.forEach(session => {
            if (!DartLabDomain.GAME_MODES.includes(session.gameMode) ||
                !DartLabDomain.SESSION_STATUSES.includes(session.status) ||
                typeof session.startedAt !== 'string' || !session.metadata ||
                typeof session.metadata !== 'object' || Array.isArray(session.metadata)) {
                throw new Error('De backup bevat een ongeldige spelsessie.');
            }
        });
        snapshot.data.gameParticipants.forEach(participant => {
            if (!sessions.has(participant.sessionId) ||
                (participant.playerId !== null && !playerIds.has(participant.playerId)) ||
                !['human', 'guest', 'ai'].includes(participant.role) ||
                !Number.isInteger(participant.order)) {
                throw new Error('De backup bevat een ongeldige speldeelnemer.');
            }
        });
        snapshot.data.gameResults.forEach(result => {
            if (!sessions.has(result.sessionId) ||
                (result.playerId !== null && !playerIds.has(result.playerId))) {
                throw new Error('De backup bevat een ongeldige speluitkomst.');
            }
        });
        const setIds = new Set(snapshot.data.sets.map(record => record.id));
        snapshot.data.sets.forEach(set => {
            if (!sessions.has(set.sessionId)) throw new Error('De backup bevat een set zonder geldige spelsessie.');
        });
        snapshot.data.legs.forEach(leg => {
            if (!sessions.has(leg.sessionId) || (leg.setId !== null && !setIds.has(leg.setId))) {
                throw new Error('De backup bevat een leg zonder geldige set of spelsessie.');
            }
        });
        const visits = new Map(snapshot.data.visits.map(visit => [visit.id, visit]));
        snapshot.data.visits.forEach(visit => {
            if (!sessions.has(visit.sessionId) || !['darts', 'visit', 'partial'].includes(visit.detail) ||
                !Array.isArray(visit.darts) ||
                (visit.detail === 'visit' && visit.darts.some(Boolean)) ||
                (visit.playerId !== null && !playerIds.has(visit.playerId))) {
                throw new Error('De backup bevat ongeldige beurtgegevens.');
            }
            if (visit.checkoutOpportunity !== undefined || visit.checkoutAttempts !== undefined) {
                DartLabDomain.validateVisit(visit);
            }
        });
        snapshot.data.dartThrows.forEach(dart => {
            const visit = visits.get(dart.visitId);
            if (!sessions.has(dart.sessionId) || !visit || visit.sessionId !== dart.sessionId ||
                (dart.playerId !== null && !playerIds.has(dart.playerId))) {
                throw new Error('De backup bevat een pijl zonder geldige spelsessie.');
            }
        });
        snapshot.data.highscores.forEach(score => {
            if (score.playerId !== null && !playerIds.has(score.playerId)) {
                throw new Error('De backup bevat een highscore zonder geldig spelersprofiel.');
            }
        });
        snapshot.data.events.forEach(event => {
            if (!sessions.has(event.sessionId) || !DartLabDomain.EVENT_TYPES.includes(event.type) ||
                !event.payload || typeof event.payload !== 'object' || Array.isArray(event.payload)) {
                throw new Error('De backup bevat een ongeldig domeinevent.');
            }
        });
        const playerLinkedStores = [
            'playerProgress', 'xpTransactions', 'achievementProgress', 'missions',
            'personalRecords', 'activityDays', 'unlockables', 'gamificationSessions',
            'gamificationNotifications'
        ];
        playerLinkedStores.forEach(name => snapshot.data[name].forEach(record => {
            if (typeof record.playerId !== 'string' || !playerIds.has(record.playerId)) {
                throw new Error(`De backup bevat een ${name}-record zonder geldig spelersprofiel.`);
            }
        }));
        snapshot.data.gamificationSessions.forEach(record => {
            if (!sessions.has(record.sessionId) || !DartLabDomain.GAME_MODES.includes(record.gameMode) ||
                !validDate(record.completedAt) ||
                ['visitCount', 'visitScoreTotal', 'maximums', 'score100Plus', 'score140Plus',
                    'checkouts', 'highestCheckout', 'doubles', 'triples', 'knownDarts',
                    'x01Wins', 'correctCheckoutAnswers', 'checkoutQuestions', 'recordsImproved']
                    .some(key => !nonnegativeInteger(record[key])) ||
                (record.halfItScore !== null && !nonnegativeInteger(record.halfItScore))) {
                throw new Error('De backup bevat een progressiesessie zonder geldige spelsessie.');
            }
        });
        snapshot.data.playerProgress.forEach(record => {
            if (!nonnegativeInteger(record.totalXp) || !Number.isSafeInteger(record.level) || record.level < 1 ||
                !nonnegativeInteger(record.currentLevelXp) ||
                !Number.isSafeInteger(record.nextLevelXp) || record.nextLevelXp < 1 ||
                !nonnegativeInteger(record.currentStreak) || !nonnegativeInteger(record.longestStreak) ||
                (record.lastTrainingDate !== null && !/^\d{4}-\d{2}-\d{2}$/.test(record.lastTrainingDate)) ||
                !Array.isArray(record.streakMilestonesUnlocked) || !record.equipped ||
                typeof record.equipped !== 'object' || Array.isArray(record.equipped) ||
                !validDate(record.updatedAt)) {
                throw new Error('De backup bevat een ongeldige spelersvoortgang.');
            }
        });
        snapshot.data.xpTransactions.forEach(record => {
            if (!nonnegativeInteger(record.amount) || record.amount < 1 ||
                typeof record.sourceEventId !== 'string' || !record.sourceEventId ||
                typeof record.source !== 'string' || !validDate(record.createdAt)) {
                throw new Error('De backup bevat een ongeldige XP-transactie.');
            }
        });
        snapshot.data.achievementProgress.forEach(record => {
            if (typeof record.achievementId !== 'string' || !record.achievementId ||
                !nonnegativeInteger(record.progress) || !Number.isSafeInteger(record.target) ||
                record.target < 1 || record.progress > record.target ||
                (record.unlockedAt !== null && !validDate(record.unlockedAt))) {
                throw new Error('De backup bevat ongeldige prestatievoortgang.');
            }
        });
        snapshot.data.missions.forEach(record => {
            if (!['daily', 'weekly'].includes(record.period) ||
                typeof record.templateId !== 'string' || !record.templateId ||
                typeof record.objective !== 'string' || !Number.isSafeInteger(record.target) ||
                record.target < 1 || !nonnegativeInteger(record.progress) ||
                record.progress > record.target || !validDate(record.startsAt) ||
                !validDate(record.expiresAt) ||
                (record.completedAt !== null && !validDate(record.completedAt))) {
                throw new Error('De backup bevat een ongeldige missie.');
            }
        });
        snapshot.data.personalRecords.forEach(record => {
            const negativeBobScore = record.gameMode === 'pro-practice' &&
                /^bob27:(?:[1-9]\d{0,2}|1000):(stoppen|doorgaan)$/.test(record.recordKey);
            if (typeof record.recordKey !== 'string' || !record.recordKey ||
                !Number.isFinite(record.value) || (record.value < 0 && !negativeBobScore) ||
                !sessions.has(record.sessionId) || !validDate(record.achievedAt)) {
                throw new Error('De backup bevat een ongeldig persoonlijk record.');
            }
        });
        snapshot.data.activityDays.forEach(record => {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(record.date) ||
                ['sessionsCompleted', 'trainingSessions', 'visits', 'darts', 'xpEarned']
                    .some(key => !nonnegativeInteger(record[key]))) {
                throw new Error('De backup bevat een ongeldige activiteitendag.');
            }
        });
        snapshot.data.unlockables.forEach(record => {
            if (typeof record.unlockableId !== 'string' || !record.unlockableId ||
                !['title', 'badge'].includes(record.type) || typeof record.name !== 'string' ||
                !validDate(record.unlockedAt)) {
                throw new Error('De backup bevat een ongeldige cosmetische beloning.');
            }
        });
        snapshot.data.progressionOutbox.forEach(record => {
            if (!record.event || !sessions.has(record.event.sessionId) ||
                !DartLabDomain.EVENT_TYPES.includes(record.event.type) ||
                record.event.eventId !== record.id ||
                (record.deliveredAt !== null && !validDate(record.deliveredAt))) {
                throw new Error('De backup bevat een ongeldig progressie-event.');
            }
        });
        snapshot.data.processedGamificationEvents.forEach(record => {
            if (!validDate(record.processedAt)) {
                throw new Error('De backup bevat een ongeldig verwerkingskenmerk.');
            }
        });
        snapshot.data.gamificationNotifications.forEach(record => {
            if (typeof record.message !== 'string' || !validDate(record.createdAt) ||
                (record.readAt !== null && !validDate(record.readAt))) {
                throw new Error('De backup bevat een ongeldige voortgangsmelding.');
            }
        });
        return snapshot;
    }

    function parse(text) {
        let snapshot;
        try {
            snapshot = JSON.parse(text);
        } catch (error) {
            throw new Error('Het backupbestand bevat geen geldige JSON.', { cause: error });
        }
        return validate(snapshot);
    }

    async function restore(store, snapshot, confirmReplacement) {
        validate(snapshot);
        if (typeof confirmReplacement !== 'function') {
            throw new TypeError('Herstellen vereist een expliciete bevestigingsfunctie.');
        }
        if (!(await confirmReplacement())) return false;
        await store.replaceData(snapshot, { confirmed: true });
        return true;
    }

    async function download(store) {
        const snapshot = validate(await store.exportData());
        const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `dartlab-backup-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }

    return { FORMAT, VERSION, validate, parse, restore, download };
})();

if (typeof window !== 'undefined') window.DartLabBackup = DartLabBackup;
if (typeof module !== 'undefined' && module.exports) module.exports = DartLabBackup;
