/* A battery and an LED that visitors can wire together: in the side gutters of wide windows,
   or as one fixed pair before Skills on smaller and touch screens. Decoration only. */
(function () {
    'use strict';
    const hero = document.querySelector('.hero'), skills = document.getElementById('skills');
    if (!hero || !skills) return;

    const FIRST_MS = 6000, NEXT_MS = [20000, 40000], IDLE_MS = 25000, LIT_MS = 8000, FADE_MS = 600;
    const SNAP = 20, REACH = 32, WIDTH = 106;
    const wide = window.matchMedia('(min-width: 1360px) and (hover: hover) and (pointer: fine)');
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const between = (a, b) => a + Math.random() * (b - a);
    let made = 0;

    // Symbols are drawn with their two terminals at x = -32 (plus, anode) and x = 32 (minus, cathode).
    const BATTERY = '<path d="M-32 0H-9M-9 -14V14M-3 -7V7M3 -14V14M9 -7V7M9 0H32"/>';
    const LED = '<path d="M-32 0H-10M10 0H32M10 -11V11"/><path class="side-body" d="M-10 -11L10 0L-10 11Z"/>' +
        '<path stroke-width="2" d="M-2 -14L5 -22M0 -22H5V-17M8 -14L15 -22M10 -22H15V-17"/>';

    // One straight part and one 45-degree part.
    function wirePath([x0, y0], [x1, y1]) {
        const dx = x1 - x0, dy = y1 - y0, n = Math.min(Math.abs(dx), Math.abs(dy));
        return `M${x0} ${y0}L${x1 - Math.sign(dx) * n} ${y1 - Math.sign(dy) * n}L${x1} ${y1}`;
    }

    /* Builds one pair. `across` lays it out left to right instead of top to bottom.
       onEnd runs after the pair has faded out. */
    function build({ across, gap, touch, onEnd }) {
        const flip = Math.random() < 0.5 ? -1 : 1, lean = Math.random() < 0.5 ? -1 : 1;
        const middle = WIDTH / 2 + (touch ? 12 : 0), start = 36;
        const colour = Math.random() < 0.5 ? '#ff832b' : '#ffffff', glow = 'side-glow-' + (++made);
        const turn = (u, v) => across ? [v, u] : [u, v];
        const centres = [turn(middle - lean * 10, start), turn(middle + lean * 10, start + gap)];
        const length = gap + 2 * start, breadth = middle * 2;
        const [w, h] = turn(breadth, length);

        const terminals = centres.flatMap((_, part) => [-1, 1].map(side => {
            const at = turn(middle + (part ? 10 : -10) * lean + side * flip * REACH, start + part * gap);
            return { part, side, at, joined: false };
        }));
        const matrix = ([x, y]) => across ? `matrix(0 ${flip} 1 0 ${x} ${y})` : `matrix(${flip} 0 0 1 ${x} ${y})`;
        const signs = terminals.filter(t => !t.part).map(t => {
            const [x, y] = across ? [t.at[0] - 18, t.at[1]] : [t.at[0], t.at[1] - 15];
            return `<text class="side-sign" x="${x}" y="${y}" dy="5">${t.side < 0 ? '+' : '\u2212'}</text>`;
        }).join('');

        const el = document.createElement('div');
        el.className = 'side-set is-hidden';
        el.setAttribute('aria-hidden', 'true');
        el.innerHTML = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="color:${colour}" focusable="false">
            <defs><radialGradient id="${glow}"><stop offset="0.1" stop-color="currentColor" stop-opacity="0.55"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient></defs>
            <circle class="side-glow" cx="${centres[1][0]}" cy="${centres[1][1]}" r="46" fill="url(#${glow})"/>
            <g class="side-symbol" transform="${matrix(centres[0])}">${BATTERY}</g>
            <g class="side-symbol" transform="${matrix(centres[1])}">${LED}</g>${signs}
            <g class="side-wires"></g>
            ${terminals.map(t => `<circle class="side-dot" cx="${t.at[0]}" cy="${t.at[1]}" r="5"/>`).join('')}
            ${terminals.map((t, i) => `<circle class="side-hit" data-i="${i}" cx="${t.at[0]}" cy="${t.at[1]}" r="${touch ? 22 : 14}"/>`).join('')}</svg>`;
        const svg = el.firstElementChild, wires = el.querySelector('.side-wires');
        const dots = el.querySelectorAll('.side-dot');

        let drag = null, timer = 0, ended = false;
        const set = { el, w, h, get busy() { return !!drag; }, show, end };

        function show() {
            el.getBoundingClientRect(); // so the fade starts from hidden
            el.classList.remove('is-hidden');
            rest();
        }
        function rest() {
            clearTimeout(timer);
            if (!touch) timer = setTimeout(end, IDLE_MS);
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
        const near = (from, [x, y]) => terminals.find(t => t.part !== from.part && !t.joined && Math.hypot(t.at[0] - x, t.at[1] - y) <= SNAP);

        // Pulls a dropped wire back to where it started.
        function retract(wire, from, tip) {
            if (calm.matches) { wire.remove(); return; }
            const began = performance.now();
            (function pull(now) {
                const left = 1 - Math.max(0, now - began) / 200;
                if (left <= 0) { wire.remove(); return; }
                wire.setAttribute('d', wirePath(from, [from[0] + (tip[0] - from[0]) * left, from[1] + (tip[1] - from[1]) * left]));
                requestAnimationFrame(pull);
            })(began);
        }

        function join(wire, a, b) {
            wire.setAttribute('d', wirePath(a.at, b.at));
            [a, b].forEach(t => { t.joined = true; dots[terminals.indexOf(t)].classList.add('is-joined'); });
            if (!terminals.every(t => t.joined)) return;
            el.classList.add('is-lit');
            clearTimeout(timer);
            timer = setTimeout(end, LIT_MS);
        }

        svg.addEventListener('touchstart', event => { if (event.target.dataset.i) event.preventDefault(); }, { passive: false });
        svg.addEventListener('pointerdown', event => {
            const from = terminals[event.target.dataset.i];
            if (!from || from.joined || drag || ended || event.button) return;
            event.preventDefault();
            clearTimeout(timer);
            const wire = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            wire.setAttribute('class', 'side-wire');
            wires.append(wire);
            drag = { id: event.pointerId, from, wire, tip: from.at };
            try { event.target.setPointerCapture(event.pointerId); } catch { /* pointer already gone */ }
        });
        svg.addEventListener('pointermove', event => {
            if (!drag || drag.id !== event.pointerId) return;
            const p = point(event);
            drag.tip = near(drag.from, p)?.at || p;
            drag.wire.setAttribute('d', wirePath(drag.from.at, drag.tip));
        });
        function drop(event) {
            if (!drag || drag.id !== event.pointerId) return;
            const { from, wire, tip } = drag;
            const to = event.type === 'pointerup' && near(from, tip);
            drag = null;
            rest();
            if (to && to.side === from.side) { join(wire, from, to); return; }
            if (to) {
                el.classList.add('is-wrong');
                setTimeout(() => el.classList.remove('is-wrong'), 320);
            }
            retract(wire, from.at, tip);
        }
        svg.addEventListener('pointerup', drop);
        svg.addEventListener('pointercancel', drop);
        svg.addEventListener('lostpointercapture', drop);
        return set;
    }

    /* ---- Wide windows: pairs come and go in the gutters ---- */
    const sides = { left: null, right: null };
    let next = 0, heroInView = true;

    function schedule(ms) { clearTimeout(next); next = setTimeout(appear, ms); }

    function appear() {
        schedule(between(...NEXT_MS));
        if (!wide.matches || heroInView || document.hidden) return;
        const free = Object.keys(sides).filter(side => !sides[side]);
        if (!free.length) return;
        const side = free[Math.floor(Math.random() * free.length)];
        const page = document.documentElement, column = skills.querySelector('h2').getBoundingClientRect();
        const gutter = side === 'left' ? column.left : page.clientWidth - column.right;
        const set = build({ across: false, gap: Math.round(between(80, 200)), onEnd: () => { sides[side] = null; } });

        // Somewhere in view, below the introduction and above the footer.
        const top = Math.max(70, document.querySelector('.intro-band').getBoundingClientRect().bottom + 16);
        const bottom = Math.min(innerHeight - 16, document.querySelector('.site-footer').getBoundingClientRect().top - 16);
        if (gutter < set.w + 12 || bottom - top < set.h) return;
        const inset = 8 + between(0, Math.min(gutter - set.w - 12, 160));
        const x = side === 'left' ? column.left - inset - set.w : column.right + inset;
        set.el.classList.add('in-gutter');
        set.el.style.left = Math.round(x + scrollX) + 'px';
        set.el.style.top = Math.round(between(top, bottom - set.h) + scrollY) + 'px';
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

    /* ---- Smaller and touch screens: one pair that stays put ---- */
    let fixed = null;
    function placeFixed() {
        fixed = build({ across: true, gap: 228, touch: true, onEnd: () => { fixed = null; if (!wide.matches) placeFixed(); } });
        fixed.el.classList.add('is-fixed');
        skills.before(fixed.el);
        fixed.show();
    }

    function arrange() {
        Object.values(sides).forEach(set => set?.end());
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
        Object.values(sides).forEach(set => set?.end()); // the gutters have moved
    });
    arrange();
})();
