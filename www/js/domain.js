/* Shared, serializable DartLab domain contracts. */

/**
 * @typedef {'xp.awarded'|'player.leveled_up'|'achievement.unlocked'|'mission.completed'|
 * 'personal_record.improved'|'streak.milestone'|'unlockable.unlocked'} ProgressionEventType
 *
 * @typedef {Object} XpAwardedPayload
 * @property {string} playerId
 * @property {string} sourceEventId
 * @property {number} amount
 * @property {string} source
 * @property {string} reasonId
 *
 * @typedef {Object} AchievementUnlockedPayload
 * @property {string} playerId
 * @property {string} sourceEventId
 * @property {string} achievementId
 * @property {string} name
 * @property {number} xpReward
 *
 * @typedef {Object} MissionCompletedPayload
 * @property {string} playerId
 * @property {string} sourceEventId
 * @property {string} missionId
 * @property {string} templateId
 * @property {string} name
 * @property {number} xpReward
 */

const DartLabDomain = (() => {
    const GAME_MODES = Object.freeze(['x01', 'half-it', 'pro-practice', 'checkout-trainer', 'survival', 'boss-battle', 'tower-climb', 'combo-rush', 'sniper', 'capture-board', 'treasure-hunt', 'time-attack']);
    const SESSION_STATUSES = Object.freeze(['active', 'completed', 'abandoned', 'legacy']);
    const EVENT_TYPES = Object.freeze([
        'game.started',
        'visit.completed',
        'visit.corrected',
        'dart.thrown',
        'dart.corrected',
        'leg.completed',
        'set.completed',
        'game.completed',
        'game.abandoned',
        'training.completed',
        'xp.awarded',
        'player.leveled_up',
        'achievement.unlocked',
        'mission.completed',
        'personal_record.improved',
        'streak.milestone',
        'unlockable.unlocked'
    ]);

    function newId() {
        const cryptoApi = globalThis.crypto;
        if (cryptoApi && typeof cryptoApi.randomUUID === 'function') return cryptoApi.randomUUID();
        if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
            const bytes = cryptoApi.getRandomValues(new Uint8Array(16));
            bytes[6] = (bytes[6] & 0x0f) | 0x40;
            bytes[8] = (bytes[8] & 0x3f) | 0x80;
            const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
            return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
        }
        throw new Error('Een cryptografische UUID-generator is vereist voor lokale DartLab-gegevens.');
    }

    function now() {
        return new Date().toISOString();
    }

    function clone(value) {
        return typeof structuredClone === 'function'
            ? structuredClone(value)
            : JSON.parse(JSON.stringify(value));
    }

    /**
     * @typedef {Object} Player
     * @property {string} id
     * @property {string} displayName
     * @property {string|null} avatar
     * @property {'local'|'guest'|'ai'} kind
     * @property {string} createdAt
     * @property {string} updatedAt
     */

    /**
     * @typedef {Object} GameSession
     * @property {string} id
     * @property {'x01'|'half-it'|'pro-practice'|'checkout-trainer'} gameMode
     * @property {'active'|'completed'|'abandoned'|'legacy'} status
     * @property {string} startedAt
     * @property {string} updatedAt
     * @property {string|null} completedAt
     * @property {Object} metadata
     */

    /**
     * @typedef {Object} GameParticipant
     * @property {string} id
     * @property {string} sessionId
     * @property {string|null} playerId
     * @property {'human'|'guest'|'ai'} role
     * @property {number} order
     * @property {Object} metadata
     */

    /**
     * @typedef {Object} GameResult
     * @property {string} id
     * @property {string} sessionId
     * @property {string|null} playerId
     * @property {number|null} rank
     * @property {number|null} score
     * @property {boolean|null} won
     * @property {Object} data
     */

    /**
     * @typedef {Object} DartThrow
     * @property {string} id
     * @property {string} sessionId
     * @property {string} visitId
     * @property {string|null} playerId
     * @property {number} position
     * @property {string|null} label
     * @property {number|null} number
     * @property {number|null} multiplier
     * @property {number|null} points
     * @property {'recorded'|'derived'} source
     */

    /**
     * @typedef {Object} Visit
     * @property {string} id
     * @property {string} sessionId
     * @property {string|null} playerId
     * @property {'recorded'|'derived'|'unknown'} scoreSource
     * @property {number|null} score
     * @property {number|null} dartsThrown
     * @property {'darts'|'visit'|'partial'} detail
     * @property {string} recordedAt
     */

    /**
     * @typedef {Object} Highscore
     * @property {string} id
     * @property {string|null} playerId
     * @property {string} gameMode
     * @property {number} score
     * @property {string} recordedAt
     */

    /**
     * @typedef {Object} DomainEvent
     * @property {string} eventId
     * @property {string} type
     * @property {string} sessionId
     * @property {string} occurredAt
     * @property {Object} payload
     */

    function createPlayer(displayName, options = {}) {
        const name = typeof displayName === 'string' ? displayName.trim() : '';
        if (!name) throw new TypeError('Een spelersprofiel heeft een weergavenaam nodig.');
        const timestamp = options.createdAt || now();
        const kind = options.kind || 'local';
        if (!['local', 'guest', 'ai'].includes(kind)) throw new RangeError('Onbekend spelertype.');
        return {
            id: options.id || newId(),
            displayName: name,
            avatar: options.avatar || null,
            kind,
            createdAt: timestamp,
            updatedAt: options.updatedAt || timestamp
        };
    }

    function createGameSession(gameMode, metadata = {}, options = {}) {
        if (!GAME_MODES.includes(gameMode)) throw new RangeError('Onbekende spelmodus.');
        const status = options.status || 'active';
        if (!SESSION_STATUSES.includes(status)) throw new RangeError('Onbekende sessiestatus.');
        const timestamp = options.startedAt || now();
        return {
            id: options.id || newId(),
            gameMode,
            status,
            startedAt: timestamp,
            updatedAt: options.updatedAt || timestamp,
            completedAt: options.completedAt || null,
            metadata: { ...metadata }
        };
    }

    function createEvent(type, sessionId, payload, options = {}) {
        if (!EVENT_TYPES.includes(type)) throw new RangeError('Onbekend domeinevent.');
        if (typeof sessionId !== 'string' || !sessionId) throw new TypeError('Een domeinevent moet bij een sessie horen.');
        if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
            throw new TypeError('De eventpayload moet een object zijn.');
        }
        return {
            eventId: options.eventId || newId(),
            type,
            sessionId,
            occurredAt: options.occurredAt || now(),
            payload: clone(payload)
        };
    }

    function validateVisit(visit) {
        if (!visit || typeof visit !== 'object' || Array.isArray(visit)) throw new TypeError('Ongeldige beurt.');
        if (!['darts', 'visit', 'partial'].includes(visit.detail)) throw new RangeError('Onbekende detailgraad van de beurt.');
        if (visit.visitPoints !== null &&
            (!Number.isInteger(visit.visitPoints) || visit.visitPoints < 0 || visit.visitPoints > 180)) {
            throw new RangeError('Beurttotaal moet tussen 0 en 180 liggen.');
        }
        if (!Array.isArray(visit.darts)) throw new TypeError('Pijldetails moeten als lijst worden aangeleverd.');
        if (visit.detail === 'visit' && visit.darts.some(Boolean)) {
            throw new TypeError('Totaalinvoer mag geen individuele pijlen bevatten.');
        }
        if (visit.detail === 'darts' && visit.darts.some(dart => dart === null || dart === undefined)) {
            throw new TypeError('Een volledig geregistreerde beurt mag geen onbekende pijl bevatten.');
        }
        if (visit.checkoutOpportunity !== undefined && typeof visit.checkoutOpportunity !== 'boolean') {
            throw new TypeError('De checkoutmogelijkheid moet bekend of onbekend zijn.');
        }
        if (visit.checkoutAttempts != null &&
            (!Number.isInteger(visit.checkoutAttempts) || visit.checkoutAttempts < 0 ||
                visit.checkoutAttempts > 3 || visit.checkoutOpportunity !== true ||
                (visit.outcome === 'checkout' && visit.checkoutAttempts === 0) ||
                (Number.isInteger(visit.dartsThrown) && visit.checkoutAttempts > visit.dartsThrown))) {
            throw new RangeError('Ongeldig aantal finishdubbelpogingen.');
        }
        return true;
    }

    return {
        GAME_MODES,
        SESSION_STATUSES,
        EVENT_TYPES,
        newId,
        createPlayer,
        createGameSession,
        createEvent,
        validateVisit
    };
})();

if (typeof window !== 'undefined') window.DartLabDomain = DartLabDomain;
if (typeof module !== 'undefined' && module.exports) module.exports = DartLabDomain;
