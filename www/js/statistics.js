const Statistics = {
    STORAGE_KEY: 'halfItStatistics',
    VERSION: 1,

    newGameId() {
        return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    },

    getVisits() {
        const saved = localStorage.getItem(this.STORAGE_KEY);
        if (!saved) return [];
        const data = JSON.parse(saved);
        if (data.version !== this.VERSION || !Array.isArray(data.visits)) {
            throw new Error('Onbekend formaat van opgeslagen statistieken.');
        }
        return data.visits;
    },

    recordVisit(visit) {
        try {
            const visits = this.getVisits();
            visits.push({ ...visit, recordedAt: new Date().toISOString() });
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify({ version: this.VERSION, visits }));
        } catch (error) {
            console.error('Kon statistieken niet opslaan:', error);
            showToast('Statistieken konden niet worden opgeslagen.', 'error');
        }
    },

    recentDarts(visits, limit) {
        const darts = visits.flatMap(visit => visit.darts.filter(Boolean));
        return limit === null ? darts : darts.slice(-limit);
    },

    summarize(visits) {
        const darts = visits.flatMap(visit => visit.darts.filter(Boolean));
        const totals = visits.filter(visit => visit.visitPoints !== null);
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
            positions
        };
    }
};

window.Statistics = Statistics;
