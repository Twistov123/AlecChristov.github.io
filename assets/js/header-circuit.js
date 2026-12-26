/* Moving circuit behind the heading of the coursework and project pages, in the style of the home page.
   The header's data-circuit lists the parts to draw, in the order the current meets them.
   Traces keep clear of the text. When there is no room beside it, the parts go in a strip underneath. */
(function () {
    'use strict';
    const header = document.querySelector('[data-circuit]');
    if (!header) return;

    const NAV = 54, PERIOD = 420, SPEED = 170, BEAT = PERIOD / SPEED; // one pulse every 420 px, at 170 px a second
    const PULSE = [['tail', 70], ['body', 35], ['spark', 14]];
    const spokes = (n, a, b) => Array.from({ length: n }, (_, i) => {
        const t = i / n * 2 * Math.PI, p = r => `${(r * Math.sin(t)).toFixed(1)} ${(-r * Math.cos(t)).toFixed(1)}`;
        return `M${p(a)}L${p(b)}`;
    }).join('');

    // Each symbol fits about 64 x 52 around 0,0. class "gap" hides the trace where the part breaks it.
    const ART = {
        solar: '<rect x="-30" y="-21" width="60" height="42" rx="2"/><path d="M-15 -21V21M0 -21V21M15 -21V21M-30 -7H30M-30 7H30" stroke-width="1.4"/>',
        battery: '<rect x="-30" y="-16" width="54" height="32" rx="3"/><path d="M24 -6H30V6H24M-20 -8V8M-9 -8V8M2 -8V8M13 -8V8"/>',
        cell: '<rect x="-30" y="-11" width="54" height="22" rx="4"/><path d="M24 -5H29V5H24M-20 0H-12M8 0H16M12 -4V4"/>',
        chip: '<path d="M-15 -26V-18M-5 -26V-18M5 -26V-18M15 -26V-18M-15 26V18M-5 26V18M5 26V18M15 26V18"/><rect x="-24" y="-18" width="48" height="36" rx="3"/><circle cx="-16" cy="-10" r="1.6"/>',
        resistor: '<rect class="gap" x="-22" y="-6" width="44" height="12"/><path d="M-22 0L-18 -10L-11 10L-4 -10L4 10L11 -10L18 10L22 0"/>',
        capacitor: '<rect class="gap" x="-5" y="-6" width="10" height="12"/><path d="M-5 -18V18M5 -18V18" stroke-width="3"/>',
        inductor: '<rect class="gap" x="-28" y="-6" width="56" height="12"/><path d="M-28 0a7 9 0 0 1 14 0a7 9 0 0 1 14 0a7 9 0 0 1 14 0a7 9 0 0 1 14 0"/>',
        transistor: '<circle r="21"/><path d="M-21 0H-9M-9 -9V9M-4 -12V-5M-4 -3.5V3.5M-4 5V12M-4 -8.5H8V-19M-4 8.5H8V19M-4 0H8V8.5"/>',
        diode: '<rect class="gap" x="-11" y="-6" width="22" height="12"/><path d="M-11 -13L11 0L-11 13Z"/><path d="M11 -13V13"/>',
        mains: '<circle r="19"/><path d="M-11 0C-7 -13 -4 -13 0 0S7 13 11 0"/>',
        switch: '<rect class="gap" x="-17" y="-8" width="36" height="16"/><path d="M-17 0L13 -14"/><circle cx="-17" r="3"/><circle cx="17" cy="0" r="3"/>',
        changeover: '<rect class="gap" x="-17" y="-16" width="36" height="32"/><path d="M17 0L-13 -12M-28 0V-14H-19M-28 0V14H-19"/><circle cx="17" r="3"/><circle cx="-16" cy="-14" r="3"/><circle cx="-16" cy="14" r="3"/>',
        transformer: '<rect class="gap" x="-24" y="-22" width="48" height="44"/><path d="M-24 0V-20H-10a5 5 0 0 1 0 10a5 5 0 0 1 0 10a5 5 0 0 1 0 10a5 5 0 0 1 0 10H-24V0M24 0V-20H12a10 10 0 0 0 0 20a10 10 0 0 0 0 20H24V0M-1.5 -22V22M2.5 -22V22"/>',
        crucible: '<path d="M-20 -8H20L13 20H-13Z"/><path d="M-17 0q4 -4 8.5 0t8.5 0t8.5 0t8.5 0M-10 -14q-4 -4 0 -7t0 -6M0 -14q-4 -4 0 -7t0 -6M10 -14q-4 -4 0 -7t0 -6"/>',
        coil: '<rect class="gap" x="-22" y="-14" width="44" height="28"/><path d="M-22 0V12H22V0"/><ellipse cy="-7" rx="22" ry="5"/><ellipse cy="-1" rx="22" ry="5"/><ellipse cy="5" rx="22" ry="5"/>',
        toroid: '<rect x="-7" y="-10" width="14" height="34"/><path d="M-7 -4H7M-7 1H7M-7 6H7M-7 11H7M-7 16H7M-7 21H7" stroke-width="1.4"/><ellipse cy="-15" rx="21" ry="6"/><path d="M21 -17L27 -23L28 -17L35 -24M-21 -17L-27 -23L-28 -17L-35 -24"/>',
        hub: `<circle r="22"/><circle r="6"/><path d="${spokes(9, 7, 21)}" stroke-width="1.4"/>`,
        bike: '<rect class="gap" x="-30" y="-6" width="60" height="12"/><circle cx="-18" cy="9" r="12"/><circle cx="18" cy="9" r="12"/><path d="M-18 9L-9 -9H10L-1 9H-18M-1 9L-11 -15M-16 -15H-6M18 9L9 -16H16"/>',
        rotor: '<path class="solid" d="M-16 -20V17M-16 17a16 5 0 0 0 32 0V-20a16 5 0 0 0 -32 0a16 5 0 0 0 32 0"/><path d="M-8 -16V21M0 -15V22M8 -16V21M0 22V27"/>',
        wifi: '<rect class="gap" x="-22" y="-6" width="44" height="12"/><path d="M-22 -4a30 30 0 0 1 44 0M-14 4a19 19 0 0 1 28 0M-7 11a10 10 0 0 1 14 0"/><circle cy="18" r="2"/>',
        thermometer: '<path class="solid" d="M-5 6V-19a5 5 0 0 1 10 0V6a9 9 0 1 1 -10 0Z"/><path d="M0 12V-8M10 -16H15M10 -9H15M10 -2H15"/>',
        supply: '<rect x="-29" y="-20" width="58" height="40" rx="3"/><path d="M-29 20L29 -20M-22 -9q4 -7 8 0t8 0M9 9H22M9 14H22"/>',
        display: '<rect x="-30" y="-18" width="60" height="36" rx="3"/><path d="M-20 -9L-13 9L-6 -9M4 9L11 -9L18 9M7 3H15"/>',
        posts: '<circle cx="-13" r="10"/><circle cx="13" r="10"/><path d="M-17 0H-9M-13 -4V4M9 0H17"/>',
        fan: `<rect x="-22" y="-22" width="44" height="44" rx="4"/><circle r="18"/><circle r="4"/><path d="M0 -4C-9 -9 -7 -17 0 -17C3 -12 2 -8 0 -4M3.5 2C12.300 -3.300 18.200 2.500 14.700 8.500C8.900 8.600 5.900 5.700 3.500 2M-3.500 2C-3.300 12.300 -11.200 14.500 -14.700 8.500C-11.900 3.400 -7.900 2.300 -3.500 2"/>`,
        opamp: '<path class="solid" d="M-18 -21L22 0L-18 21Z"/><path d="M-13 -9H-6M-13 9H-6M-9.500 5.500V12.500"/>',
        scope: '<rect x="-30" y="-20" width="60" height="40" rx="3"/><path d="M-22 8H-14V-8H-4V8H6V-8H16V8H22"/>'
    };

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'header-circuit');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const words = [...header.children];
    header.prepend(svg);
    const parts = header.dataset.circuit.split(' ').filter(name => ART[name]);

    // The area taken by the text itself, not by the full-width boxes around it.
    function textBox() {
        const box = header.getBoundingClientRect(), range = document.createRange();
        const rects = words.flatMap(el => { range.selectNodeContents(el); return [...range.getClientRects()]; }).filter(r => r.width && r.width < 0.98 * box.width);
        // Blocks report their full width, so only count pieces of text and the tags.
        const texts = [], walk = document.createTreeWalker(header, NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) {
            if (!walk.currentNode.data.trim() || svg.contains(walk.currentNode)) continue;
            range.selectNodeContents(walk.currentNode);
            texts.push(...range.getClientRects());
        }
        const use = texts.length ? texts : rects;
        return { left: Math.min(...use.map(r => r.left)) - box.left - 12, right: Math.max(...use.map(r => r.right)) - box.left + 12 };
    }

    // Cuts each right-angle corner to 45 degrees and measures how far along each part sits.
    function trace(points) {
        const cut = 14, out = [], stops = [];
        points.forEach((p, i) => {
            const a = points[i - 1], b = points[i + 1];
            const turn = a && b && !p.bend && (b.x - p.x) * (p.y - a.y) !== (b.y - p.y) * (p.x - a.x);
            if (!turn) { out.push([p.x, p.y, p.part]); return; }
            for (const q of [a, b]) {
                const n = Math.hypot(q.x - p.x, q.y - p.y), c = Math.min(cut, n / 2);
                out.push([p.x + (q.x - p.x) / n * c, p.y + (q.y - p.y) / n * c]);
            }
        });
        let far = 0;
        out.forEach((p, i) => {
            if (i) far += Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]);
            if (p[2]) stops.push({ part: p[2], x: p[0], y: p[1], far });
        });
        return { d: 'M' + out.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L'), stops };
    }

    // Spreads `count` centres across a space.
    const spread = (from, to, count) => Array.from({ length: count }, (_, i) => from + (to - from) * (i + 0.5) / count);

    function plan() {
        const W = header.clientWidth, text = textBox();
        const left = { from: 12, to: text.left - 24 }, right = { from: text.right + 40, to: W - 34 };
        const fits = side => Math.max(0, Math.floor((side.to - side.from) / 116));
        const beside = fits(right) >= 2;
        header.classList.toggle('has-strip', !beside);
        const H = header.clientHeight, floor = H - 18, runs = [], vias = [], main = [];
        const put = (x, y, part) => main.push({ x, y, part });

        if (!beside) {
            const y = H - 56, count = Math.min(parts.length, Math.max(2, Math.floor(W / 90)));
            const xs = spread(0, W, count);
            put(0, y - 8);
            xs.forEach((x, i) => {
                const at = y + (i % 2 ? 8 : -8);
                if (i) { const middle = (xs[i - 1] + x) / 2; main.push({ x: middle - 8, y: y + (i % 2 ? -8 : 8), bend: true }, { x: middle + 8, y: at, bend: true }); }
                put(x, at, parts[i]);
            });
            put(W, y + ((count - 1) % 2 ? 8 : -8));
            runs.push([{ x: 0, y: H - 10 }, { x: W * 0.62, y: H - 10 }], [{ x: W, y: H - 98 }, { x: W * 0.3, y: H - 98 }]);
            vias.push([W * 0.62, H - 10], [W * 0.3, H - 98]);
        } else {
            const middle = NAV + (H - NAV) * 0.5, onLeft = Math.min(fits(left), Math.max(0, parts.length - 2), Math.ceil(parts.length / 2));
            const rest = parts.slice(onLeft), rows = rest.length > 2 && H - NAV > 230 ? 2 : 1;
            const columns = Math.min(fits(right), Math.ceil(rest.length / rows)), riser = right.from - 6;
            if (onLeft) {
                put(0, middle);
                spread(left.from, left.to, onLeft).forEach((x, i) => put(x, middle, parts[i]));
                put(text.left - 14, middle);
                put(text.left - 14, floor);
                runs.push([{ x: 0, y: floor }, { x: text.left - 44, y: floor }]);
                vias.push([text.left - 44, floor]);
            } else put(0, floor);
            put(riser, floor);
            const wide = Math.min(right.to, right.from + columns * 230), xs = spread(right.from, wide - 20, columns);
            if (rows === 1) {
                put(riser, middle);
                xs.forEach((x, i) => put(x, middle, rest[i]));
                put(W, middle);
            } else {
                const low = NAV + (H - NAV) * 0.72, high = NAV + (H - NAV) * 0.3, turn = Math.min(W - 8, xs[columns - 1] + 58);
                put(riser, low);
                xs.forEach((x, i) => put(x, low, rest[i]));
                put(turn, low);
                put(turn, high);
                [...xs].reverse().forEach((x, i) => put(x, high, rest[columns + i]));
                put(riser, high);
                put(riser, NAV);
            }
            const stop = rows === 1 ? W : riser - 30;
            runs.push([{ x: 0, y: NAV + 16 }, { x: stop, y: NAV + 16 }], [{ x: W, y: floor }, { x: riser + 34, y: floor }]);
            vias.push([riser + 34, floor], [(text.left + text.right) / 2, floor]);
            if (rows > 1) vias.push([stop, NAV + 16]);
        }
        return { W, H, runs: [main, ...runs], vias };
    }

    let last = '';
    function draw() {
        const { W, H, runs, vias } = plan();
        const key = [W, H, ...runs[0].map(p => Math.round(p.x) + ',' + Math.round(p.y))].join(' ');
        if (key === last) return;
        last = key;
        const traces = runs.map(trace);
        svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
        const draws = traces.map(t => `<path d="${t.d}"/>`).join('');
        // Pulses on the other traces start part-way, so they do not all move in step.
        const pulses = traces.map((t, i) => PULSE.map(([name, size]) =>
            `<path class="${name}" d="${t.d}" style="--size:${size}px;stroke-dasharray:${size} ${PERIOD - size};animation-delay:${(-i * 0.37 * BEAT).toFixed(2)}s"/>`).join('')).join('');
        const symbols = traces[0].stops.map(s => {
            const place = `transform="translate(${s.x.toFixed(1)} ${s.y.toFixed(1)})"`;
            return `<g class="symbol" data-part="${s.part}" ${place}>${ART[s.part]}</g>` +
                `<g ${place}><g class="symbol hot" style="animation-delay:${(s.far % PERIOD / SPEED - BEAT).toFixed(2)}s">${ART[s.part]}</g></g>`;
        }).join('');
        svg.innerHTML = `<g class="traces">${draws}</g><g class="pulses">${pulses}</g>` +
            vias.map(v => `<circle class="via" cx="${v[0]}" cy="${v[1]}" r="6"/>`).join('') + symbols;
    }

    new ResizeObserver(draw).observe(header);
    document.fonts?.ready.then(draw);
    new IntersectionObserver(e => svg.classList.toggle('is-away', !e[e.length - 1].isIntersecting)).observe(header);
})();
