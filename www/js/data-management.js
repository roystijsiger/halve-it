class DataManagement {
    constructor(store, eventBus) {
        this.store = store;
        this.eventBus = eventBus;
    }

    init() {
        document.getElementById('manageDataBtn').addEventListener('click', () => {
            document.getElementById('dataManagementModal').classList.add('active');
        });
        document.getElementById('closeDataManagementBtn').addEventListener('click', () => this.close());
        document.getElementById('dataManagementModal').addEventListener('click', event => {
            if (event.target.id === 'dataManagementModal') this.close();
        });
        document.getElementById('exportBackupBtn').addEventListener('click', () => this.exportBackup());
        document.getElementById('importBackupBtn').addEventListener('click', () => this.importBackup());
    }

    close() {
        document.getElementById('dataManagementModal').classList.remove('active');
    }

    async exportBackup() {
        try {
            await DartLabBackup.download(this.store);
            showToast('Lokale backup gedownload.');
        } catch (error) {
            console.error('Backup exporteren is mislukt:', error);
            showToast(error.message || 'Backup exporteren is mislukt.', 'error');
        }
    }

    async importBackup() {
        const input = document.getElementById('importBackupFile');
        const file = input.files && input.files[0];
        if (!file) {
            showToast('Kies eerst een backupbestand.', 'error');
            return;
        }
        if (file.size > 20 * 1024 * 1024) {
            showToast('Backupbestand is groter dan 20 MB.', 'error');
            return;
        }
        try {
            const snapshot = DartLabBackup.parse(await file.text());
            const restored = await DartLabBackup.restore(this.store, snapshot, () =>
                confirm('Herstellen vervangt alle huidige DartLab-gegevens op dit apparaat. Doorgaan?'));
            if (!restored) return;
            await PlayerNames.refreshProfiles();
            await Statistics.initialize(this.store, this.eventBus);
            await Caller.loadSetting();
            window.dispatchEvent(new Event('playerprofileschanged'));
            this.close();
            showToast('Backup hersteld. De lokale gegevens zijn bijgewerkt.');
        } catch (error) {
            console.error('Backup herstellen is mislukt:', error);
            showToast(error.message || 'Backup herstellen is mislukt.', 'error');
        }
    }
}

if (typeof window !== 'undefined') window.DataManagement = DataManagement;
