const Statistics = {
    STORAGE_KEY: 'halfItStatistics',
    VERSION: 1,
    store: null,
    eventBus: null,
    visitsCache: null,

    async initialize(store, eventBus) {
        this.store = store;
        this.eventBus = eventBus;
        this.visitsCache = (await store.list('visits'))
            .sort((left, right) => String(left.recordedAt).localeCompare(String(right.recordedAt)));
    },

    newGameId() {
        return typeof DartLabDomain !== 'undefined'
            ? DartLabDomain.newId()
            : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    },

    getVisits() {
        if (this.visitsCache) return this.visitsCache.filter(visit => !visit.voided);
        const saved = localStorage.getItem(this.STORAGE_KEY);
        if (!saved) return [];
        const data = JSON.parse(saved);
        if (data.version !== this.VERSION || !Array.isArray(data.visits)) {
            throw new Error('Onbekend formaat van opgeslagen statistieken.');
        }
        return data.visits.filter(visit => !visit.voided);
    },

    recordVisit(visit) {
        if (this.store) {
            const record = {
                ...visit,
                id: visit.id || this.newGameId(),
                sessionId: visit.sessionId || visit.gameId,
                playerId: visit.playerId || null,
                scoreSource: visit.visitPoints === null ? 'unknown' : 'recorded',
                score: Number.isInteger(visit.visitPoints) ? visit.visitPoints : null,
                dartsThrown: Number.isInteger(visit.dartsThrown)
                    ? visit.dartsThrown
                    : visit.detail === 'darts' ? visit.darts.filter(Boolean).length : null,
                recordedAt: new Date().toISOString()
            };
            if (this.visitsCache.some(item => item.id === record.id)) return Promise.resolve(false);
            this.visitsCache.push(record);
            return this.store.recordVisit(record).then(async result => {
                if (!result.inserted) {
                    this.visitsCache = this.visitsCache.filter(item => item.id !== record.id);
                    return false;
                }
                if (this.eventBus) {
                    try {
                        await this.eventBus.dispatchPersisted(result.event);
                    } catch (error) {
                        console.error('Een luisteraar kon de beurtgebeurtenis niet verwerken:', error);
                        showToast('Een onderdeel kon de opgeslagen beurt niet verwerken.', 'error');
                    }
                }
                return true;
            }).catch(error => {
                this.visitsCache = this.visitsCache.filter(item => item.id !== record.id);
                console.error('Kon statistieken niet opslaan:', error);
                showToast('Statistieken konden niet worden opgeslagen.', 'error');
                return false;
            });
        }
        try {
            const visits = this.getVisits();
            if (visit.id && visits.some(item => item.id === visit.id)) return;
            visits.push({ ...visit, recordedAt: new Date().toISOString() });
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify({ version: this.VERSION, visits }));
        } catch (error) {
            console.error('Kon statistieken niet opslaan:', error);
            showToast('Statistieken konden niet worden opgeslagen.', 'error');
        }
    },

    async reset() {
        if (this.store) {
            await this.store.clearStatistics();
            this.visitsCache = [];
        } else {
            localStorage.removeItem(this.STORAGE_KEY);
        }
    },

    async correctVisit(id, changes) {
        const source = this.visitsCache || this.getVisits();
        const index = source.findIndex(visit => visit.id === id);
        if (index === -1) throw new Error('De beurt die je wilt corrigeren bestaat niet meer.');
        const previous = source[index];
        const updated = { ...previous, ...changes, id };
        if (this.store) {
            this.visitsCache[index] = updated;
            let event;
            try {
                event = await this.store.correctVisit(updated);
            } catch (error) {
                this.visitsCache[index] = previous;
                throw error;
            }
            if (this.eventBus) {
                try {
                    await this.eventBus.dispatchPersisted(event);
                } catch (error) {
                    console.error('Een luisteraar kon de correctiegebeurtenis niet verwerken:', error);
                    showToast('Een onderdeel kon de opgeslagen correctie niet verwerken.', 'error');
                }
            }
            return true;
        }
        const saved = localStorage.getItem(this.STORAGE_KEY);
        if (!saved) throw new Error('Opgeslagen statistieken bestaan niet meer.');
        const data = JSON.parse(saved);
        data.visits = data.visits.map(visit => visit.id === id ? updated : visit);
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(data));
        return true;
    },

    async undoVisit(id) {
        const visit = (this.visitsCache || this.getVisits()).find(item => item.id === id);
        if (!visit) throw new Error('De beurt die je wilt ongedaan maken bestaat niet meer.');
        return this.correctVisit(id, {
            voided: true,
            visitPoints: null,
            score: null,
            scoreSource: 'unknown',
            outcome: 'undone',
            detail: 'partial',
            darts: []
        });
    },

    recentDarts(visits, limit) {
        const darts = visits.flatMap(visit => visit.darts.filter(Boolean));
        return limit === null ? darts : darts.slice(-limit);
    },

    summarize(visits) {
        visits = visits.filter(visit => !visit.voided);
        const darts = visits.flatMap(visit => visit.darts.filter(Boolean));
        const totals = visits.filter(visit => visit.visitPoints !== null);
        const x01 = visits.filter(visit => visit.game === 'x01');
        const recordedCheckouts = x01.filter(visit => visit.checkoutOpportunity === true &&
            Number.isInteger(visit.checkoutAttempts) && visit.checkoutAttempts >= 0 &&
            visit.checkoutAttempts <= 3 && (visit.outcome !== 'checkout' || visit.checkoutAttempts > 0) &&
            (!Number.isInteger(visit.dartsThrown) || visit.checkoutAttempts <= visit.dartsThrown));
        const checkout = {
            successes: recordedCheckouts.filter(visit => visit.outcome === 'checkout').length,
            attempts: recordedCheckouts.reduce((sum, visit) => sum + visit.checkoutAttempts, 0),
            recordedVisits: recordedCheckouts.length,
            skippedVisits: x01.filter(visit => visit.checkoutOpportunity === true &&
                visit.checkoutAttempts == null).length,
            untrackedVisits: x01.filter(visit => typeof visit.checkoutOpportunity !== 'boolean').length
        };
        const positions = [1, 2, 3].map(position => {
            const known = darts.filter(dart => dart.position === position && typeof dart.onTarget === 'boolean');
            return { position, hits: known.filter(dart => dart.onTarget).length, total: known.length };
        });
        return {
            visits: visits.length,
            darts: darts.length,
            unknownDartVisits: visits.filter(visit => visit.detail !== 'darts').length,
            averageVisit: totals.length ? totals.reduce((sum, visit) => sum + visit.visitPoints, 0) / totals.length : null,
            totalVisits: totals.length,
            positions,
            checkout
        };
    }
};

window.Statistics = Statistics;
