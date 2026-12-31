class Dartboard {
    static get NUMBERS() {
        return [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
    }

    static hit(x, y) {
        const dx = x - 200;
        const dy = y - 200;
        const radius = Math.hypot(dx, dy);
        if (radius > 170) return { label: 'Miss', points: 0, isDouble: false };
        if (radius <= 6.35) return { label: 'DBull', points: 50, isDouble: true };
        if (radius <= 15.9) return { label: 'Bull', points: 25, isDouble: false };

        const angle = (Math.atan2(dx, -dy) * 180 / Math.PI + 360 + 9) % 360;
        const number = Dartboard.NUMBERS[Math.floor(angle / 18)];
        const multiplier = radius >= 162 ? 2 : radius >= 99 && radius <= 107 ? 3 : 1;
        const prefix = multiplier === 2 ? 'D' : multiplier === 3 ? 'T' : 'S';
        return { label: `${prefix}${number}`, points: number * multiplier, isDouble: multiplier === 2 };
    }

    constructor(wrap, onSelect) {
        this.wrap = wrap;
        this.board = wrap.querySelector('.dartboard-surface');
        this.zoom = wrap.querySelector('.dartboard-zoom');
        this.loupe = wrap.querySelector('.x01-dartboard-loupe');
        this.preview = wrap.parentElement.querySelector('.dartboard-preview');
        this.onSelect = onSelect;
        this.enabled = false;
        this.pointer = null;
        Dartboard.draw(this.board);
        Array.from(this.board.children).forEach(element => this.zoom.appendChild(element.cloneNode(true)));

        this.board.addEventListener('pointerdown', event => this.start(event));
        this.board.addEventListener('pointermove', event => this.move(event));
        this.board.addEventListener('pointerup', event => this.finish(event));
        this.board.addEventListener('pointercancel', event => {
            if (this.pointer && event.pointerId === this.pointer.id) this.cancel();
        });
        this.board.addEventListener('lostpointercapture', event => {
            if (this.pointer && event.pointerId === this.pointer.id) this.cancel();
        });
    }

    static draw(board) {
        const svgNS = 'http://www.w3.org/2000/svg';
        const add = (name, attributes, text) => {
            const element = document.createElementNS(svgNS, name);
            Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
            if (text) element.textContent = text;
            board.appendChild(element);
        };
        const point = (radius, angle) => {
            const radians = angle * Math.PI / 180;
            return [200 + radius * Math.sin(radians), 200 - radius * Math.cos(radians)];
        };
        const sector = (inner, outer, start, end) => {
            const [x1, y1] = point(outer, start);
            const [x2, y2] = point(outer, end);
            const [x3, y3] = point(inner, end);
            const [x4, y4] = point(inner, start);
            return `M ${x1} ${y1} A ${outer} ${outer} 0 0 1 ${x2} ${y2} L ${x3} ${y3} A ${inner} ${inner} 0 0 0 ${x4} ${y4} Z`;
        };

        add('circle', { cx: 200, cy: 200, r: 195, fill: '#171c19' });
        Dartboard.NUMBERS.forEach((number, index) => {
            const start = index * 18 - 9;
            const end = start + 18;
            const single = index % 2 === 0 ? '#252925' : '#e5d8b8';
            const ring = index % 2 === 0 ? '#c83e3d' : '#31875a';
            [[15.9, 99, single, 'S'], [99, 107, ring, 'T'], [107, 162, single, 'S'], [162, 170, ring, 'D']]
                .forEach(([inner, outer, color, prefix]) => add('path', {
                    d: sector(inner, outer, start, end),
                    fill: color,
                    stroke: '#9a9d8e',
                    'stroke-width': 0.6,
                    'data-dart': `${prefix}${number}`
                }));
            const [x, y] = point(183, index * 18);
            add('text', {
                x, y, fill: '#f5f4e9', 'font-size': 14, 'font-weight': 700,
                'text-anchor': 'middle', 'dominant-baseline': 'central'
            }, String(number));
        });
        add('circle', { cx: 200, cy: 200, r: 15.9, fill: '#31875a', stroke: '#9a9d8e', 'stroke-width': 0.6, 'data-dart': 'Bull' });
        add('circle', { cx: 200, cy: 200, r: 6.35, fill: '#c83e3d', stroke: '#9a9d8e', 'stroke-width': 0.6, 'data-dart': 'DBull' });
    }

    setTargetFilter(isAllowed) {
        [this.board, this.zoom].forEach(board => {
            board.querySelectorAll('[data-dart]').forEach(segment => {
                segment.classList.toggle('dartboard-off-target', Boolean(isAllowed && !isAllowed(segment.getAttribute('data-dart'))));
            });
        });
    }

    setEnabled(enabled) {
        this.enabled = enabled;
        this.board.classList.toggle('disabled', !enabled);
        if (!enabled) this.cancel();
    }

    start(event) {
        if (!this.enabled || this.pointer || !event.isPrimary || event.button !== 0) return;
        const rect = this.board.getBoundingClientRect();
        const x = (event.clientX - rect.left) * 400 / rect.width;
        const y = (event.clientY - rect.top) * 400 / rect.height;
        this.pointer = { id: event.pointerId, startX: event.clientX, startY: event.clientY, x, y, rect };
        this.board.setPointerCapture(event.pointerId);
        this.move(event);
    }

    move(event) {
        if (!this.pointer || event.pointerId !== this.pointer.id) return;
        const pointer = this.pointer;
        const x = pointer.x + (event.clientX - pointer.startX) * 400 / pointer.rect.width;
        const y = pointer.y + (event.clientY - pointer.startY) * 400 / pointer.rect.height;
        pointer.dart = {
            ...Dartboard.hit(x, y),
            coordinates: { x, y }
        };
        this.zoom.setAttribute('viewBox', `${x - 48} ${y - 48} 96 96`);
        this.preview.textContent = `${pointer.dart.label} · ${pointer.dart.points} punten`;
        this.loupe.hidden = false;

        const wrapRect = this.wrap.getBoundingClientRect();
        const size = this.loupe.offsetWidth;
        const left = Math.max(0, Math.min(wrapRect.width - size, event.clientX - wrapRect.left - size / 2));
        const above = event.clientY - wrapRect.top - size - 18;
        const top = above >= 0 ? above : Math.min(wrapRect.height - size, event.clientY - wrapRect.top + 24);
        this.loupe.style.left = `${left}px`;
        this.loupe.style.top = `${Math.max(0, top)}px`;
    }

    finish(event) {
        if (!this.pointer || event.pointerId !== this.pointer.id) return;
        this.move(event);
        const dart = this.pointer.dart;
        this.cancel();
        this.onSelect(dart);
    }

    cancel() {
        const pointer = this.pointer;
        this.pointer = null;
        if (pointer && this.board.hasPointerCapture(pointer.id)) this.board.releasePointerCapture(pointer.id);
        this.loupe.hidden = true;
        this.preview.textContent = 'Kies een plek op het bord';
    }
}

if (typeof module !== 'undefined') module.exports = Dartboard;
