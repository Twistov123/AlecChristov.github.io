/* PCB wiring game: join the battery, LED driver chip and RGB LED on a two-layer board.
   The board is always modelled as 24 x 14 grid points; narrow screens draw it with x and y swapped. */
(function () {
    'use strict';
    const section = document.getElementById('pcb-game');
    if (!section) return;

    /* ---- Board ---- */
    const COLS = 24, ROWS = 14, CELL = 20, EDGE = 18, TOP = 0, BOTTOM = 1;
    const NETS = { V: '5 V', GND: 'Ground', R: 'Red', G: 'Green', B: 'Blue' };
    // dir points from the pad to its part, so labels can sit just inside the part.
    const PADS = [
        { part: 'BT1', label: '+', x: 2, y: 4, net: 'V', dir: -1 }, { part: 'BT1', label: '\u2212', x: 2, y: 9, net: 'GND', dir: -1 },
        { part: 'U1', label: 'VCC', x: 8, y: 5, net: 'V', dir: 1 }, { part: 'U1', label: 'GND', x: 8, y: 7, net: 'GND', dir: 1 },
        { part: 'U1', label: 'R', x: 12, y: 4, net: 'R', dir: -1 }, { part: 'U1', label: 'G', x: 12, y: 6, net: 'G', dir: -1 }, { part: 'U1', label: 'B', x: 12, y: 8, net: 'B', dir: -1 },
        { part: 'D1', label: 'G', x: 19, y: 4, net: 'G', dir: 1 }, { part: 'D1', label: 'R', x: 19, y: 6, net: 'R', dir: 1 },
        { part: 'D1', label: 'B', x: 19, y: 8, net: 'B', dir: 1 }, { part: 'D1', label: 'K', x: 19, y: 10, net: 'GND', dir: 1 }
    ];
    const BODIES = [
        { name: 'BT1 5 V', x0: 0, x1: 1, y0: 3, y1: 10 },
        { name: 'U1 RGB driver', x0: 9, x1: 11, y0: 4, y1: 8 },
        { name: 'D1 RGB LED', x0: 20, x1: 22, y0: 3, y1: 11 }
    ];
    const VIAS = [[14, 7], [17, 3], [6, 11], [17, 11]].map(([x, y]) => ({ x, y, via: true }));
    const TERMINALS = [...PADS, ...VIAS];
    const SOLUTION = [
        [['V', TOP, [[2, 4], [7, 4], [8, 5]]]],
        [['GND', TOP, [[2, 9], [6, 9], [8, 7]]]],
        [['GND', TOP, [[2, 9], [4, 11], [18, 11], [19, 10]]]],
        [['R', TOP, [[12, 4], [15, 4], [17, 6], [19, 6]]]],
        [['G', TOP, [[12, 6], [13, 6], [14, 7]]], ['G', BOTTOM, [[14, 7], [14, 6], [17, 3]]], ['G', TOP, [[17, 3], [18, 3], [19, 4]]]],
        [['B', TOP, [[12, 8], [19, 8]]]]
    ];

    const key = (x, y) => x + ',' + y;
    const at = (x, y) => TERMINALS.find(t => t.x === x && t.y === y);
    const inBody = (x, y) => BODIES.some(b => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1);
    const describe = t => t.via ? 'Via' : `${t.part} ${t.label === '\u2212' ? 'minus' : t.label === '+' ? 'plus' : t.label} (${NETS[t.net]})`;

    /* ---- Rules ---- */
    let traces = [];     // { net, layer, corners: [[x, y], ...] }

    // Every grid point between two corners, leaving out the first.
    function between([x0, y0], [x1, y1]) {
        const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
        const sx = Math.sign(x1 - x0), sy = Math.sign(y1 - y0);
        return Array.from({ length: n }, (_, i) => [x0 + sx * (i + 1), y0 + sy * (i + 1)]);
    }
    const points = corners => corners.slice(1).reduce((all, c, i) => all.concat(between(corners[i], c)), [corners[0]]);

    // Diagonal steps are recorded by grid square, so two crossing inside one square are noticed.
    function diagonal([x0, y0], [x1, y1]) {
        if (x0 === x1 || y0 === y1) return null;
        return { square: key(Math.min(x0, x1), Math.min(y0, y1)), falling: (x1 - x0) === (y1 - y0) };
    }

    function occupancy() {
        const map = { point: [new Map(), new Map()], cross: [new Map(), new Map()], via: new Map() };
        for (const trace of traces) {
            const path = points(trace.corners);
            path.forEach((p, i) => {
                map.point[trace.layer].set(key(...p), trace);
                if (at(...p)?.via) map.via.set(key(...p), trace.net);
                const d = i && diagonal(path[i - 1], p);
                if (d) map.cross[trace.layer].set(d.square + d.falling, trace);
            });
        }
        return map;
    }

    // Returns why a path is not allowed, or an empty string.
    function problem(path, net, layer) {
        const used = occupancy();
        for (let i = 1; i < path.length; i++) {
            const [x, y] = path[i], here = at(x, y);
            if (layer === TOP && inBody(x, y)) return 'Top traces can\u2019t go under a part. Use a via to reach the bottom layer.';
            if (layer === TOP && here && !here.via && here.net !== net) return `That would touch ${describe(here)}, but this trace is ${NETS[net]}.`;
            const owner = here?.via && used.via.get(key(x, y));
            if (owner && owner !== net) return `That via already belongs to ${NETS[owner]}.`;
            const other = used.point[layer].get(key(x, y));
            if (other && other.net !== net) return `That would touch the ${NETS[other.net]} trace on this layer.`;
            const d = diagonal(path[i - 1], path[i]);
            const crossed = d && used.cross[layer].get(d.square + !d.falling);
            if (crossed && crossed.net !== net) return `That would cross the ${NETS[crossed.net]} trace on this layer.`;
        }
        return '';
    }

    // Number of joins made, out of six: one fewer than the pads in each net, less any still apart.
    function joined() {
        const parent = new Map();
        const find = a => { while (parent.has(a) && parent.get(a) !== a) a = parent.get(a); return a; };
        const join = (a, b) => { const p = find(a), q = find(b); parent.set(p, q); parent.set(q, q); };
        const node = (layer, p) => at(...p)?.via ? 'via' + key(...p) : layer + ':' + key(...p);
        for (const trace of traces) {
            const path = points(trace.corners);
            path.forEach((p, i) => { if (i) join(node(trace.layer, path[i - 1]), node(trace.layer, p)); });
        }
        return Object.keys(NETS).reduce((sum, net) => {
            const pads = PADS.filter(p => p.net === net);
            return sum + pads.length - new Set(pads.map(p => find(node(TOP, [p.x, p.y])))).size;
        }, 0);
    }

    /* ---- Page parts ---- */
    section.querySelector('.pcb-body').innerHTML = `
        <div class="pcb-board"><svg tabindex="0" role="application" aria-label="Circuit board. Arrow keys move, Enter starts, bends or finishes a trace.">
            <g class="pcb-static"></g><g class="pcb-traces"></g><g class="pcb-terminals"></g><g class="pcb-preview"></g><g class="pcb-hits"></g></svg></div>
        <div class="pcb-panel">
            <p class="pcb-goal">Wire the board to light the LED. <strong class="pcb-count"></strong></p>
            <div class="pcb-controls">
                <div class="pcb-row" role="group" aria-label="Trace layer">
                    <button type="button" data-do="top"><i class="swatch-top"></i>Top</button>
                    <button type="button" data-do="bottom"><i class="swatch-bottom"></i>Bottom</button>
                </div>
                <div class="pcb-row" role="group" aria-label="Bends">
                    <button type="button" data-do="angle"></button>
                    <button type="button" data-do="flip">Flip bend</button>
                </div>
                <div class="pcb-row" role="group" aria-label="Edit">
                    <button type="button" data-do="undo">Undo</button>
                    <button type="button" data-do="delete">Delete trace</button>
                    <button type="button" data-do="show">Show me</button>
                </div>
            </div>
            <div class="pcb-row"><button type="button" data-do="reset">Reset</button></div>
            <p class="pcb-message" aria-live="polite"></p>
            <p class="pcb-keys">Keyboard: arrows and Enter draw, Space flips the bend, 1 and 2 pick the layer, Backspace undoes, Escape cancels.</p>
        </div>`;
    section.hidden = false;

    const $ = s => section.querySelector(s);
    const svg = $('svg'), panel = $('.pcb-panel'), message = $('.pcb-message');
    const act = name => $(`[data-do="${name}"]`);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

    let layer = TOP, angle = 45, flipped = false;
    let active = null;      // { net, layer, corners, auto }
    let aim = null;         // grid point the preview reaches for
    let selected = null, finished = false, showing = 0, portrait = null;
    let cursor = [2, 4], keyboard = false, tipHit = null;

    const say = text => { message.textContent = text; };
    const place = (x, y) => portrait ? [EDGE + y * CELL, EDGE + x * CELL] : [EDGE + x * CELL, EDGE + y * CELL];
    const line = corners => 'M' + corners.map(c => place(...c).join(' ')).join('L');

    /* ---- Drawing the board ---- */
    function drawStatic() {
        const w = (portrait ? ROWS : COLS) - 1, h = (portrait ? COLS : ROWS) - 1;
        svg.setAttribute('viewBox', `0 0 ${w * CELL + 2 * EDGE} ${h * CELL + 2 * EDGE}`);
        let dots = '';
        for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) { const [a, b] = place(x, y); dots += `M${a} ${b}h0`; }
        const bodies = BODIES.map((body, i) => {
            const [ax, ay] = place(body.x0, body.y0), [bx, by] = place(body.x1, body.y1), m = 8;
            const name = portrait
                ? i === 2 ? [place(21, 8)[0] + 4, by - 6, 'start'] : [(ax + bx) / 2, i === 0 ? ay : (ay + by) / 2, 'middle']
                : [i === 0 ? ax - m : (ax + bx) / 2, ay - m - 6, i === 0 ? 'start' : 'middle'];
            return `<rect class="pcb-part" x="${ax - m}" y="${ay - m}" width="${bx - ax + 2 * m}" height="${by - ay + 2 * m}" rx="4"/>` +
                `<text class="pcb-name" x="${name[0]}" y="${name[1]}" text-anchor="${name[2]}" dy="3">${body.name}</text>`;
        }).join('');
        const labels = PADS.map(p => {
            const [x, y] = place(p.x + p.dir * (portrait ? 1 : 0.7), p.y);
            return `<text class="pcb-label" x="${x}" y="${y}" dy="3.4" text-anchor="${portrait ? 'middle' : p.dir > 0 ? 'start' : 'end'}">${p.label}</text>`;
        }).join('');
        const [lx, ly] = place(21.4, 7);
        $('.pcb-static').innerHTML = `<path class="pcb-grid" d="${dots}"/>${bodies}${labels}` +
            `<g class="pcb-led"><defs><radialGradient id="pcb-glow"><stop offset="0.15" stop-color="currentColor" stop-opacity="0.55"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient></defs><circle class="pcb-halo" cx="${lx}" cy="${ly}" r="58" fill="url(#pcb-glow)"/><circle class="pcb-lens" cx="${lx}" cy="${ly}" r="${portrait ? 15 : 16}"/></g>`;
        // Touch targets stay in the page while a finger is down: redrawing one would lose the touch.
        $('.pcb-hits').innerHTML = TERMINALS.map(t => { const [x, y] = place(t.x, t.y); return `<circle class="pcb-hot" cx="${x}" cy="${y}" r="13"/>`; }).join('') + '<circle class="pcb-hot" r="16"/>';
        tipHit = $('.pcb-hits').lastElementChild;
    }

    function drawTraces() {
        const order = [BOTTOM, TOP].flatMap(l => traces.filter(t => t.layer === l));
        $('.pcb-traces').innerHTML = order.map(t =>
            `<path class="pcb-trace ${t.layer === TOP ? 'on-top' : 'on-bottom'}${!finished && t.layer !== layer ? ' faded' : ''}${t === selected ? ' selected' : ''}" d="${line(t.corners)}"/>`).join('');
        const owners = occupancy().via;
        $('.pcb-terminals').innerHTML = TERMINALS.map(t => {
            const [x, y] = place(t.x, t.y);
            const match = active && !t.via && t.net === active.net;
            return (match ? `<circle class="pcb-match" cx="${x}" cy="${y}" r="11"/>` : '') +
                (t.via ? `<circle class="pcb-via${owners.has(key(t.x, t.y)) ? ' used' : ''}" cx="${x}" cy="${y}" r="5.5"/>` : `<rect class="pcb-pad" x="${x - 6}" y="${y - 6}" width="12" height="12" rx="2"/>`);
        }).join('');
    }

    // One straight part and one 45-degree part (or two straight parts), in the chosen order.
    function route([x0, y0], [x1, y1]) {
        const dx = x1 - x0, dy = y1 - y0, n = Math.min(Math.abs(dx), Math.abs(dy));
        if (angle === 90) return dx && dy ? [[x0, y0], flipped ? [x0, y1] : [x1, y0], [x1, y1]] : [[x0, y0], [x1, y1]];
        if (!n || Math.abs(dx) === Math.abs(dy)) return [[x0, y0], [x1, y1]];
        const sx = Math.sign(dx) * n, sy = Math.sign(dy) * n;
        return [[x0, y0], flipped ? [x0 + sx, y0 + sy] : [x1 - sx, y1 - sy], [x1, y1]];
    }

    const tip = () => active.corners[active.corners.length - 1];

    function attempt(target) {
        const corners = route(tip(), target);
        return { corners, why: problem(points(corners), active.net, active.layer) };
    }

    function drawPreview() {
        let html = '';
        if (active) {
            const kind = active.layer === TOP ? 'on-top' : 'on-bottom';
            if (active.corners.length > 1) html += `<path class="pcb-trace ${kind}" d="${line(active.corners)}"/>`;
            if (aim && key(...aim) !== key(...tip())) {
                const { corners, why } = attempt(aim), [x, y] = place(...aim);
                html += `<path class="pcb-trace ${kind} pending${why ? ' bad' : ''}" d="${line(corners)}"/><circle class="pcb-aim${why ? ' bad' : ''}" cx="${x}" cy="${y}" r="4"/>`;
            }
            const [x, y] = place(...tip());
            html += `<circle class="pcb-tip" cx="${x}" cy="${y}" r="4.5"/>`;
            tipHit.setAttribute('cx', x);
            tipHit.setAttribute('cy', y);
        }
        tipHit.style.display = active ? '' : 'none';
        if (keyboard && !finished) { const [x, y] = place(...cursor); html += `<rect class="pcb-cursor" x="${x - 9}" y="${y - 9}" width="18" height="18" rx="3"/>`; }
        $('.pcb-preview').innerHTML = html;
        section.classList.toggle('is-keys', keyboard);
    }

    function refresh() {
        const count = joined();
        $('.pcb-count').textContent = `${count} / 6 connected`;
        const shown = active ? active.layer : layer;
        act('top').setAttribute('aria-pressed', String(shown === TOP));
        act('bottom').setAttribute('aria-pressed', String(shown === BOTTOM));
        act('angle').textContent = `Corners: ${angle}\u00b0`;
        act('angle').setAttribute('aria-label', `Corner style ${angle} degrees. Switch to ${angle === 45 ? 90 : 45} degrees.`);
        act('undo').disabled = !!showing || (!active && !traces.length);
        act('delete').disabled = !selected;
        act('show').textContent = showing ? 'Stop' : 'Show me';
        section.classList.toggle('is-finished', finished);
        drawTraces();
        drawPreview();
        return count;
    }

    /* ---- Playing ---- */
    function start(t) {
        const net = t.via ? occupancy().via.get(key(t.x, t.y)) : t.net;
        if (!net) { say('That via isn\u2019t in use yet. Start from a pad.'); return false; }
        if (!t.via) layer = TOP; // every pad is on the top layer
        selected = null;
        active = { net, layer, corners: [[t.x, t.y]], auto: false };
        aim = null;
        say(`${NETS[net]}: connect to the highlighted ${PADS.filter(p => p.net === net).length > 2 ? 'pads' : 'pad'}.`);
        refresh();
        return true;
    }

    // Goes to a grid point: finishes on a pad, via or same-net trace, otherwise fixes a corner there.
    function go(target) {
        if (key(...target) === key(...tip())) return;
        const { corners, why } = attempt(target);
        const here = at(...target);
        if (why) { say(why); return; }
        if (here && !here.via && active.layer === BOTTOM) { say('Pads are on the top layer. Go to a via first.'); return; }
        const meets = occupancy().point[active.layer].get(key(...target));
        const before = joined();
        active.corners.push(...corners.slice(1));
        if (!here && !meets) { aim = null; refresh(); return; }

        const net = active.net;
        traces.push({ net, layer: active.layer, corners: active.corners });
        active = null;
        aim = null;
        if (here?.via) {
            layer = traces[traces.length - 1].layer === TOP ? BOTTOM : TOP;
            active = { net, layer, corners: [target], auto: true };
        }
        const count = refresh();
        if (count === 6) finish(true);
        else if (here?.via) say(`${NETS[net]} reached a via. Now on the ${layer === TOP ? 'top' : 'bottom'} layer.`);
        else say(count > before ? `${NETS[net]} connected. ${count} of 6.` : `${NETS[net]} trace added. ${count} of 6 connected.`);
    }

    function setLayer(next) {
        if (active && active.layer !== next) {
            if (active.corners.length > 1 || !at(...active.corners[0])?.via) { say('A trace can only change layer at a via.'); return; }
            active.layer = next;
        }
        layer = next;
        selected = null;
        say(`${next === TOP ? 'Top' : 'Bottom'} layer.`);
        refresh();
    }

    function undo() {
        if (active && active.corners.length > 1) active.corners.pop();
        else if (active && !active.auto) active = null;
        else {
            active = null;
            const gone = traces.pop();
            if (gone) layer = gone.layer;
        }
        selected = null;
        aim = null;
        say('Undone.');
        refresh();
    }

    function cancel() {
        if (!active && !selected) return;
        active = selected = aim = null;
        say('Cancelled.');
        refresh();
    }

    function remove() {
        if (!selected) return;
        const net = selected.net;
        traces = traces.filter(t => t !== selected);
        selected = null;
        say(`${NETS[net]} trace removed.`);
        refresh();
    }

    function pick(target) {
        const used = occupancy().point;
        selected = used[layer].get(key(...target)) || used[1 - layer].get(key(...target)) || null;
        if (selected) say(`${NETS[selected.net]} trace selected. Delete it, or click elsewhere.`);
        refresh();
    }

    const store = {
        save() { try { sessionStorage.setItem('pcb-game', JSON.stringify(traces)); } catch { /* private window */ } },
        clear() { try { sessionStorage.removeItem('pcb-game'); } catch { /* private window */ } },
        load() { try { return JSON.parse(sessionStorage.getItem('pcb-game')); } catch { return null; } }
    };

    function finish(fresh) {
        active = selected = aim = null;
        finished = true;
        stopShowing();
        if (fresh) store.save();
        refresh();
        say('Board powered');
    }

    function reset() {
        stopShowing();
        traces = [];
        active = selected = aim = null;
        finished = false;
        layer = TOP;
        store.clear();
        say('');
        refresh();
    }

    function stopShowing() { clearTimeout(showing); showing = 0; }

    function show() {
        if (showing) { stopShowing(); say('Stopped. Carry on from here, or reset.'); refresh(); return; }
        reset();
        let next = 0;
        const add = () => {
            const group = SOLUTION[next++];
            group.forEach(([net, on, corners]) => { traces.push({ net, layer: on, corners }); layer = on; });
            say(`${NETS[group[0][0]]} connected. ${next} of 6.`);
            if (next === SOLUTION.length) { refresh(); finish(true); return; }
            showing = setTimeout(add, 1100);
            refresh();
        };
        showing = setTimeout(add, 400);
        say('Watch each connection.');
        refresh();
    }

    /* ---- Mouse, pen and touch ---- */
    let press = null; // { id, x, y, moved, started, hot }

    function locate(event, lift) {
        const p = new DOMPoint(event.clientX, event.clientY - lift).matrixTransform(svg.getScreenCTM().inverse());
        const scale = svg.getScreenCTM().a;
        const reach = (event.pointerType === 'mouse' ? 13 : 22) / scale;
        let best = null, gap = Math.max(reach, event.pointerType === 'mouse' ? 11 : 0);
        for (const t of TERMINALS) {
            const [x, y] = place(t.x, t.y), d = Math.hypot(x - p.x, y - p.y);
            if (d <= gap) { gap = d; best = t; }
        }
        if (best) return [best.x, best.y];
        const a = Math.round((p.x - EDGE) / CELL), b = Math.round((p.y - EDGE) / CELL);
        const [x, y] = portrait ? [b, a] : [a, b];
        return [Math.max(0, Math.min(COLS - 1, x)), Math.max(0, Math.min(ROWS - 1, y))];
    }

    function nearTip(event) {
        if (!active) return false;
        const m = svg.getScreenCTM(), [x, y] = place(...tip());
        return Math.hypot(x * m.a + m.e - event.clientX, y * m.d + m.f - event.clientY) <= 24;
    }

    // Whether a touch here should draw instead of scrolling the page.
    const isHot = event => !finished && !showing && (!!at(...locate(event, 0)) || nearTip(event));

    svg.addEventListener('touchstart', event => {
        const t = event.changedTouches[0];
        if (event.touches.length === 1 && isHot({ clientX: t.clientX, clientY: t.clientY, pointerType: 'touch' })) event.preventDefault();
    }, { passive: false });

    svg.addEventListener('pointerdown', event => {
        if (finished || showing || event.button || press) return;
        keyboard = false;
        const target = locate(event, 0), t = at(...target);
        const hot = event.pointerType === 'mouse' || isHot(event);
        press = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false, started: false, hot };
        focusBoard();
        if (hot) { try { svg.setPointerCapture(event.pointerId); } catch { /* pointer already gone */ } }
        if (!active && t) press.started = start(t);
        else if (active && event.pointerType === 'mouse') { aim = target; drawPreview(); }
        else if (!t) drawPreview();
    });

    svg.addEventListener('pointermove', event => {
        if (finished || showing) return;
        if (press && press.id === event.pointerId) {
            if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > 8) press.moved = true;
            if (!press.hot || !press.moved) return;
        } else if (event.pointerType === 'touch') return;
        if (!active) return;
        const target = locate(event, event.pointerType === 'touch' ? 44 : 0);
        if (aim && key(...aim) === key(...target)) return;
        aim = target;
        drawPreview();
    });

    svg.addEventListener('pointerup', event => {
        if (!press || press.id !== event.pointerId) return;
        const was = press;
        press = null;
        if (was.moved && !was.hot) return;
        const target = locate(event, was.moved && event.pointerType === 'touch' ? 44 : 0);
        if (active) { if (was.moved || !was.started) go(target); }
        else if (!was.started && !at(...target)) pick(target);
        drawPreview();
    });

    svg.addEventListener('pointercancel', () => { press = null; aim = null; drawPreview(); });
    svg.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse' && !press) { aim = null; drawPreview(); } });

    /* ---- Keyboard ---- */
    svg.addEventListener('keydown', event => {
        if (event.metaKey || event.ctrlKey || event.altKey || finished) return;
        const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
        const move = arrows[event.key];
        if (showing && event.key !== 'Escape') return;
        if (move) {
            const [dx, dy] = portrait ? [move[1], move[0]] : move;
            cursor = [Math.max(0, Math.min(COLS - 1, cursor[0] + dx)), Math.max(0, Math.min(ROWS - 1, cursor[1] + dy))];
            keyboard = true;
            if (active) aim = cursor;
            const t = at(...cursor);
            if (t) say(describe(t));
            drawPreview();
        } else if (event.key === 'Enter') {
            keyboard = true;
            const t = at(...cursor);
            if (active) go(cursor); else if (t) start(t); else pick(cursor);
        } else if (event.key === ' ') flip();
        else if (event.key === 'Backspace') undo();
        else if (event.key === 'Delete') remove();
        else if (event.key === 'Escape') { if (showing) show(); else cancel(); }
        else if (event.key === '1') setLayer(TOP);
        else if (event.key === '2') setLayer(BOTTOM);
        else return;
        event.preventDefault();
    });
    let quiet = false; // set while the script, not the keyboard, moves focus to the board
    function focusBoard() { quiet = true; svg.focus({ preventScroll: true }); quiet = false; }
    svg.addEventListener('focus', () => { if (!quiet && svg.matches(':focus-visible')) { keyboard = true; drawPreview(); } });
    svg.addEventListener('blur', () => { keyboard = false; drawPreview(); });

    /* ---- Buttons ---- */
    function flip() { flipped = !flipped; drawPreview(); }
    const actions = {
        top: () => setLayer(TOP), bottom: () => setLayer(BOTTOM), flip, undo, delete: remove, show, reset,
        angle() { angle = angle === 45 ? 90 : 45; refresh(); }
    };
    panel.addEventListener('click', event => {
        const name = event.target.closest('button')?.dataset.do;
        if (!name) return;
        const kept = aim;
        actions[name]();
        // After a mouse click, hand the keys back to the board so Space flips the bend.
        if (event.detail && !finished) focusBoard();
        if (active && kept && (name === 'flip' || name === 'angle')) { aim = kept; drawPreview(); }
    });

    /* ---- Start ---- */
    function layout() {
        const next = section.querySelector('.pcb-body').clientWidth < 600;
        if (next === portrait) return;
        portrait = next;
        section.classList.toggle('is-portrait', portrait);
        drawStatic();
        refresh();
    }

    new ResizeObserver(layout).observe($('.pcb-body'));
    new IntersectionObserver(e => section.classList.toggle('is-away', !e[e.length - 1].isIntersecting)).observe(svg);
    layout();
    const saved = store.load();
    if (Array.isArray(saved)) {
        try { traces = saved; if (joined() === 6) finish(false); else reset(); } catch { reset(); }
    }
})();
