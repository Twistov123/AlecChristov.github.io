/* Faint two-layer PCB artwork behind each project card, with an LED that lights on hover
   in the project's status colour. Colours match the wiring game: red top, blue bottom, green vias. */
(function () {
    'use strict';
    const CELL = 10, DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

    // Repeatable random numbers, so a card always gets the same board.
    function randomFrom(seed) {
        return () => {
            seed = seed + 0x6D2B79F5 | 0;
            let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
            t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
            return ((t ^ t >>> 14) >>> 0) / 4294967296;
        };
    }

    function artwork(card, seed, w, h) {
        const random = randomFrom(seed), whole = (a, b) => a + Math.floor(random() * (b - a + 1));
        const cols = Math.floor(w / CELL), rows = Math.floor(h / CELL), key = (x, y) => x + ',' + y;
        const used = [new Set(), new Set()], crossed = [new Set(), new Set()], blocked = new Set();

        // Keep clear of the coloured text, which needs the plain background to stay readable.
        const box = card.getBoundingClientRect();
        card.querySelectorAll('.project-subtitle, .project-status, .click-hint').forEach(item => {
            const range = document.createRange();
            range.selectNodeContents(item);
            for (const r of [...range.getClientRects(), ...(item.matches('.project-status') ? [item.getBoundingClientRect()] : [])]) {
                for (let x = Math.floor((r.left - box.left - 7) / CELL); x <= Math.ceil((r.right - box.left + 7) / CELL); x++)
                    for (let y = Math.floor((r.top - box.top - 7) / CELL); y <= Math.ceil((r.bottom - box.top + 7) / CELL); y++) blocked.add(key(x, y));
            }
        });
        for (let y = 0; y <= rows; y++) for (let x = cols - 2; x <= cols + 1; x++) blocked.add(key(x, y)); // the LED's own trace

        const inside = ([x, y]) => x >= 0 && y >= 0 && x <= cols && y <= rows && !blocked.has(key(x, y));
        const square = ([x0, y0], [x1, y1]) => key(Math.min(x0, x1), Math.min(y0, y1)) + ((x1 - x0) === (y1 - y0) ? 'f' : 'r');
        const flip = s => s.slice(0, -1) + (s.endsWith('f') ? 'r' : 'f');
        const slanted = (a, b) => a[0] !== b[0] && a[1] !== b[1];

        const copper = ['', ''];
        let vias = '', from = null;
        for (let tries = Math.round(w * h / 420); tries > 0; tries--) {
            const layer = from ? 1 - from.layer : whole(0, 1), base = whole(0, 7), side = random() < 0.5 ? 1 : 7;
            const path = [from ? from.at : [whole(0, cols), whole(0, rows)]], corners = [path[0]];
            for (let leg = 0, legs = whole(2, 4); leg < legs; leg++) {
                const [dx, dy] = DIRS[(base + (leg % 2 ? side : 0)) % 8];
                for (let n = whole(3, 9); n > 0; n--) { const [x, y] = path[path.length - 1]; path.push([x + dx, y + dy]); }
                corners.push(path[path.length - 1]);
            }
            const [ox, oy] = DIRS[(base + 2) % 8], shift = ox && oy ? [ox, 0] : [ox, oy];
            const linked = !!from;
            from = null;
            for (let copy = 0, copies = linked ? 1 : whole(1, 4); copy < copies; copy++) {
                const move = ([x, y]) => [x + shift[0] * copy, y + shift[1] * copy], line = path.map(move);
                const ends = [line[0], line[line.length - 1]];
                const clear = line.every((p, i) => inside(p) && (linked && !i || !used[layer].has(key(...p))) &&
                    !(i && slanted(line[i - 1], p) && crossed[layer].has(flip(square(line[i - 1], p))))) &&
                    ends.every((p, i) => linked && !i || !used[1 - layer].has(key(...p)));
                if (!clear) break;
                line.forEach((p, i) => { used[layer].add(key(...p)); if (i && slanted(line[i - 1], p)) crossed[layer].add(square(line[i - 1], p)); });
                copper[layer] += 'M' + corners.map(c => move(c).map(n => n * CELL).join(' ')).join('L');
                ends.forEach((p, i) => {
                    used[1 - layer].add(key(...p));
                    if (!(linked && !i)) vias += `<circle cx="${p[0] * CELL}" cy="${p[1] * CELL}" r="3.2"/>`;
                });
                if (random() < 0.5) from = { at: ends[1], layer };
            }
        }
        const x = w - 12;
        return `<g class="card-copper"><path class="card-bottom" d="${copper[1]}"/><path class="card-top" d="${copper[0]}M${x} 14V${h - 24}L${x - 8} ${h - 16}V${h}"/><g class="card-vias">${vias}</g></g>`;
    }

    document.querySelectorAll('.project-card').forEach((card, i) => {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('class', 'card-pcb');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('focusable', 'false');
        // Colours are fixed here and hovering only fades the light in, because Safari draws
        // blurred SVG shapes and shadows wrongly when their colour changes on hover.
        const led = document.createElement('span');
        led.className = 'card-led';
        const colour = getComputedStyle(card.querySelector('.project-status')).color;
        led.style.borderColor = colour;
        const light = document.createElement('i');
        light.style.background = `radial-gradient(circle, ${colour} 0 6px, ${colour.replace('rgb(', 'rgba(').replace(')', ', 0.55)')} 6.5px, ${colour.replace('rgb(', 'rgba(').replace(')', ', 0)')} 18px)`;
        led.append(light);
        card.prepend(svg, led);
        let size = '';
        new ResizeObserver(() => {
            const w = card.clientWidth, h = card.clientHeight;
            if (size === w + 'x' + h) return;
            size = w + 'x' + h;
            svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
            svg.innerHTML = artwork(card, 101 + i * 37, w, h);
        }).observe(card);
    });
})();
