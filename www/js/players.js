// Gedeelde spelersnamen voor alle speltypes, opgeslagen in localStorage.
const PlayerNames = {
    STORAGE_KEY: 'halfItPlayerNames',
    INPUT_MODES_KEY: 'halfItPlayerInputModes',
    INPUT_MODES: { x01: ['manual', 'keyboard', 'dartboard'], 'half-it': ['buttons', 'dartboard'] },
    NEW_PLAYER_VALUE: '__new__',
    MAX_NAMES: 20,
    store: null,
    profiles: [],
    inputModes: [],

    async initialize(store) {
        this.store = store;
        await this.refreshProfiles();
    },

    async refreshProfiles() {
        if (this.store) {
            this.profiles = await this.store.list('players');
            this.inputModes = (await this.store.list('settings'))
                .filter(setting => setting.key.startsWith('input-mode:'))
                .map(setting => {
                    const [, encodedName, game] = setting.key.split(':');
                    const name = decodeURIComponent(encodedName);
                    return { name, game, mode: setting.value };
                });
        }
        return this.profiles;
    },

    async resolve(name) {
        const displayName = (name || '').trim();
        if (!displayName) throw new TypeError('Een speler moet een naam hebben.');
        const existing = this.profiles.find(profile =>
            profile.displayName.toLocaleLowerCase() === displayName.toLocaleLowerCase());
        if (existing) return existing;
        if (!this.store) return null;
        const profile = await this.store.createPlayer(displayName, {
            kind: this.isDefaultName(displayName) ? 'guest' : 'local'
        });
        this.profiles.push(profile);
        return profile;
    },

    async createProfile(displayName, avatar = null) {
        if (!this.store) throw new Error('Lokale profielen zijn nog niet beschikbaar.');
        const profile = await this.store.createPlayer(displayName, { avatar });
        this.profiles.push(profile);
        return profile;
    },

    async updateProfile(id, changes) {
        if (!this.store) throw new Error('Lokale profielen zijn nog niet beschikbaar.');
        const profile = await this.store.updatePlayer(id, changes);
        this.profiles = this.profiles.map(current => current.id === id ? profile : current);
        return profile;
    },

    async deleteProfile(id) {
        if (!this.store) throw new Error('Lokale profielen zijn nog niet beschikbaar.');
        const deleted = await this.store.deletePlayer(id);
        this.profiles = this.profiles.filter(profile => profile.id !== id);
        return deleted;
    },

    readInputModes() {
        const saved = localStorage.getItem(this.INPUT_MODES_KEY);
        if (!saved) return [];
        const data = JSON.parse(saved);
        if (!Array.isArray(data) || data.some(entry =>
            !entry || typeof entry.name !== 'string' || !entry.name.trim() || typeof entry.game !== 'string' ||
            !Object.prototype.hasOwnProperty.call(this.INPUT_MODES, entry.game) || !this.INPUT_MODES[entry.game].includes(entry.mode))) {
            throw new Error('Onbekend formaat van opgeslagen invoermethoden.');
        }
        return data;
    },

    getInputMode(name, game) {
        try {
            const key = name.trim().toLowerCase();
            const modes = this.store ? this.inputModes : this.readInputModes();
            const preference = modes.find(entry => entry.name === key && entry.game === game);
            return preference ? preference.mode : null;
        } catch (error) {
            console.error('Kon invoermethode niet lezen:', error);
            showToast('Opgeslagen invoermethode kon niet worden gelezen.', 'error');
            return null;
        }
    },

    saveInputMode(name, game, mode) {
        try {
            const key = name.trim().toLowerCase();
            if (!key || !Object.prototype.hasOwnProperty.call(this.INPUT_MODES, game) || !this.INPUT_MODES[game].includes(mode)) {
                throw new RangeError('Ongeldige invoermethode.');
            }
            const modes = this.store ? this.inputModes : this.readInputModes();
            const existing = modes.find(entry => entry.name === key && entry.game === game);
            if (existing) existing.mode = mode;
            else modes.push({ name: key, game, mode });
            if (this.store) {
                return this.store.put('settings', {
                    key: `input-mode:${encodeURIComponent(key)}:${game}`,
                    value: mode
                }).then(() => true).catch(error => {
                    console.error('Invoermethode kon niet naar de database worden opgeslagen:', error);
                    showToast('Invoermethode kon niet veilig worden opgeslagen.', 'error');
                    return false;
                });
            } else {
                localStorage.setItem(this.INPUT_MODES_KEY, JSON.stringify(modes));
            }
            return Promise.resolve(true);
        } catch (error) {
            console.error('Kon invoermethode niet opslaan:', error);
            showToast('Invoermethode kon niet worden opgeslagen.', 'error');
            return Promise.resolve(false);
        }
    },

    getAll() {
        if (this.store) return this.profiles.map(profile => profile.displayName);
        const saved = localStorage.getItem(this.STORAGE_KEY);
        if (!saved) return [];
        try {
            const parsed = JSON.parse(saved);
            return Array.isArray(parsed) ? parsed : [];
        } catch (error) {
            console.error('Kon opgeslagen spelersnamen niet lezen:', error);
            return [];
        }
    },

    save(name) {
        const trimmed = (name || '').trim();
        if (!trimmed) return Promise.resolve(null);
        if (this.isDefaultName(trimmed)) return this.store ? this.resolve(trimmed) : Promise.resolve(null);

        const names = this.getAll();
        const hasName = names.some(existing => existing.toLowerCase() === trimmed.toLowerCase());

        if (!this.store && !hasName) {
            names.push(trimmed);
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(names.slice(-this.MAX_NAMES)));
        }
        return this.resolve(trimmed);
    },

    saveAll(names) {
        return Promise.all(names.map(name => this.save(name)));
    },

    async reset() {
        localStorage.removeItem(this.STORAGE_KEY);
        if (this.store) {
            await Promise.all(this.profiles.map(profile => this.store.deletePlayer(profile.id)));
            this.profiles = [];
        }
    },

    isDefaultName(name) {
        return /^Speler \d+$/.test(name);
    },

    escapeHtml(value) {
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    },

    // Rendert een naamveld: dropdown met bekende namen (+ "nieuwe speler") of een tekstveld.
    renderField(container, prefix, index) {
        const names = this.getAll();
        const wrapper = document.createElement('div');
        wrapper.className = 'player-name-input';
        const fallback = `Speler ${index}`;

        if (names.length > 0) {
            const options = names.map(name => {
                const safe = this.escapeHtml(name);
                return `<option value="${safe}">${safe}</option>`;
            });
            wrapper.innerHTML = `
                <select id="${prefix}${index}Select" class="player-select">
                    <option value="">-- Kies speler --</option>
                    ${options.join('')}
                    <option value="${this.NEW_PLAYER_VALUE}">✚ Nieuwe speler...</option>
                </select>
                <input type="text" id="${prefix}${index}Name" class="player-name-custom" placeholder="Naam van nieuwe speler" maxlength="24" style="display: none;">
            `;
            const select = wrapper.querySelector('select');
            const input = wrapper.querySelector('input');
            select.addEventListener('change', () => {
                const isNew = select.value === this.NEW_PLAYER_VALUE;
                input.style.display = isNew ? 'block' : 'none';
                if (isNew) {
                    input.value = '';
                    input.focus();
                } else {
                    input.value = select.value;
                }
            });
        } else {
            wrapper.innerHTML = `<input type="text" id="${prefix}${index}Name" class="player-name-text" placeholder="${fallback}" value="${fallback}" maxlength="24">`;
        }

        container.appendChild(wrapper);
    },

    readField(prefix, index) {
        const select = document.getElementById(`${prefix}${index}Select`);
        const input = document.getElementById(`${prefix}${index}Name`);
        if (select && select.value !== '' && select.value !== this.NEW_PLAYER_VALUE) {
            return select.value;
        }
        return (input && input.value.trim()) || `Speler ${index}`;
    }
};

window.PlayerNames = PlayerNames;
