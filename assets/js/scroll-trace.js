/* A PCB trace down the left of the landing page. It lights up with scrolling and has a via for each section. */
(function () {
    'use strict';
    const stops = [document.querySelector('.hero'), ...document.querySelectorAll('.section[id]:not([hidden])')];
    if (!stops[0] || stops.length < 3) return;
    const STEP = 100, LEFT = 8, RIGHT = 16; // drawing units: one step between vias, two lanes 8 px apart

    const nav = document.createElement('nav');
    nav.className = 'scroll-trace';
    nav.setAttribute('aria-label', 'Sections');
    const lane = i => i % 2 ? RIGHT : LEFT;
    const holder = document.createElement('div');
    nav.append(holder);
    stops[0].id = stops[0].id || 'top';
    holder.innerHTML = '<svg aria-hidden="true" focusable="false"><path class="trace-base"/><path class="trace-lit"/></svg>';
    const links = stops.map((stop, i) => {
        const link = document.createElement('a'), label = document.createElement('span');
        link.href = '#' + stop.id;
        link.style.left = lane(i) + 'px';
        link.style.top = `${i / (stops.length - 1) * 100}%`;
        label.textContent = i ? stop.querySelector('h2').textContent : 'Top';
        link.append(label);
        holder.append(link);
        return link;
    });
    document.body.append(nav);
    const svg = holder.querySelector('svg'), paths = svg.querySelectorAll('path'), lit = paths[1];

    // Straight, a 45-degree jog, straight: every step has the same length.
    function draw() {
        const height = holder.clientHeight, step = height / (stops.length - 1);
        svg.setAttribute('viewBox', `0 0 24 ${height}`);
        const d = stops.slice(1).reduce((path, _, i) => {
            const middle = (i + 0.5) * step;
            return path + `V${middle - 4}L${lane(i + 1)} ${middle + 4}V${(i + 1) * step}`;
        }, `M${lane(0)} 0`);
        paths.forEach(path => { path.setAttribute('d', d); path.setAttribute('pathLength', STEP * (stops.length - 1)); });
        update();
    }

    function update() {
        const end = Math.max(1, document.documentElement.scrollHeight - innerHeight);
        // Where each section starts. The last ones may be too close to the end to reach the top.
        const starts = stops.map((stop, i) => i === stops.length - 1 ? end
            : i ? Math.min(stop.getBoundingClientRect().top + scrollY - 90, end - (stops.length - 1 - i)) : 0);
        let at = starts.length - 1;
        while (at > 0 && scrollY < starts[at] - 1) at--;
        const span = starts[at + 1] - starts[at];
        const reached = at + (span > 0 ? Math.max(0, Math.min(1, (scrollY - starts[at]) / span)) : 0);
        lit.style.strokeDasharray = `${reached * STEP} ${STEP * stops.length}`;
        links.forEach((link, i) => {
            link.classList.toggle('is-lit', i <= at);
            if (i === at) link.setAttribute('aria-current', 'location'); else link.removeAttribute('aria-current');
        });
        nav.classList.toggle('is-shown', scrollY > stops[0].offsetHeight * 0.7);
    }

    let queued = false;
    function queue(work) {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; work(); });
    }
    addEventListener('scroll', () => queue(update), { passive: true });
    new ResizeObserver(() => queue(draw)).observe(document.body);
    addEventListener('resize', () => queue(draw));
    draw();
})();
