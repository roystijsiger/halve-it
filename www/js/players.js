// Gedeelde spelersnamen voor alle speltypes, opgeslagen in localStorage.
const PlayerNames = {
    STORAGE_KEY: 'halfItPlayerNames',
    INPUT_MODES_KEY: 'halfItPlayerInputModes',
    INPUT_MODES: { x01: ['manual', 'keyboard', 'dartboard'], 'half-it': ['buttons', 'dartboard'] },
    NEW_PLAYER_VALUE: '__new__',
    MAX_NAMES: 20,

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
            const preference = this.readInputModes().find(entry => entry.name === key && entry.game === game);
            return preference ? preference.mode : null;
        } catch (error) {
            console.error('Kon invoermethode niet lezen:', error);
            showToast('Opgeslagen invoermethode kon niet worden gelezen.', 'error');
            return null;
        }
    },

    saveInputMode(name, game, mode) {
        try {
            const modes = this.readInputModes();
            const key = name.trim().toLowerCase();
            if (!key || !Object.prototype.hasOwnProperty.call(this.INPUT_MODES, game) || !this.INPUT_MODES[game].includes(mode)) {
                throw new RangeError('Ongeldige invoermethode.');
            }
            const existing = modes.find(entry => entry.name === key && entry.game === game);
            if (existing) existing.mode = mode;
            else modes.push({ name: key, game, mode });
            localStorage.setItem(this.INPUT_MODES_KEY, JSON.stringify(modes));
        } catch (error) {
            console.error('Kon invoermethode niet opslaan:', error);
            showToast('Invoermethode kon niet worden opgeslagen.', 'error');
        }
    },

    getAll() {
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
        if (!trimmed || this.isDefaultName(trimmed)) return;

        const names = this.getAll();
        if (names.some(existing => existing.toLowerCase() === trimmed.toLowerCase())) return;

        names.push(trimmed);
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(names.slice(-this.MAX_NAMES)));
    },

    saveAll(names) {
        names.forEach(name => this.save(name));
    },

    reset() {
        localStorage.removeItem(this.STORAGE_KEY);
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
