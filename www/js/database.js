/* IndexedDB persistence, schema upgrades, and repeatable legacy import. */

const DartLabDatabase = (() => {
    const NAME = 'dartlab-local';
    const VERSION = 2;
    const MIGRATION_KEY = 'legacy-localStorage-v1';
    const LEGACY_STORES = Object.freeze([
        'players', 'gameSessions', 'gameParticipants', 'gameResults',
        'sets', 'legs', 'visits', 'dartThrows', 'highscores', 'events', 'settings'
    ]);
    const GAMIFICATION_STORES = Object.freeze([
        'playerProgress', 'xpTransactions', 'achievementProgress', 'missions',
        'personalRecords', 'activityDays', 'unlockables', 'gamificationSessions',
        'processedGamificationEvents', 'progressionOutbox', 'gamificationNotifications'
    ]);
    const STORES = Object.freeze([...LEGACY_STORES, ...GAMIFICATION_STORES]);

    function createSchema(database, transaction) {
        const schemas = {
            players: [['displayName', 'displayName']],
            gameSessions: [['gameMode', 'gameMode'], ['status', 'status']],
            gameParticipants: [['sessionId', 'sessionId'], ['playerId', 'playerId']],
            gameResults: [['sessionId', 'sessionId'], ['playerId', 'playerId']],
            sets: [['sessionId', 'sessionId']],
            legs: [['sessionId', 'sessionId'], ['setId', 'setId']],
            visits: [['sessionId', 'sessionId'], ['playerId', 'playerId'], ['game', 'gameMode']],
            dartThrows: [['sessionId', 'sessionId'], ['visitId', 'visitId'], ['playerId', 'playerId']],
            highscores: [['playerId', 'playerId'], ['gameMode', 'gameMode']],
            events: [['sessionId', 'sessionId'], ['type', 'type'], ['occurredAt', 'occurredAt']],
            playerProgress: [['playerId', 'playerId']],
            xpTransactions: [['playerId', 'playerId'], ['sourceEventId', 'sourceEventId'], ['createdAt', 'createdAt']],
            achievementProgress: [['playerId', 'playerId'], ['achievementId', 'achievementId']],
            missions: [['playerId', 'playerId'], ['period', 'period'], ['expiresAt', 'expiresAt']],
            personalRecords: [['playerId', 'playerId'], ['recordKey', 'recordKey']],
            activityDays: [['playerId', 'playerId'], ['date', 'date']],
            unlockables: [['playerId', 'playerId'], ['unlockableId', 'unlockableId']],
            gamificationSessions: [['playerId', 'playerId'], ['sessionId', 'sessionId']],
            processedGamificationEvents: [['processedAt', 'processedAt']],
            progressionOutbox: [['deliveredAt', 'deliveredAt'], ['playerId', 'playerId']],
            gamificationNotifications: [['playerId', 'playerId'], ['createdAt', 'createdAt'], ['readAt', 'readAt']]
        };
        STORES.forEach(name => {
            const exists = database.objectStoreNames.contains(name);
            const keyPath = name === 'settings' ? 'key' : name === 'events' ? 'eventId' : 'id';
            const store = exists
                ? transaction.objectStore(name)
                : database.createObjectStore(name, { keyPath });
            (schemas[name] || []).forEach(([index, path]) => {
                if (!store.indexNames.contains(index)) store.createIndex(index, path, { unique: false });
            });
        });
    }

    function parseLegacy(storage, key, expected, defaultValue) {
        const raw = storage.getItem(key);
        if (raw === null) return defaultValue;
        let value;
        try {
            value = JSON.parse(raw);
        } catch (error) {
            throw new Error(`Kan bestaande lokale gegevens (${key}) niet lezen. De brongegevens zijn ongewijzigd.`, { cause: error });
        }
        if (!expected(value)) throw new Error(`Ongeldig formaat van bestaande lokale gegevens (${key}); er is niets gemigreerd.`);
        return value;
    }

    function migrateLegacy(database, storage) {
        if (!storage || typeof storage.getItem !== 'function') return Promise.resolve({ migrated: false, records: 0 });
        const legacy = {
            names: parseLegacy(storage, 'halfItPlayerNames', Array.isArray, []),
            statistics: parseLegacy(storage, 'halfItStatistics',
                value => value && value.version === 1 && Array.isArray(value.visits), { visits: [] }),
            highscores: parseLegacy(storage, 'halfItHighscores', Array.isArray, []),
            inputModes: parseLegacy(storage, 'halfItPlayerInputModes', Array.isArray, []),
            caller: storage.getItem('callerSoundEnabled')
        };
        if (legacy.names.some(name => typeof name !== 'string' || !name.trim())) {
            throw new Error('Ongeldige spelersnamen in bestaande lokale gegevens; de brongegevens zijn ongewijzigd.');
        }
        if (legacy.inputModes.some(entry => !entry || typeof entry.name !== 'string' ||
            typeof entry.game !== 'string' || typeof entry.mode !== 'string')) {
            throw new Error('Ongeldige invoervoorkeuren in bestaande lokale gegevens; de brongegevens zijn ongewijzigd.');
        }
        if (legacy.highscores.some(entry => !entry || typeof entry.name !== 'string' ||
            !Number.isFinite(entry.score) || typeof entry.date !== 'string')) {
            throw new Error('Ongeldige highscores in bestaande lokale gegevens; de brongegevens zijn ongewijzigd.');
        }
        if (legacy.statistics.visits.some(visit => !visit || typeof visit !== 'object' ||
            !Array.isArray(visit.darts) ||
            (visit.visitPoints !== null &&
                (!Number.isInteger(visit.visitPoints) || visit.visitPoints < 0 || visit.visitPoints > 180)) ||
            visit.darts.some(dart => dart !== null && (!dart || typeof dart !== 'object' || Array.isArray(dart))))) {
            throw new Error('Ongeldige statistiekbeurten in bestaande lokale gegevens; de brongegevens zijn ongewijzigd.');
        }

        return new Promise((resolve, reject) => {
            const stores = STORES;
            let transaction;
            try {
                transaction = database.transaction(stores, 'readwrite');
            } catch (error) {
                reject(error);
                return;
            }
            let migrated = false;
            let records = 0;
            transaction.oncomplete = () => resolve({ migrated, records });
            transaction.onerror = () => reject(transaction.error || new Error('Migratie van lokale gegevens is mislukt.'));
            transaction.onabort = () => reject(transaction.error || new Error('Migratie van lokale gegevens is afgebroken.'));

            const settings = transaction.objectStore('settings');
            const check = settings.get(MIGRATION_KEY);
            check.onerror = () => transaction.abort();
            check.onsuccess = () => {
                if (check.result) return;
                const playersByName = new Map();
                const allNames = [
                    ...legacy.names,
                    ...legacy.statistics.visits.map(visit => visit && visit.player),
                    ...legacy.highscores.map(entry => entry.name)
                ].filter(name => typeof name === 'string' && name.trim());
                allNames.forEach(name => {
                    const displayName = name.trim();
                    const normalized = displayName.toLocaleLowerCase();
                    if (playersByName.has(normalized)) return;
                    const player = DartLabDomain.createPlayer(displayName, {
                        kind: /^Speler \d+$/.test(displayName) ? 'guest' : 'local'
                    });
                    playersByName.set(normalized, player);
                    transaction.objectStore('players').put(player);
                    records++;
                });

                const sessionIds = new Map();
                const participants = new Set();
                legacy.statistics.visits.forEach((visit, index) => {
                    const oldGameId = typeof visit.gameId === 'string' && visit.gameId
                        ? visit.gameId : `unknown-${index}`;
                    const sessionKey = `${visit.game || 'unknown'}:${oldGameId}`;
                    let sessionId = sessionIds.get(sessionKey);
                    if (!sessionId) {
                        sessionId = DartLabDomain.newId();
                        sessionIds.set(sessionKey, sessionId);
                        transaction.objectStore('gameSessions').put(DartLabDomain.createGameSession(
                            ['x01', 'half-it'].includes(visit.game) ? visit.game : 'half-it',
                            { legacyGameId: oldGameId, originalGameMode: visit.game || null },
                            { id: sessionId, status: 'legacy', startedAt: visit.recordedAt || new Date().toISOString() }
                        ));
                        records++;
                    }
                    const player = typeof visit.player === 'string'
                        ? playersByName.get(visit.player.trim().toLocaleLowerCase()) : null;
                    const domainVisit = {
                        ...visit,
                        id: DartLabDomain.newId(),
                        sessionId,
                        playerId: player ? player.id : null,
                        gameMode: visit.game || 'unknown',
                        scoreSource: Number.isInteger(visit.visitPoints) ? 'recorded' : 'unknown',
                        score: Number.isInteger(visit.visitPoints) ? visit.visitPoints : null,
                        dartsThrown: visit.detail === 'visit' ? null : visit.darts.filter(Boolean).length
                    };
                    transaction.objectStore('visits').put(domainVisit);
                    records++;
                    const participantKey = `${sessionId}:${player ? player.id : `unknown-${visit.playerIndex || 0}`}`;
                    if (!participants.has(participantKey)) {
                        participants.add(participantKey);
                        transaction.objectStore('gameParticipants').put({
                            id: DartLabDomain.newId(),
                            sessionId,
                            playerId: player ? player.id : null,
                            role: 'human',
                            order: Number.isInteger(visit.playerIndex) ? visit.playerIndex : 0,
                            metadata: player ? {} : { legacyName: visit.player || null }
                        });
                        records++;
                    }
                    visit.darts.forEach((dart, position) => {
                        if (!dart) return;
                        transaction.objectStore('dartThrows').put({
                            ...dart,
                            id: DartLabDomain.newId(),
                            sessionId,
                            visitId: domainVisit.id,
                            playerId: player ? player.id : null,
                            position: dart.position || position + 1,
                            source: 'recorded'
                        });
                        records++;
                    });
                });

                legacy.highscores.forEach(entry => {
                    const player = playersByName.get(entry.name.trim().toLocaleLowerCase());
                    transaction.objectStore('highscores').put({
                        ...entry,
                        id: DartLabDomain.newId(),
                        playerId: player ? player.id : null,
                        gameMode: 'half-it',
                        recordedAt: entry.date
                    });
                    records++;
                });
                legacy.inputModes.forEach((entry, index) => {
                    transaction.objectStore('settings').put({
                        key: `input-mode:${encodeURIComponent(entry.name.trim().toLocaleLowerCase())}:${entry.game}`,
                        value: entry.mode,
                        legacyIndex: index
                    });
                    records++;
                });
                if (legacy.caller !== null) {
                    transaction.objectStore('settings').put({
                        key: 'callerSoundEnabled',
                        value: legacy.caller
                    });
                    records++;
                }
                settings.put({ key: MIGRATION_KEY, value: true, migratedAt: new Date().toISOString() });
                migrated = true;
            };
        });
    }

    class Store {
        constructor(database) {
            this.database = database;
        }

        static async open(options = {}) {
            const indexedDBApi = options.indexedDB || globalThis.indexedDB;
            if (!indexedDBApi) throw new Error('IndexedDB is niet beschikbaar; DartLab kan lokale gegevens niet veilig opslaan.');
            const request = indexedDBApi.open(NAME, VERSION);
            request.onupgradeneeded = () => createSchema(request.result, request.transaction);
            const database = await new Promise((resolve, reject) => {
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error || new Error('De DartLab-database kan niet worden geopend.'));
                request.onblocked = () => reject(new Error('Database-upgrade geblokkeerd. Sluit andere DartLab-tabbladen en probeer opnieuw.'));
            });
            database.onversionchange = () => database.close();
            const store = new Store(database);
            try {
                await migrateLegacy(database, options.storage || globalThis.localStorage);
                return store;
            } catch (error) {
                store.close();
                throw error;
            }
        }

        ensureStore(name) {
            if (!STORES.includes(name)) throw new RangeError(`Onbekende databasecollectie: ${name}`);
        }

        async get(name, key) {
            this.ensureStore(name);
            const transaction = this.database.transaction(name, 'readonly');
            const request = transaction.objectStore(name).get(key);
            return new Promise((resolve, reject) => {
                request.onsuccess = () => resolve(request.result || null);
                request.onerror = () => reject(request.error || new Error(`Kan ${name}-record niet lezen.`));
            });
        }

        async list(name) {
            this.ensureStore(name);
            const transaction = this.database.transaction(name, 'readonly');
            const request = transaction.objectStore(name).getAll();
            return new Promise((resolve, reject) => {
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error || new Error(`Kan ${name}-records niet lezen.`));
            });
        }

        async put(name, record) {
            this.ensureStore(name);
            const transaction = this.database.transaction(name, 'readwrite');
            const request = transaction.objectStore(name).put(record);
            return new Promise((resolve, reject) => {
                transaction.oncomplete = () => resolve(request.result);
                transaction.onerror = () => reject(transaction.error || new Error(`Kan ${name}-record niet opslaan.`));
                transaction.onabort = () => reject(transaction.error || new Error(`Opslaan van ${name}-record is afgebroken.`));
            });
        }

        async remove(name, key) {
            this.ensureStore(name);
            const transaction = this.database.transaction(name, 'readwrite');
            transaction.objectStore(name).delete(key);
            return new Promise((resolve, reject) => {
                transaction.oncomplete = () => resolve();
                transaction.onerror = () => reject(transaction.error || new Error(`Kan ${name}-record niet verwijderen.`));
                transaction.onabort = () => reject(transaction.error || new Error(`Verwijderen van ${name}-record is afgebroken.`));
            });
        }

        async appendEvent(event) {
            this.ensureStore('events');
            const transaction = this.database.transaction('events', 'readwrite');
            const store = transaction.objectStore('events');
            const existing = store.get(event.eventId);
            let inserted = false;
            existing.onsuccess = () => {
                if (existing.result) return;
                store.put(event);
                inserted = true;
            };
            return new Promise((resolve, reject) => {
                transaction.oncomplete = () => resolve(inserted);
                transaction.onerror = () => reject(transaction.error || new Error('Domeinevent kon niet worden opgeslagen.'));
                transaction.onabort = () => reject(transaction.error || new Error('Opslaan van domeinevent is afgebroken.'));
            });
        }

        async createPlayer(displayName, options = {}) {
            if (typeof displayName !== 'string') throw new TypeError('Een spelersprofiel heeft een weergavenaam nodig.');
            const normalized = displayName.trim().toLocaleLowerCase();
            if ((await this.list('players')).some(player =>
                player.displayName.toLocaleLowerCase() === normalized && player.kind !== 'guest')) {
                throw new Error('Er bestaat al een lokaal profiel met deze naam.');
            }
            const player = DartLabDomain.createPlayer(displayName, options);
            await this.put('players', player);
            return player;
        }

        async updatePlayer(id, changes) {
            const current = await this.get('players', id);
            if (!current) throw new Error('Spelersprofiel bestaat niet meer.');
            const displayName = typeof changes.displayName === 'string' ? changes.displayName.trim() : current.displayName;
            if (!displayName) throw new TypeError('Een spelersprofiel heeft een weergavenaam nodig.');
            const duplicate = (await this.list('players')).some(player =>
                player.id !== id && player.kind !== 'guest' &&
                player.displayName.toLocaleLowerCase() === displayName.toLocaleLowerCase());
            if (duplicate) throw new Error('Er bestaat al een lokaal profiel met deze naam.');
            const updated = {
                ...current,
                displayName,
                avatar: Object.prototype.hasOwnProperty.call(changes, 'avatar') ? changes.avatar || null : current.avatar,
                updatedAt: new Date().toISOString()
            };
            await this.put('players', updated);
            return updated;
        }

        async deletePlayer(id) {
            const player = await this.get('players', id);
            if (!player) return false;
            const relatedStores = [
                'gameParticipants', 'gameResults', 'visits', 'dartThrows', 'highscores',
                ...GAMIFICATION_STORES.filter(name => name !== 'processedGamificationEvents')
            ];
            const transaction = this.database.transaction(['players', 'settings', ...relatedStores], 'readwrite');
            transaction.objectStore('players').delete(id);
            transaction.objectStore('settings').delete(`career:${id}`);
            relatedStores.forEach(name => {
                const request = transaction.objectStore(name).getAll();
                request.onsuccess = () => request.result.filter(record => record.playerId === id)
                    .forEach(record => {
                        if (GAMIFICATION_STORES.includes(name)) {
                            transaction.objectStore(name).delete(record.id);
                            return;
                        }
                        record.playerNameAtPlay = record.playerNameAtPlay || player.displayName;
                        record.playerId = null;
                        if (name === 'gameParticipants') {
                            record.metadata = { ...(record.metadata || {}), formerDisplayName: player.displayName };
                        }
                        transaction.objectStore(name).put(record);
                    });
            });
            await new Promise((resolve, reject) => {
                transaction.oncomplete = resolve;
                transaction.onerror = () => reject(transaction.error || new Error('Spelersprofiel kon niet worden verwijderd.'));
                transaction.onabort = () => reject(transaction.error || new Error('Verwijderen van spelersprofiel is afgebroken.'));
            });
            return true;
        }

        async commitGamificationEvent(eventId, recordsByStore, deletesByStore = {}) {
            if (typeof eventId !== 'string' || !eventId || !recordsByStore ||
                typeof recordsByStore !== 'object' || Array.isArray(recordsByStore)) {
                throw new TypeError('Een gamificationtransactie vereist een event-ID en gegevenscollecties.');
            }
            const deletes = deletesByStore || {};
            const names = [...new Set([...Object.keys(recordsByStore), ...Object.keys(deletes)])];
            names.forEach(name => {
                this.ensureStore(name);
                if (name === 'processedGamificationEvents' || !Array.isArray(recordsByStore[name])) {
                    if (!recordsByStore[name] && Array.isArray(deletes[name])) return;
                    throw new TypeError('Ongeldige gegevenscollectie voor gamification.');
                }
                if (deletes[name] && !Array.isArray(deletes[name])) {
                    throw new TypeError('Ongeldige verwijderlijst voor gamification.');
                }
                (recordsByStore[name] || []).forEach(record => {
                    const key = name === 'events' ? record && record.eventId : record && record.id;
                    if (typeof key !== 'string' || !key) {
                        throw new TypeError(`Een record in ${name} heeft een ID nodig.`);
                    }
                });
                (deletes[name] || []).forEach(id => {
                    if (typeof id !== 'string' || !id) throw new TypeError(`Ongeldige sleutel voor ${name}.`);
                });
            });
            const transaction = this.database.transaction(
                [...new Set([...names, 'processedGamificationEvents'])],
                'readwrite'
            );
            let committed = false;
            const marker = transaction.objectStore('processedGamificationEvents').get(eventId);
            marker.onsuccess = () => {
                if (marker.result) return;
                names.forEach(name => {
                    (deletes[name] || []).forEach(id => transaction.objectStore(name).delete(id));
                    (recordsByStore[name] || []).forEach(record =>
                        transaction.objectStore(name).put(record));
                });
                transaction.objectStore('processedGamificationEvents').put({
                    id: eventId,
                    processedAt: new Date().toISOString()
                });
                committed = true;
            };
            await new Promise((resolve, reject) => {
                transaction.oncomplete = resolve;
                transaction.onerror = () => reject(transaction.error || new Error('Gamificationgegevens konden niet worden opgeslagen.'));
                transaction.onabort = () => reject(transaction.error || new Error('Opslaan van gamificationgegevens is afgebroken.'));
            });
            return committed;
        }

        async addParticipants(sessionId, players) {
            const transaction = this.database.transaction('gameParticipants', 'readwrite');
            const store = transaction.objectStore('gameParticipants');
            players.forEach((player, order) => store.put({
                id: DartLabDomain.newId(),
                sessionId,
                playerId: player.id || null,
                role: player.kind === 'ai' ? 'ai' : player.kind === 'guest' ? 'guest' : 'human',
                order,
                metadata: { displayName: player.displayName || player.name }
            }));
            await new Promise((resolve, reject) => {
                transaction.oncomplete = resolve;
                transaction.onerror = () => reject(transaction.error || new Error('Speldeelnemers konden niet worden opgeslagen.'));
                transaction.onabort = () => reject(transaction.error || new Error('Opslaan van speldeelnemers is afgebroken.'));
            });
        }

        async recordVisit(visit) {
            DartLabDomain.validateVisit(visit);
            if (!visit.id || !visit.sessionId) throw new TypeError('Een opgeslagen beurt heeft een ID en sessie nodig.');
            const event = DartLabDomain.createEvent('visit.completed', visit.sessionId, {
                visitId: visit.id,
                playerId: visit.playerId || null,
                inputDetail: visit.detail,
                score: visit.visitPoints,
                scoreSource: visit.scoreSource || 'recorded'
            });
            const transaction = this.database.transaction(['visits', 'dartThrows', 'events'], 'readwrite');
            const visits = transaction.objectStore('visits');
            const existing = visits.get(visit.id);
            let inserted = false;
            existing.onsuccess = () => {
                if (existing.result) return;
                visits.put(visit);
                visit.darts.forEach((dart, position) => {
                    if (!dart) return;
                    transaction.objectStore('dartThrows').put({
                        ...dart,
                        id: DartLabDomain.newId(),
                        sessionId: visit.sessionId,
                        visitId: visit.id,
                        playerId: visit.playerId || null,
                        position: dart.position || position + 1,
                        source: 'recorded'
                    });
                });
                transaction.objectStore('events').put(event);
                inserted = true;
            };
            await new Promise((resolve, reject) => {
                transaction.oncomplete = () => resolve();
                transaction.onerror = () => reject(transaction.error || new Error('Beurt kon niet worden opgeslagen.'));
                transaction.onabort = () => reject(transaction.error || new Error('Opslaan van beurt is afgebroken.'));
            });
            return { inserted, event };
        }

        async correctVisit(visit) {
            DartLabDomain.validateVisit(visit);
            const transaction = this.database.transaction(['visits', 'dartThrows', 'events'], 'readwrite');
            const visits = transaction.objectStore('visits');
            const existing = visits.get(visit.id);
            let event = null;
            existing.onsuccess = () => {
                if (!existing.result) {
                    transaction.abort();
                    return;
                }
                const previous = existing.result;
                event = DartLabDomain.createEvent('visit.corrected', visit.sessionId, {
                    visitId: visit.id,
                    previousScore: previous.visitPoints,
                    score: visit.visitPoints,
                    previousDetail: previous.detail,
                    detail: visit.detail,
                    previous
                });
                visits.put({ ...visit, correctedAt: new Date().toISOString() });
                const darts = transaction.objectStore('dartThrows');
                const existingDarts = darts.getAll();
                existingDarts.onsuccess = () => {
                    existingDarts.result.filter(dart => dart.visitId === visit.id)
                        .forEach(dart => darts.delete(dart.id));
                    visit.darts.forEach((dart, position) => {
                        if (!dart) return;
                        darts.put({
                            ...dart,
                            id: DartLabDomain.newId(),
                            sessionId: visit.sessionId,
                            visitId: visit.id,
                            playerId: visit.playerId || null,
                            position: dart.position || position + 1,
                            source: 'recorded'
                        });
                    });
                    transaction.objectStore('events').put(event);
                };
            };
            await new Promise((resolve, reject) => {
                transaction.oncomplete = resolve;
                transaction.onerror = () => reject(transaction.error || new Error('Beurtcorrectie kon niet worden opgeslagen.'));
                transaction.onabort = () => reject(transaction.error || new Error('Opslaan van beurtcorrectie is afgebroken.'));
            });
            if (!event) throw new Error('De beurt die je wilt corrigeren bestaat niet meer.');
            return event;
        }

        async finishSession(sessionId, status, results = [], eventType = 'game.completed') {
            if (!['completed', 'abandoned'].includes(status)) throw new RangeError('Ongeldige eindstatus van de sessie.');
            const transaction = this.database.transaction(['gameSessions', 'gameResults', 'highscores', 'events'], 'readwrite');
            const sessions = transaction.objectStore('gameSessions');
            const request = sessions.get(sessionId);
            let event = null;
            let missing = false;
            let finished = false;
            request.onsuccess = () => {
                const session = request.result;
                if (!session) {
                    missing = true;
                    transaction.abort();
                    return;
                }
                if (session.status !== 'active') return;
                const timestamp = new Date().toISOString();
                session.status = status;
                session.completedAt = status === 'completed' ? timestamp : null;
                session.updatedAt = timestamp;
                delete session.checkpoint;
                event = DartLabDomain.createEvent(eventType, sessionId, {
                    status,
                    resultCount: results.length
                }, { occurredAt: timestamp });
                sessions.put(session);
                results.forEach(result => {
                    transaction.objectStore('gameResults').put({
                        id: DartLabDomain.newId(),
                        sessionId,
                        playerId: result.playerId || null,
                        rank: Number.isInteger(result.rank) ? result.rank : null,
                        score: Number.isFinite(result.score) ? result.score : null,
                        won: typeof result.won === 'boolean' ? result.won : null,
                        data: { ...result }
                    });
                    if (result.highscore === true) {
                        transaction.objectStore('highscores').put({
                            id: DartLabDomain.newId(),
                            playerId: result.playerId || null,
                            playerNameAtPlay: result.name || null,
                            gameMode: session.gameMode,
                            score: result.score,
                            recordedAt: timestamp
                        });
                    }
                });
                transaction.objectStore('events').put(event);
                finished = true;
            };
            await new Promise((resolve, reject) => {
                transaction.oncomplete = resolve;
                transaction.onerror = () => reject(transaction.error || new Error('Spelresultaat kon niet worden opgeslagen.'));
                transaction.onabort = () => reject(missing
                    ? new Error('Spelsessie bestaat niet meer.')
                    : transaction.error || new Error('Opslaan van spelresultaat is afgebroken.'));
            });
            return finished ? event : false;
        }

        async createSet(sessionId, number, metadata = {}) {
            const set = {
                id: DartLabDomain.newId(),
                sessionId,
                number,
                status: 'active',
                startedAt: new Date().toISOString(),
                completedAt: null,
                winnerPlayerId: null,
                metadata: { ...metadata }
            };
            await this.put('sets', set);
            return set;
        }

        async recordLeg(sessionId, setId, number, winnerPlayerId, metadata = {}) {
            const leg = {
                id: DartLabDomain.newId(),
                sessionId,
                setId,
                number,
                status: 'completed',
                startedAt: metadata.startedAt || new Date().toISOString(),
                completedAt: new Date().toISOString(),
                winnerPlayerId: winnerPlayerId || null,
                metadata: { ...metadata }
            };
            const event = DartLabDomain.createEvent('leg.completed', sessionId, {
                legId: leg.id,
                setId,
                number,
                winnerPlayerId: leg.winnerPlayerId,
                ...metadata
            });
            const transaction = this.database.transaction(['legs', 'events'], 'readwrite');
            transaction.objectStore('legs').put(leg);
            transaction.objectStore('events').put(event);
            await new Promise((resolve, reject) => {
                transaction.oncomplete = resolve;
                transaction.onerror = () => reject(transaction.error || new Error('Legresultaat kon niet worden opgeslagen.'));
                transaction.onabort = () => reject(transaction.error || new Error('Opslaan van legresultaat is afgebroken.'));
            });
            return event;
        }

        async completeSet(setId, winnerPlayerId, metadata = {}) {
            const set = await this.get('sets', setId);
            if (!set) throw new Error('Set bestaat niet meer.');
            if (set.status !== 'active') return false;
            set.status = 'completed';
            set.completedAt = new Date().toISOString();
            set.winnerPlayerId = winnerPlayerId || null;
            set.metadata = { ...set.metadata, ...metadata };
            const event = DartLabDomain.createEvent('set.completed', set.sessionId, {
                setId,
                number: set.number,
                winnerPlayerId: set.winnerPlayerId,
                ...metadata
            });
            const transaction = this.database.transaction(['sets', 'events'], 'readwrite');
            transaction.objectStore('sets').put(set);
            transaction.objectStore('events').put(event);
            await new Promise((resolve, reject) => {
                transaction.oncomplete = resolve;
                transaction.onerror = () => reject(transaction.error || new Error('Setresultaat kon niet worden opgeslagen.'));
                transaction.onabort = () => reject(transaction.error || new Error('Opslaan van setresultaat is afgebroken.'));
            });
            return event;
        }

        async clearStatistics() {
            const transaction = this.database.transaction(['visits', 'dartThrows', 'events'], 'readwrite');
            transaction.objectStore('visits').clear();
            transaction.objectStore('dartThrows').clear();
            const events = transaction.objectStore('events');
            const request = events.getAll();
            request.onsuccess = () => request.result
                .filter(event => event.type === 'visit.completed' || event.type === 'visit.corrected' ||
                    event.type === 'dart.thrown' || event.type === 'dart.corrected')
                .forEach(event => events.delete(event.eventId));
            await new Promise((resolve, reject) => {
                transaction.oncomplete = resolve;
                transaction.onerror = () => reject(transaction.error || new Error('Statistieken konden niet worden gewist.'));
                transaction.onabort = () => reject(transaction.error || new Error('Wissen van statistieken is afgebroken.'));
            });
        }

        async createSession(gameMode, metadata = {}, options = {}) {
            const session = DartLabDomain.createGameSession(gameMode, metadata, options);
            await this.put('gameSessions', session);
            return session;
        }

        async saveCareer(state, expectedRevision) {
            if (!state || typeof state.playerId !== 'string' || !state.playerId ||
                !Number.isSafeInteger(state.revision) ||
                !(expectedRevision === null && state.revision === 0 ||
                    Number.isSafeInteger(expectedRevision) && state.revision === expectedRevision + 1)) {
                throw new TypeError('Ongeldige carrièrewijziging.');
            }
            const transaction = this.database.transaction('settings', 'readwrite');
            const settings = transaction.objectStore('settings');
            const key = `career:${state.playerId}`;
            const request = settings.get(key);
            let saved = false;
            request.onsuccess = () => {
                const existing = request.result;
                if (expectedRevision === null ? Boolean(existing) :
                    !existing || !existing.value || existing.value.revision !== expectedRevision) return;
                settings.put({ key, value: state });
                saved = true;
            };
            await new Promise((resolve, reject) => {
                transaction.oncomplete = resolve;
                transaction.onerror = () => reject(transaction.error || new Error('Carrière kon niet worden opgeslagen.'));
                transaction.onabort = () => reject(transaction.error || new Error('Opslaan van carrière is afgebroken.'));
            });
            return saved;
        }

        async startSession(gameMode, metadata, players) {
            const session = DartLabDomain.createGameSession(gameMode, metadata);
            const event = DartLabDomain.createEvent('game.started', session.id, {
                gameMode,
                participantIds: players.map(player => player.id || null)
            });
            const career = metadata && metadata.career;
            if (career && (gameMode !== 'x01' || !players[0] || players[0].id !== career.playerId ||
                typeof career.matchId !== 'string' || !Number.isSafeInteger(career.revision))) {
                throw new TypeError('Ongeldige carrièrewedstrijd.');
            }
            const transaction = this.database.transaction(
                ['gameSessions', 'gameParticipants', 'events', ...(career ? ['settings'] : [])], 'readwrite');
            let conflict = false;
            const writeSession = () => {
                transaction.objectStore('gameSessions').put(session);
                players.forEach((player, order) => transaction.objectStore('gameParticipants').put({
                    id: DartLabDomain.newId(),
                    sessionId: session.id,
                    playerId: player.id || null,
                    role: player.kind === 'ai' ? 'ai' : player.kind === 'guest' ? 'guest' : 'human',
                    order,
                    metadata: { displayName: player.displayName || player.name }
                }));
                transaction.objectStore('events').put(event);
            };
            if (career) {
                const settings = transaction.objectStore('settings');
                const request = settings.get(`career:${career.playerId}`);
                request.onsuccess = () => {
                    const record = request.result;
                    if (!record || !record.value || record.value.revision !== career.revision ||
                        record.value.nextMatchId !== career.matchId || record.value.pendingSessionId !== null) {
                        conflict = true;
                        transaction.abort();
                        return;
                    }
                    record.value.pendingSessionId = session.id;
                    record.value.revision++;
                    settings.put(record);
                    writeSession();
                };
            } else {
                writeSession();
            }
            await new Promise((resolve, reject) => {
                transaction.oncomplete = resolve;
                transaction.onerror = () => reject(transaction.error || new Error('Spelsessie kon niet worden gestart.'));
                transaction.onabort = () => reject(conflict
                    ? new Error('Deze carrièrewedstrijd is al gestart of de carrière is gewijzigd.')
                    : transaction.error || new Error('Starten van spelsessie is afgebroken.'));
            });
            return { session, event };
        }

        async listActiveSessions() {
            return (await this.list('gameSessions'))
                .filter(session => session.status === 'active')
                .sort((left, right) =>
                    String(right.updatedAt || '').localeCompare(String(left.updatedAt || '')));
        }

        async saveCheckpoint(sessionId, gameMode, state) {
            if (typeof sessionId !== 'string' || !sessionId || typeof gameMode !== 'string' || !gameMode) {
                throw new TypeError('Een checkpoint moet bij een spelsessie en spelmodus horen.');
            }
            const serializedState = JSON.stringify(state);
            if (serializedState === undefined) throw new TypeError('De spelstatus kan niet worden opgeslagen.');
            const checkpoint = {
                version: 1,
                gameMode,
                savedAt: new Date().toISOString(),
                state: JSON.parse(serializedState)
            };
            const transaction = this.database.transaction('gameSessions', 'readwrite');
            const sessions = transaction.objectStore('gameSessions');
            const request = sessions.get(sessionId);
            let missing = false;
            let saved = false;
            request.onsuccess = () => {
                const session = request.result;
                if (!session) {
                    missing = true;
                    transaction.abort();
                    return;
                }
                if (session.status !== 'active' || session.gameMode !== gameMode) return;
                session.checkpoint = checkpoint;
                session.updatedAt = checkpoint.savedAt;
                sessions.put(session);
                saved = true;
            };
            await new Promise((resolve, reject) => {
                transaction.oncomplete = resolve;
                transaction.onerror = () => reject(transaction.error || new Error('Spelstatus kon niet worden opgeslagen.'));
                transaction.onabort = () => reject(missing
                    ? new Error('Spelsessie bestaat niet meer.')
                    : transaction.error || new Error('Opslaan van spelstatus is afgebroken.'));
            });
            return saved;
        }

        async clearCollection(name) {
            this.ensureStore(name);
            const transaction = this.database.transaction(name, 'readwrite');
            transaction.objectStore(name).clear();
            await new Promise((resolve, reject) => {
                transaction.oncomplete = resolve;
                transaction.onerror = () => reject(transaction.error || new Error(`Kan ${name}-gegevens niet wissen.`));
                transaction.onabort = () => reject(transaction.error || new Error(`Wissen van ${name}-gegevens is afgebroken.`));
            });
        }

        async exportData() {
            const data = {};
            for (const name of STORES) data[name] = await this.list(name);
            return { format: 'dartlab-backup', version: 2, exportedAt: new Date().toISOString(), data };
        }

        async replaceData(snapshot, options = {}) {
            if (options.confirmed !== true) {
                throw new Error('Bevestiging is vereist voordat lokale gegevens worden vervangen.');
            }
            if (!snapshot || snapshot.format !== 'dartlab-backup' || snapshot.version !== VERSION ||
                !snapshot.data || STORES.some(name => !Array.isArray(snapshot.data[name]))) {
                throw new Error('De backup is ongeldig; lokale gegevens zijn niet gewijzigd.');
            }
            const transaction = this.database.transaction(STORES, 'readwrite');
            STORES.forEach(name => transaction.objectStore(name).clear());
            STORES.forEach(name => snapshot.data[name].forEach(record => transaction.objectStore(name).put(record)));
            transaction.objectStore('settings').put({
                key: MIGRATION_KEY,
                value: true,
                importedAt: new Date().toISOString()
            });
            await new Promise((resolve, reject) => {
                transaction.oncomplete = resolve;
                transaction.onerror = () => reject(transaction.error || new Error('Herstellen van de backup is mislukt.'));
                transaction.onabort = () => reject(transaction.error || new Error('Herstellen van de backup is afgebroken.'));
            });
        }

        close() {
            this.database.close();
        }
    }

    return { NAME, VERSION, LEGACY_STORES, GAMIFICATION_STORES, STORES, Store, migrateLegacy };
})();

if (typeof window !== 'undefined') window.DartLabDatabase = DartLabDatabase;
if (typeof module !== 'undefined' && module.exports) module.exports = DartLabDatabase;
