/* Hero circuit: pulses run in along the traces to the centre, and the push button sends a surge
   back out. One requestAnimationFrame loop, stopped while the hero is off screen or the tab is hidden. */
(function () {
    'use strict';
    const hero = document.querySelector('.hero');
    const button = hero?.querySelector('.tact');
    if (!button) return;

    const SURGE_MS = 500, CLEAR_MS = 350, IDLE_OUT_MS = 80, IDLE_BACK_MS = 900, IDLE_IN_MS = 300;
    // Quick presses each send a wave, but no closer together than this, so nothing strobes.
    const WAVE_GAP_MS = 350, MAX_WAVES = 3;
    const NS = 'http://www.w3.org/2000/svg';
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const narrow = window.matchMedia('(max-width: 700px)');
    // Each pulse is three strokes: a long dim tail, a body and a pale core at the head.
    const LAYERS = [['tail', 1], ['body', 0.5], ['spark', 0.2]];

    function build(svg) {
        const holder = svg.querySelector('.pulses');
        const traces = [...svg.querySelectorAll('.traces path')].map(path => {
            const strokes = () => LAYERS.map(([name]) => {
                const copy = document.createElementNS(NS, 'path');
                copy.setAttribute('d', path.getAttribute('d'));
                copy.setAttribute('class', name);
                copy.style.opacity = 0;
                holder.append(copy);
                return copy;
            });
            const layers = strokes();
            const waves = Array.from({ length: MAX_WAVES }, strokes);
            return { path, layers, waves, length: path.getTotalLength(), busy: false };
        });
        // Each part lights when the surge reaches the nearest point of the trace it sits on.
        const parts = [...svg.querySelectorAll('.part')].map(node => {
            const box = node.getBBox(), move = node.transform.baseVal.consolidate()?.matrix;
            const x = (move ? move.e : 0) + (move ? 0 : box.x + box.width / 2);
            const y = (move ? move.f : 0) + (move ? 0 : box.y + box.height / 2);
            let best = { gap: Infinity, at: 0 };
            traces.forEach(trace => {
                for (let s = 0; s <= trace.length; s += 12) {
                    const p = trace.path.getPointAtLength(s), gap = Math.hypot(p.x - x, p.y - y);
                    if (gap < best.gap) best = { gap, at: 1 - s / trace.length };
                }
            });
            return { node, at: best.at };
        });
        return { svg, traces, parts, core: svg.querySelector('.core'), pulses: [], glow: 0 };
    }

    const boards = {};
    let board = null;

    function choose() {
        if (board) clear(board);
        const name = narrow.matches ? 'tall' : 'wide';
        board = boards[name] ??= build(hero.querySelector('.hero-circuit.' + name));
        if (!still.matches) {
            const count = Math.min(5, Math.ceil(board.traces.length / 2));
            for (let i = 0; i < count; i++) launch(board, Math.random());
        }
    }

    function clear(b) {
        b.traces.forEach(trace => { trace.busy = false; [trace.layers, ...trace.waves].flat().forEach(l => { l.style.opacity = 0; }); });
        b.parts.forEach(part => part.node.style.removeProperty('--lit'));
        b.core.style.removeProperty('--lit');
        b.pulses = [];
        waves.fill(null);
        b.glow = 0;
    }

    function launch(b, progress) {
        const free = b.traces.filter(trace => !trace.busy);
        const trace = free[Math.floor(Math.random() * free.length)];
        trace.busy = true;
        b.pulses.push({ trace, progress, wait: progress ? 0 : Math.random() * 700, time: 2000 + Math.random() * 2000 });
    }

    // Lights the stretch of a trace from `head` back by `size`. Direction 1 runs in, -1 runs out.
    function draw(trace, strokes, head, size, direction, alpha) {
        strokes.forEach((layer, i) => {
            const long = size * LAYERS[i][1];
            const from = direction > 0 ? head - long : trace.length - head;
            layer.style.strokeDasharray = long + ' ' + (trace.length + long) * 2;
            layer.style.strokeDashoffset = -from;
            layer.style.opacity = alpha;
        });
    }

    const waves = Array(MAX_WAVES).fill(null); // ms since each wave left the centre
    let waiting = false; // one press held back by the gap
    let sincePress = Infinity;
    let idle = 1;        // brightness of the inward flow
    let last = 0, frame = 0, visible = true;

    function send() {
        const slot = waves.indexOf(null);
        if (sincePress < WAVE_GAP_MS || slot < 0) { waiting = true; return; }
        waiting = false;
        waves[slot] = 0;
        sincePress = 0;
        board.glow = 1;
    }

    function step(now) {
        const dt = Math.min(now - last, 50);
        last = now;
        frame = requestAnimationFrame(step);

        sincePress += dt;
        idle = sincePress < IDLE_BACK_MS ? Math.max(0, idle - dt / IDLE_OUT_MS) : Math.min(1, idle + dt / IDLE_IN_MS);

        for (const pulse of [...board.pulses]) {
            if (pulse.wait > 0) { pulse.wait -= dt; continue; }
            pulse.progress += dt / pulse.time;
            const done = pulse.progress >= 1;
            draw(pulse.trace, pulse.trace.layers, pulse.progress * pulse.trace.length, 70, 1, done ? 0 : idle);
            if (done) {
                board.glow = Math.max(board.glow, 0.45 * idle);
                pulse.trace.busy = false;
                board.pulses.splice(board.pulses.indexOf(pulse), 1);
                launch(board, 0);
            }
        }

        const surging = waves.some(age => age !== null);
        if (surging) {
            const lit = board.parts.map(() => 0);
            waves.forEach((age, slot) => {
                if (age === null) return;
                age += dt;
                const fade = Math.max(0, Math.min(1, (SURGE_MS + CLEAR_MS - age) / CLEAR_MS));
                board.traces.forEach(trace => draw(trace, trace.waves[slot], age / SURGE_MS * trace.length, trace.length * 0.7, -1, fade));
                board.parts.forEach((part, i) => {
                    const since = age - part.at * SURGE_MS;
                    if (since >= 0) lit[i] = Math.max(lit[i], 1 - since / 320);
                });
                waves[slot] = fade > 0 ? age : null;
            });
            board.parts.forEach((part, i) => part.node.style.setProperty('--lit', lit[i].toFixed(3)));
        }
        if (waiting) send();
        board.glow = Math.max(0, board.glow - dt / (surging ? 900 : 440));
        board.core.style.setProperty('--lit', board.glow.toFixed(3));
    }

    function run() {
        cancelAnimationFrame(frame);
        frame = 0;
        if (still.matches || !visible || document.hidden) return;
        last = performance.now();
        frame = requestAnimationFrame(step);
    }

    let fading = 0;
    function press() {
        button.classList.add('used');
        if (still.matches) { // no travelling light: everything lights, then fades over a second
            hero.classList.remove('all-lit');
            void hero.offsetWidth;
            hero.classList.add('all-lit');
            clearTimeout(fading);
            fading = setTimeout(() => hero.classList.remove('all-lit'), 1000);
            return;
        }
        send();
    }

    button.addEventListener('click', press);
    button.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') button.classList.add('down'); });
    ['keyup', 'blur'].forEach(type => button.addEventListener(type, () => button.classList.remove('down')));

    new IntersectionObserver(entries => { visible = entries[entries.length - 1].isIntersecting; run(); }).observe(hero);
    document.addEventListener('visibilitychange', run);
    narrow.addEventListener('change', choose);
    still.addEventListener('change', () => { choose(); run(); });
    choose();
    run();

    /* ---- The "Press me!" label shows while the mouse is inside the box around the name ---- */
    function overCore(event) {
        const box = board.core.getBoundingClientRect();
        const inside = event.type !== 'pointerleave' && event.pointerType === 'mouse' && event.clientX >= box.left &&
            event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
        hero.classList.toggle('mouse-in-core', inside);
    }
    hero.addEventListener('pointermove', overCore);
    hero.addEventListener('pointerleave', overCore);
})();
