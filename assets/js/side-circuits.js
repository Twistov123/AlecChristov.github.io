/* Small circuits that visitors can wire up: in the side gutters of wide windows, or as one that
   stays put before Skills on smaller and touch screens. Decoration only.
   Parts get a random place and rotation, and a layout is only used if its wires fit on one layer. */
(function () {
    'use strict';
    const hero = document.querySelector('.hero'), skills = document.getElementById('skills');
    if (!hero || !skills) return;

    const FIRST_MS = 6000, NEXT_MS = [20000, 40000], IDLE_MS = 25000, LIT_MS = 8000, FADE_MS = 600;
    const SNAP = 20, REACH = 32, MARGIN = 44;
    const wide = window.matchMedia('(min-width: 1360px) and (hover: hover) and (pointer: fine)');
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const between = (a, b) => a + Math.random() * (b - a);
    const pickOne = list => list[Math.floor(Math.random() * list.length)];

    /* ---- Parts and circuits ----
       Terminals sit at x = -32 (side 0: plus or anode) and x = 32 (side 1: minus or cathode). */
    const PARTS = {
        battery: '<path d="M-32 0H-9M-9 -14V14M-3 -7V7M3 -14V14M9 -7V7M9 0H32"/>',
        led: '<path d="M-32 0H-10M10 0H32M10 -11V11"/><path class="side-body" d="M-10 -11L10 0L-10 11Z"/><path stroke-width="2" d="M-2 -14L5 -22M0 -22H5V-17M8 -14L15 -22M10 -22H15V-17"/>',
        resistor: '<path d="M-32 0H-18L-15 -8L-9 8L-3 -8L3 8L9 -8L15 8L18 0H32"/>',
        lamp: '<path d="M-32 0H-13M13 0H32"/><circle class="side-body" r="13"/><path d="M-9 -9L9 9M-9 9L9 -9"/>',
        motor: '<path d="M-32 0H-13M13 0H32"/><circle r="13"/><g class="side-rotor"><path d="M0 0V-9M0 0L7.8 4.5M0 0L-7.8 4.5" stroke-width="4"/></g>',
        switch: '<path d="M-32 0H-12M12 0H32"/><path class="side-lever" d="M-12 0H13"/><circle cx="-12" r="2"/><circle cx="12" r="2"/>'
    };
    const CIRCUITS = [['battery', 'led'], ['battery', 'motor'], ['battery', 'resistor', 'led'], ['battery', 'switch', 'lamp']];

    /* ---- Geometry ---- */
    // Shortest distance between two line segments.
    function apart([a, b], [c, d]) {
        const cross = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
        if (cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0) return 0;
        const toLine = (p, q, r) => {
            const dx = r[0] - q[0], dy = r[1] - q[1], n = dx * dx + dy * dy;
            const t = n ? Math.max(0, Math.min(1, ((p[0] - q[0]) * dx + (p[1] - q[1]) * dy) / n)) : 0;
            return Math.hypot(p[0] - q[0] - t * dx, p[1] - q[1] - t * dy);
        };
        return Math.min(toLine(a, c, d), toLine(b, c, d), toLine(c, a, b), toLine(d, a, b));
    }

    // One straight part and one 45-degree part, in either order.
    function route([x0, y0], [x1, y1], diagonalFirst) {
        const dx = x1 - x0, dy = y1 - y0, n = Math.min(Math.abs(dx), Math.abs(dy));
        const sx = Math.sign(dx) * n, sy = Math.sign(dy) * n;
        return [[x0, y0], diagonalFirst ? [x0 + sx, y0 + sy] : [x1 - sx, y1 - sy], [x1, y1]];
    }
    const pathData = points => 'M' + points.map(p => p.join(' ')).join('L');
    const segments = ([a, b, c]) => [[a, b], [b, c]];

    // How many times these wires touch each other or a part.
    function clashes(routes, wires, parts) {
        let count = 0;
        routes.forEach((points, i) => {
            for (const seg of segments(points)) {
                for (const part of parts) {
                    if (apart(seg, [part.at, part.at]) < 19) count++;
                    if (!wires[i].some(t => t.part === part) && apart(seg, part.axis) < 13) count++;
                }
                for (const other of routes.slice(i + 1)) for (const seg2 of segments(other)) if (apart(seg, seg2) < 9) count++;
            }
        });
        return count;
    }

    // Chooses which way each wire bends so that as few as possible touch.
    function bestRoutes(wires, parts) {
        let best = null;
        for (let mask = 0; mask < 1 << wires.length; mask++) {
            const routes = wires.map(([a, b], i) => route(a.at, b.at, mask >> i & 1));
            const count = clashes(routes, wires, parts);
            if (!best || count < best.count) best = { routes, count };
            if (!count) break;
        }
        return best;
    }

    /* ---- Rules: every circuit is one loop through all of its parts ---- */
    const linked = (wires, t) => { const w = wires.find(pair => pair.includes(t)); return w && (w[0] === t ? w[1] : w[0]); };

    // Every correct way to wire the parts.
    function solutions(parts) {
        const [battery, ...rest] = parts, found = [];
        (function extend(from, left, wires) {
            if (!left.length) { found.push([...wires, [from, battery.ends[1]]]); return; }
            for (const part of left) for (const side of part.kind === 'led' ? [0] : [0, 1]) {
                extend(part.ends[1 - side], left.filter(p => p !== part), [...wires, [from, part.ends[side]]]);
            }
        })(battery.ends[0], rest, []);
        return found;
    }

    /* ---- Layout ---- */
    function makePart(kind, x, y, angle) {
        const u = Math.cos(angle * Math.PI / 180), v = Math.sin(angle * Math.PI / 180);
        const part = { kind, at: [x, y], angle, across: [v, -u] };
        part.ends = [-1, 1].map((s, side) => ({ part, side, at: [x + s * REACH * u, y + s * REACH * v] }));
        part.axis = part.ends.map(t => t.at);
        return part;
    }

    // Looks for a layout where every correct wiring fits on one layer, and settles for the best found.
    function layOut(kinds, w, h, gap) {
        const stop = performance.now() + 25;
        let best = null;
        for (let tries = 0; tries < 2000 && (performance.now() < stop || !best); tries++) {
            const parts = [];
            for (const kind of kinds) {
                const part = makePart(kind, between(MARGIN, w - MARGIN), between(MARGIN, h - MARGIN), 45 * Math.floor(Math.random() * 8));
                if (parts.some(p => apart(p.axis, part.axis) < gap)) break;
                parts.push(part);
            }
            if (parts.length < kinds.length) continue;
            const all = solutions(parts), flat = all.filter(wires => !bestRoutes(wires, parts).count);
            if (flat.length && (!best || flat.length > best.flat.length)) best = { parts, flat };
            if (flat.length === all.length) break;
        }
        return best;
    }

    /* ---- One circuit on the page. onEnd runs after it has faded out. ---- */
    let made = 0, last = null;
    function build({ w, h, touch, onEnd }) {
        const options = CIRCUITS.filter(c => c !== last).sort(() => Math.random() - 0.5);
        let found = null;
        for (const kinds of options) { found = layOut(kinds, w, h, touch ? 46 : 34); if (found) { last = kinds; break; } }
        if (!found) return null;
        const { parts, flat } = found;
        // A wire is only accepted if the circuit can still be finished without any wires crossing.
        const same = (a, b) => a.includes(b[0]) && a.includes(b[1]);
        const fits = list => flat.some(wires => list.every(wire => wires.some(w => same(w, wire))));

        const colour = pickOne(['#ff832b', '#ffffff']), glow = 'side-glow-' + (++made);
        const terminals = parts.flatMap(p => p.ends);
        const load = parts[parts.length - 1], toggle = parts.find(p => p.kind === 'switch');
        const place = p => `transform="translate(${p.at.join(' ')}) rotate(${p.angle})"`;
        const signs = parts[0].ends.map(t => {
            const [x, y] = t.at.map((n, i) => n + parts[0].across[i] * 15);
            return `<text class="side-sign" x="${x}" y="${y}" dy="5">${t.side ? '\u2212' : '+'}</text>`;
        }).join('');

        const el = document.createElement('div');
        el.className = 'side-set is-hidden';
        el.setAttribute('aria-hidden', 'true');
        el.dataset.circuit = parts.map(p => p.kind).join('-');
        el.innerHTML = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="color:${colour}" focusable="false">
            <defs><radialGradient id="${glow}"><stop offset="0.1" stop-color="currentColor" stop-opacity="0.55"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient></defs>
            ${load.kind === 'motor' ? '' : `<circle class="side-glow" cx="${load.at[0]}" cy="${load.at[1]}" r="46" fill="url(#${glow})"/>`}
            <g class="side-wires"></g>
            ${parts.map(p => `<g class="side-symbol is-${p.kind}" ${place(p)}>${PARTS[p.kind]}</g>`).join('')}${signs}
            ${terminals.map(t => `<circle class="side-dot" cx="${t.at[0]}" cy="${t.at[1]}" r="5"/>`).join('')}
            ${toggle ? `<circle class="side-toggle" cx="${toggle.at[0]}" cy="${toggle.at[1]}" r="${touch ? 22 : 16}"/>` : ''}
            ${terminals.map((t, i) => `<circle class="side-hit" data-i="${i}" data-part="${t.part.kind}" data-side="${t.side}" cx="${t.at[0]}" cy="${t.at[1]}" r="${touch ? 22 : 14}"/>`).join('')}</svg>`;
        const svg = el.firstElementChild, layer = el.querySelector('.side-wires'), dots = el.querySelectorAll('.side-dot');

        const wires = [], drawn = [];
        let drag = null, timer = 0, ended = false, closed = false;
        const set = { el, w, h, show, end };

        function show() {
            el.getBoundingClientRect(); // so the fade starts from hidden
            el.classList.remove('is-hidden');
            rest();
        }

        // Works out whether the load is powered, and when the circuit should leave.
        function rest() {
            const lit = wires.length === parts.length && (!toggle || closed);
            el.classList.toggle('is-lit', lit);
            if (lit && load.kind === 'motor') el.classList.toggle('is-reversed', linked(wires, parts[0].ends[0]).side === 1);
            clearTimeout(timer);
            if (lit) timer = setTimeout(end, LIT_MS);
            else if (!touch) timer = setTimeout(end, IDLE_MS);
        }

        function end() {
            if (ended || drag) return;
            ended = true;
            clearTimeout(timer);
            el.classList.add('is-hidden');
            setTimeout(() => { el.remove(); onEnd(set); }, FADE_MS);
        }

        function point(event) {
            const box = svg.getBoundingClientRect();
            return [event.clientX - box.left, event.clientY - box.top];
        }
        function near(from, [x, y]) {
            const gap = t => Math.hypot(t.at[0] - x, t.at[1] - y);
            return terminals.filter(t => t.part !== from.part && !linked(wires, t) && gap(t) <= SNAP).sort((a, b) => gap(a) - gap(b))[0];
        }

        // Pulls a dropped wire back to where it started.
        function retract(wire, from, tip) {
            if (calm.matches) { wire.remove(); return; }
            const began = performance.now();
            (function pull(now) {
                const left = 1 - Math.max(0, now - began) / 200;
                if (left <= 0) { wire.remove(); return; }
                wire.setAttribute('d', pathData(route(from, [from[0] + (tip[0] - from[0]) * left, from[1] + (tip[1] - from[1]) * left])));
                requestAnimationFrame(pull);
            })(began);
        }

        svg.addEventListener('touchstart', event => { if (event.target.dataset.i) event.preventDefault(); }, { passive: false });
        svg.addEventListener('pointerdown', event => {
            const from = terminals[event.target.dataset.i];
            if (!from || linked(wires, from) || drag || ended || event.button) return;
            event.preventDefault();
            clearTimeout(timer);
            const wire = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            wire.setAttribute('class', 'side-wire');
            layer.append(wire);
            drag = { id: event.pointerId, from, wire, tip: from.at };
            try { event.target.setPointerCapture(event.pointerId); } catch { /* pointer already gone */ }
        });
        svg.addEventListener('pointermove', event => {
            if (!drag || drag.id !== event.pointerId) return;
            const p = point(event), to = near(drag.from, p);
            drag.tip = to ? to.at : p;
            drag.wire.setAttribute('d', pathData(to ? bestRoutes([...wires, [drag.from, to]], parts).routes[wires.length] : route(drag.from.at, p)));
        });
        function drop(event) {
            if (!drag || drag.id !== event.pointerId) return;
            const { from, wire, tip } = drag;
            const to = event.type === 'pointerup' && near(from, tip);
            drag = null;
            if (to && fits([...wires, [from, to]])) {
                wires.push([from, to]);
                drawn.push(wire);
                bestRoutes(wires, parts).routes.forEach((points, i) => drawn[i].setAttribute('d', pathData(points)));
                [from, to].forEach(t => dots[terminals.indexOf(t)].classList.add('is-joined'));
            } else {
                if (to) {
                    el.classList.add('is-wrong');
                    setTimeout(() => el.classList.remove('is-wrong'), 320);
                }
                retract(wire, from.at, tip);
            }
            rest();
        }
        svg.addEventListener('pointerup', drop);
        svg.addEventListener('pointercancel', drop);
        svg.addEventListener('lostpointercapture', drop);
        svg.addEventListener('click', event => {
            if (ended || !event.target.classList.contains('side-toggle')) return;
            closed = !closed;
            el.classList.toggle('is-closed', closed);
            rest();
        });
        return set;
    }

    /* ---- Wide windows: circuits come and go in the gutters ---- */
    const sides = { left: null, right: null };
    let next = 0, heroInView = true;

    function schedule(ms) { clearTimeout(next); next = setTimeout(appear, ms); }

    function appear() {
        schedule(between(...NEXT_MS));
        if (!wide.matches || heroInView || document.hidden) return;
        const free = Object.keys(sides).filter(side => !sides[side]);
        if (!free.length) return;
        const side = pickOne(free);
        const column = skills.querySelector('h2').getBoundingClientRect();
        const rail = document.querySelector('.scroll-trace');
        const from = side === 'left' ? (rail ? rail.getBoundingClientRect().right + 4 : 8) : column.right + 8;
        const to = side === 'left' ? column.left - 8 : document.documentElement.clientWidth - 8;
        // Somewhere in view, below the introduction and above the footer.
        const top = Math.max(70, document.querySelector('.intro-band').getBoundingClientRect().bottom + 16);
        const bottom = Math.min(innerHeight - 16, document.querySelector('.site-footer').getBoundingClientRect().top - 16);
        if (to - from < 100 || bottom - top < 260) return;
        const w = Math.round(Math.min(to - from, between(130, 230))), h = Math.round(Math.min(bottom - top, between(260, 520)));
        const set = build({ w, h, onEnd: () => { sides[side] = null; } });
        if (!set) return;
        // Stay near the text on very wide screens.
        const spare = Math.min(to - from - w, 60), x = side === 'left' ? to - w - between(0, spare) : from + between(0, spare);
        set.el.classList.add('in-gutter');
        set.el.style.left = Math.round(x + scrollX) + 'px';
        set.el.style.top = Math.round(between(top, bottom - h) + scrollY) + 'px';
        document.body.append(set.el);
        sides[side] = set;
        set.show();
    }

    new IntersectionObserver(entries => {
        const inView = entries[entries.length - 1].isIntersecting;
        if (inView === heroInView) return;
        heroInView = inView;
        if (inView) clearTimeout(next); else if (wide.matches) schedule(FIRST_MS);
    }).observe(hero);

    /* ---- Smaller and touch screens: one circuit that stays put ---- */
    let fixed = null;
    function placeFixed() {
        const w = Math.min(340, document.documentElement.clientWidth - 24);
        fixed = build({ w, h: 230, touch: true, onEnd: () => { fixed = null; if (!wide.matches) placeFixed(); } });
        if (!fixed) return;
        fixed.el.classList.add('is-fixed');
        fixed.el.style.width = w + 'px';
        skills.before(fixed.el);
        fixed.show();
    }

    const clearGutters = () => Object.values(sides).forEach(set => set?.end());
    function arrange() {
        clearGutters();
        if (wide.matches) {
            fixed?.end();
            if (!heroInView) schedule(FIRST_MS);
        } else {
            clearTimeout(next);
            if (!fixed) placeFixed();
        }
    }
    wide.addEventListener('change', arrange);
    let width = innerWidth;
    addEventListener('resize', () => {
        if (innerWidth === width) return;
        width = innerWidth;
        clearGutters(); // the gutters have moved
    });
    arrange();
})();
