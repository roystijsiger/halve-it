const DartKeyboard = {
    build(grids, dataAttribute) {
        const segments = [
            { grid: grids.singles, prefix: 'S', multiplier: 1, className: 'single' },
            { grid: grids.doubles, prefix: 'D', multiplier: 2, className: 'double' },
            { grid: grids.triples, prefix: 'T', multiplier: 3, className: 'triple' }
        ];
        segments.forEach(segment => {
            const grid = document.getElementById(segment.grid);
            for (let number = 1; number <= 20; number++) {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = `x01-key ${segment.className}`;
                button.setAttribute(dataAttribute, '');
                button.dataset.label = `${segment.prefix}${number}`;
                button.dataset.points = String(number * segment.multiplier);
                button.dataset.double = String(segment.prefix === 'D');
                button.textContent = segment.prefix === 'S' ? String(number) : `${segment.prefix}${number}`;
                button.setAttribute('aria-label', `${segment.className} ${number}`);
                grid.appendChild(button);
            }
        });
    }
};
