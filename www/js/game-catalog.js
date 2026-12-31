const DARTLAB_GAME_CATALOG = Object.freeze([
    {
        id: 'career',
        name: 'Career Mode',
        description: 'Speel een offline carrière met competities en toernooien.',
        category: 'play',
        icon: '🏆',
        playerCounts: [1],
        configurations: ['season-length', 'career'],
        estimatedMinutes: [10, 30],
        launchButtonId: 'careerBtn'
    },
    {
        id: 'x01',
        name: 'X01',
        description: 'Speel 301 of 501 en finish op een dubbel.',
        category: 'play',
        icon: '🎯',
        playerCounts: [1, 2],
        configurations: ['301', '501', 'legs', 'sets'],
        estimatedMinutes: [15, 45],
        launchButtonId: 'x01Btn'
    },
    {
        id: 'pro-practice',
        name: 'Practice Like a Pro',
        description: 'Train met oefeningen van professionele darters.',
        category: 'training',
        icon: '🏋️',
        playerCounts: [1, 2, 3],
        configurations: ['darter', 'difficulty', 'duration', 'players'],
        estimatedMinutes: [5, 30],
        launchButtonId: 'proPracticeBtn'
    },
    {
        id: 'bob-27',
        name: "Bob's 27",
        description: 'Train D1 tot en met D20 en bullseye met 27 startpunten.',
        category: 'training',
        icon: '🎯',
        playerCounts: [1],
        configurations: ['player', 'starting-score', 'practice-variant'],
        estimatedMinutes: [5, 20],
        launchButtonId: 'bob27Btn'
    },
    {
        id: 'around-clock',
        name: 'Around the Clock',
        description: 'Raak de nummers 1 tot en met 20 in volgorde.',
        category: 'training',
        icon: '🕒',
        playerCounts: [1],
        configurations: ['player', 'target-type', 'required-hits', 'dart-limit', 'time-limit', 'bull-finish'],
        estimatedMinutes: [5, 30],
        launchButtonId: 'aroundClockBtn'
    },
    {
        id: 'catch-40',
        name: 'Catch 40',
        description: 'Probeer de checkouts van 61 tot en met 100 in zes pijlen.',
        category: 'training',
        icon: '🎯',
        playerCounts: [1],
        configurations: ['player', 'standard-rules'],
        estimatedMinutes: [20, 40],
        launchButtonId: 'catch40Btn'
    },
    {
        id: 'challenge-121',
        name: '121 Challenge',
        description: 'Verhoog je checkoutdoel en bescherm je ondergrens.',
        category: 'training',
        icon: '🎯',
        playerCounts: [1],
        configurations: ['player', 'initial-checkout', 'maximum-checkout', 'dart-limit', 'attempt-limit'],
        estimatedMinutes: [10, 30],
        launchButtonId: 'challenge121Btn'
    },
    {
        id: 'jdc-challenge',
        name: 'JDC Challenge',
        description: 'Combineer Shanghai en dubbels in drie onderdelen.',
        category: 'training',
        icon: '🎯',
        playerCounts: [1],
        configurations: ['player', 'standard-rules'],
        estimatedMinutes: [10, 20],
        launchButtonId: 'jdcChallengeBtn'
    },
    {
        id: 'scoring-challenge',
        name: 'Scoring Challenge',
        description: 'Scoor maximaal in 30, 60 of 100 pijlen.',
        category: 'training',
        icon: '🎯',
        playerCounts: [1],
        configurations: ['player', 'dart-limit', 'scoring-target'],
        estimatedMinutes: [5, 25],
        launchButtonId: 'scoringChallengeBtn'
    },
    {
        id: 'checkout-trainer',
        name: 'Checkout Trainer',
        description: 'Oefen checkoutroutes en herstel na een misser.',
        category: 'training',
        icon: '🧠',
        playerCounts: [1],
        configurations: ['player', 'darts-per-checkout'],
        estimatedMinutes: [5, 15],
        launchButtonId: 'checkoutTrainerBtn'
    },
    {
        id: 'half-it',
        name: 'Half-It',
        description: 'Verzamel punten in 15 rondes met speciale opdrachten.',
        category: 'arcade',
        icon: '🎯',
        playerCounts: [1, 2, 3, 4, 5, 6, 7, 8],
        configurations: ['players', 'difficulty'],
        estimatedMinutes: [20, 40],
        launchButtonId: 'selectHalfItBtn'
    },
    {
        id: 'survival',
        name: 'Survival',
        description: 'Overleef steeds moeilijkere dartopdrachten.',
        category: 'arcade',
        icon: '❤️',
        playerCounts: [1],
        configurations: ['player', 'difficulty', 'starting-lives'],
        estimatedMinutes: [5, 20],
        launchButtonId: 'survivalBtn'
    },
    {
        id: 'boss-battle',
        name: 'Boss Battle',
        description: 'Versla een baas met gerichte worpen of checkouts.',
        category: 'arcade',
        icon: '⚔️',
        playerCounts: [1],
        configurations: ['player', 'boss', 'difficulty'],
        estimatedMinutes: [5, 15],
        launchButtonId: 'bossBattleBtn'
    },
    {
        id: 'tower-climb',
        name: 'Tower Climb',
        description: 'Beklim een toren met afwisselende dartopdrachten.',
        category: 'arcade',
        icon: '🏰',
        playerCounts: [1],
        configurations: ['player', 'difficulty', 'floor-limit'],
        estimatedMinutes: [5, 30],
        launchButtonId: 'towerClimbBtn'
    },
    {
        id: 'combo-rush',
        name: 'Combo Rush',
        description: 'Bouw een combo met opeenvolgende dartopdrachten.',
        category: 'arcade',
        icon: '🔥',
        playerCounts: [1],
        configurations: ['player', 'difficulty', 'round-limit'],
        estimatedMinutes: [5, 20],
        launchButtonId: 'comboRushBtn'
    },
    {
        id: 'sniper',
        name: 'Sniper',
        description: 'Raak nauwkeurige doelen met individueel ingevoerde pijlen.',
        category: 'arcade',
        icon: '🎯',
        playerCounts: [1],
        configurations: ['player', 'difficulty', 'target-limit'],
        estimatedMinutes: [5, 20],
        launchButtonId: 'sniperBtn'
    },
    {
        id: 'capture-board',
        name: 'Capture the Board',
        description: 'Verover en verdedig nummers in een duel.',
        category: 'arcade',
        icon: '🏴',
        playerCounts: [2],
        configurations: ['players', 'capture-threshold', 'end-condition'],
        estimatedMinutes: [10, 30],
        launchButtonId: 'captureBoardBtn'
    },
    {
        id: 'treasure-hunt',
        name: 'Treasure Hunt',
        description: 'Zoek verborgen schatten met aanwijzingen en beperkte pijlen.',
        category: 'arcade',
        icon: '💎',
        playerCounts: [1],
        configurations: ['player', 'difficulty'],
        estimatedMinutes: [5, 15],
        launchButtonId: 'treasureHuntBtn'
    },
    {
        id: 'time-attack',
        name: 'Time Attack',
        description: 'Raak doelen binnen de gekozen tijd, met pauze voor invoer.',
        category: 'arcade',
        icon: '⏱️',
        playerCounts: [1],
        configurations: ['player', 'difficulty', 'duration'],
        estimatedMinutes: [2, 10],
        launchButtonId: 'timeAttackBtn'
    }
]);

class DartLabGameCatalog {
    constructor(store) {
        this.store = store;
        this.recentIds = [];
        this.favoriteIds = [];
    }

    async init() {
        const [recent, favorites] = await Promise.all([
            this.store.get('settings', 'recentlyPlayedGames'),
            this.store.get('settings', 'favoriteGameIds')
        ]);
        this.recentIds = this.validIds(recent && recent.value);
        this.favoriteIds = this.validIds(favorites && favorites.value);
        this.render();
    }

    validIds(value) {
        return Array.isArray(value)
            ? [...new Set(value.filter(id => DARTLAB_GAME_CATALOG.some(game => game.id === id)))]
            : [];
    }

    render() {
        const targets = {
            play: document.getElementById('playGameCatalog'),
            training: document.getElementById('trainingGameCatalog'),
            arcade: document.getElementById('arcadeGameCatalog')
        };
        Object.values(targets).forEach(target => target.replaceChildren());
        DARTLAB_GAME_CATALOG.forEach(definition => {
            const tile = document.createElement('article');
            tile.className = 'game-tile';
            tile.dataset.gameId = definition.id;
            const launch = document.createElement('button');
            launch.type = 'button';
            launch.id = definition.launchButtonId;
            launch.className = 'game-card';
            launch.dataset.gameId = definition.id;
            launch.setAttribute('aria-label', `${definition.name}: ${definition.description}`);
            launch.append(
                makeCatalogElement('span', 'game-icon', definition.icon),
                makeCatalogElement('span', 'game-card-title', definition.name),
                makeCatalogElement('span', 'game-card-description', definition.description),
                makeCatalogElement('span', 'game-card-meta',
                    `${definition.playerCounts.length === 1
                        ? `${definition.playerCounts[0]} speler`
                        : `${Math.min(...definition.playerCounts)}–${Math.max(...definition.playerCounts)} spelers`
                    } · ${definition.estimatedMinutes[0]}–${definition.estimatedMinutes[1]} min`)
            );
            launch.addEventListener('click', () => this.recordRecent(definition.id));
            const favorite = document.createElement('button');
            favorite.type = 'button';
            favorite.className = 'game-favorite';
            favorite.dataset.favoriteGame = definition.id;
            favorite.addEventListener('click', () => this.toggleFavorite(definition.id)
                .catch(error => this.showError('Favoriet kon niet worden opgeslagen.', error)));
            tile.append(launch, favorite);
            targets[definition.category].appendChild(tile);
            this.updateFavoriteButton(favorite, definition.id);
        });
        this.renderQuickLinks();
    }

    async recordRecent(id) {
        this.recentIds = [id, ...this.recentIds.filter(item => item !== id)].slice(0, DARTLAB_GAME_CATALOG.length);
        try {
            await this.store.put('settings', { key: 'recentlyPlayedGames', value: this.recentIds });
            this.renderQuickLinks();
        } catch (error) {
            this.showError('Recent gespeeld spel kon niet worden opgeslagen.', error);
        }
    }

    async toggleFavorite(id) {
        this.favoriteIds = this.favoriteIds.includes(id)
            ? this.favoriteIds.filter(item => item !== id)
            : [...this.favoriteIds, id];
        await this.store.put('settings', { key: 'favoriteGameIds', value: this.favoriteIds });
        document.querySelectorAll(`[data-favorite-game="${id}"]`)
            .forEach(button => this.updateFavoriteButton(button, id));
        this.renderQuickLinks();
    }

    updateFavoriteButton(button, id) {
        const isFavorite = this.favoriteIds.includes(id);
        button.textContent = isFavorite ? '★' : '☆';
        button.setAttribute('aria-label', isFavorite
            ? `${this.nameFor(id)} uit favorieten verwijderen`
            : `${this.nameFor(id)} aan favorieten toevoegen`);
        button.setAttribute('aria-pressed', String(isFavorite));
    }

    renderQuickLinks() {
        const host = document.getElementById('homeQuickGames');
        if (!host) return;
        host.replaceChildren();
        const ids = [...new Set([
            ...this.favoriteIds,
            ...this.recentIds,
            'x01',
            'half-it',
            'pro-practice'
        ])].slice(0, 3);
        ids.forEach(id => {
            const definition = DARTLAB_GAME_CATALOG.find(item => item.id === id);
            if (!definition) return;
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'home-quick-game';
            button.textContent = `${definition.icon} ${definition.name}`;
            button.addEventListener('click', () => {
                document.getElementById(definition.launchButtonId).click();
            });
            host.appendChild(button);
        });
    }

    nameFor(id) {
        const definition = DARTLAB_GAME_CATALOG.find(item => item.id === id);
        return definition ? definition.name : 'spel';
    }

    showError(message, error) {
        console.error(message, error);
        showToast(message, 'error');
    }
}

function makeCatalogElement(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = text;
    return element;
}

if (typeof window !== 'undefined') {
    window.DartLabGameCatalog = DARTLAB_GAME_CATALOG;
    window.DartLabGameCatalogController = DartLabGameCatalog;
}
if (typeof module !== 'undefined' && module.exports) module.exports = DARTLAB_GAME_CATALOG;
