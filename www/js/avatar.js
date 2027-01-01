(function (root) {
    'use strict';

    const catalog = root.DARTLAB_AVATAR_CATALOG;
    const labels = {
        skin: 'Huidskleur', hairStyle: 'Kapsel', hairColor: 'Haarkleur',
        eyeColor: 'Oogkleur', beardStyle: 'Baard', beardColor: 'Baardkleur',
        jersey: 'Shirt', trousers: 'Broek', shoes: 'Schoenen'
    };

    function key(slot, id) {
        return `${slot}:${id}`;
    }

    function find(slot, id) {
        const options = catalog.options[slot];
        return Array.isArray(options) ? options.find(option => option.id === id) : undefined;
    }

    function owned(state, slot, option) {
        return !option.price && !option.unlock ||
            Boolean(state.cosmetics && Array.isArray(state.cosmetics.owned) &&
                state.cosmetics.owned.includes(key(slot, option.id)));
    }

    function configuration(state) {
        const equipped = state.cosmetics && state.cosmetics.equipped || {};
        return Object.fromEntries(Object.keys(catalog.options).map(slot => {
            const option = find(slot, equipped[slot]);
            return [slot, option && owned(state, slot, option) ? option.id : catalog.defaults[slot]];
        }));
    }

    function changed(state) {
        return {
            ...state,
            revision: state.revision + 1,
            cosmetics: {
                owned: state.cosmetics && Array.isArray(state.cosmetics.owned) ? [...state.cosmetics.owned] : [],
                equipped: configuration(state)
            }
        };
    }

    function grantRewards(state, achievements) {
        const rewards = [];
        Object.entries(catalog.options).forEach(([slot, options]) => options.forEach(option => {
            const unlock = option.unlock;
            if (!unlock || owned(state, slot, option)) return;
            if (unlock.tier !== undefined && state.tier >= unlock.tier ||
                unlock.achievement && achievements.some(row =>
                    row.playerId === state.playerId &&
                    [unlock.achievement, unlock.legacyAchievement].includes(row.achievementId) && row.unlockedAt)) {
                rewards.push(key(slot, option.id));
            }
        }));
        if (!rewards.length) return null;
        const next = changed(state);
        next.cosmetics.owned.push(...rewards);
        return next;
    }

    function purchase(state, slot, id) {
        const option = find(slot, id);
        if (!option || !Number.isSafeInteger(option.price) || option.price <= 0 || option.unlock) {
            throw new Error('Dit item is niet te koop.');
        }
        if (owned(state, slot, option)) throw new Error('Je bezit dit item al.');
        if (state.prizeMoney < option.price) throw new Error('Je hebt onvoldoende prijzengeld.');
        const next = changed(state);
        next.prizeMoney -= option.price;
        next.cosmetics.owned.push(key(slot, id));
        return next;
    }

    function equip(state, slot, id) {
        const option = find(slot, id);
        if (!option || !owned(state, slot, option)) throw new Error('Dit item is niet beschikbaar.');
        const next = changed(state);
        next.cosmetics.equipped[slot] = id;
        return next;
    }

    function render(state, preview = null) {
        const config = configuration(state);
        if (preview) {
            if (!find(preview.slot, preview.id)) throw new Error('Dit voorbeeld bestaat niet.');
            config[preview.slot] = preview.id;
        }
        const container = document.createElement('div');
        container.className = 'dartlab-avatar';
        container.setAttribute('role', 'img');
        container.setAttribute('aria-label', preview ? 'Pasvoorbeeld van je avatar' : 'Jouw carrière-avatar');
        let errorShown = false;
        catalog.layers.forEach(layer => {
            if (layer.omitWhen && Object.entries(layer.omitWhen).every(([slot, id]) => config[slot] === id)) return;
            const image = document.createElement('img');
            image.onerror = () => {
                console.error('Avatarlaag kon niet worden geladen:', image.src);
                if (errorShown) return;
                errorShown = true;
                container.setAttribute('aria-label', 'Avatar niet volledig geladen');
                const message = document.createElement('span');
                message.className = 'avatar-load-error';
                message.textContent = 'Avatar niet volledig geladen.';
                container.appendChild(message);
            };
            image.src = 'assets/avatar/' + layer.path.replace(/\{(\w+)\}/g, (_, slot) => {
                const option = find(slot, config[slot]);
                return option.asset || option.id;
            });
            image.alt = '';
            image.draggable = false;
            container.appendChild(image);
        });
        return container;
    }

    const api = Object.freeze({ catalog, labels, key, owned, configuration, grantRewards, purchase, equip, render });
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    root.DartLabAvatar = api;
})(globalThis);
