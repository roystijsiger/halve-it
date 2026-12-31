/* Typed domain event dispatch; durable deduplication is provided by the store. */

class DartLabEventBus {
    constructor(store = null) {
        this.store = store;
        this.listeners = new Map();
        this.dispatched = new Set();
    }

    subscribe(type, listener) {
        if (!DartLabDomain.EVENT_TYPES.includes(type)) throw new RangeError('Onbekend domeinevent.');
        if (typeof listener !== 'function') throw new TypeError('Een event listener moet een functie zijn.');
        const listeners = this.listeners.get(type) || new Set();
        listeners.add(listener);
        this.listeners.set(type, listeners);
        return () => listeners.delete(listener);
    }

    async publish(type, sessionId, payload, options = {}) {
        const event = DartLabDomain.createEvent(type, sessionId, payload, options);
        if (this.dispatched.has(event.eventId)) return false;
        if (this.store && !(await this.store.appendEvent(event))) return false;
        return this.dispatchPersisted(event);
    }

    async dispatchPersisted(event) {
        if (this.dispatched.has(event.eventId)) return false;
        this.dispatched.add(event.eventId);
        const listeners = Array.from(this.listeners.get(event.type) || []);
        for (const listener of listeners) await listener(event);
        return true;
    }
}

if (typeof window !== 'undefined') window.DartLabEventBus = DartLabEventBus;
if (typeof module !== 'undefined' && module.exports) module.exports = DartLabEventBus;
