/* Index beside the coursework (tracks the course being read) and project pages (marks the open project).
   On desktop it collapses to a slim rail unless pinned; on small or touch screens it becomes a drawer.
   Without JavaScript it is a plain list. */
(function () {
    'use strict';
    const layout = document.querySelector('.page-content');
    const toc = document.querySelector('.toc');
    const cards = [...document.querySelectorAll('.course-card[id]')];
    const links = [...toc.querySelectorAll('.toc-category a')];
    const root = document.documentElement;
    const drawerQuery = window.matchMedia('(max-width: 900px), (hover: none)');
    const INTRO_MS = 4000, OPEN_MS = 100, CLOSE_MS = 400, KEY = 'coursework-sidebar-pinned', SEEN = 'projects-index-seen';

    const store = {
        get() { try { return localStorage.getItem(KEY) === 'yes'; } catch { return false; } },
        set(on) { try { localStorage.setItem(KEY, on ? 'yes' : 'no'); } catch { /* private window */ } }
    };

    // Project pages show the opening once a visit, not on every page.
    function showIntro() {
        if (cards.length) return true;
        try {
            const seen = sessionStorage.getItem(SEEN);
            sessionStorage.setItem(SEEN, 'yes');
            return !seen;
        } catch { return false; }
    }

    /* ---- Parts ---- */
    const head = document.createElement('div');
    head.className = 'toc-head';
    const pin = document.createElement('button');
    pin.type = 'button';
    pin.className = 'toc-pin';
    pin.setAttribute('aria-label', 'Keep contents open');
    pin.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 3h6l-1 6 4 4v2H6v-2l4-4z M12 15v6" ' +
        'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'toc-close';
    close.setAttribute('aria-label', 'Close contents');
    close.textContent = '\u00d7';
    toc.prepend(head);
    head.append(toc.querySelector('h3'), pin, close);

    const opener = document.createElement('button');
    opener.type = 'button';
    opener.className = 'toc-opener';
    opener.innerHTML = `<strong>${toc.querySelector('h3').textContent}</strong> <span></span>`;
    toc.id = 'contents';
    opener.setAttribute('aria-controls', 'contents');
    const scrim = document.createElement('div');
    scrim.className = 'toc-scrim';
    document.body.append(scrim, opener);

    /* ---- Tracking ---- */
    let current = null;

    function track() {
        if (!cards.length) return;
        let index = 0;
        if (window.innerHeight + window.scrollY >= root.scrollHeight - 2) {
            index = cards.length - 1; // a short last card may never reach the 30% line
        } else {
            cards.forEach((card, i) => { if (card.getBoundingClientRect().top <= window.innerHeight * 0.3) index = i; });
        }
        if (cards[index].id === current) return;
        current = cards[index].id;
        links.forEach(link => {
            const active = link.hash === '#' + current;
            link.classList.toggle('toc-active', active);
            if (active) {
                link.setAttribute('aria-current', 'location');
                opener.lastElementChild.textContent = link.textContent;
            } else {
                link.removeAttribute('aria-current');
            }
        });
        reveal();
    }

    // Scrolls inside the panel only, never the page.
    function reveal() {
        const link = toc.querySelector('.toc-active');
        const box = toc.getBoundingClientRect(), item = link.getBoundingClientRect();
        if (item.top < box.top + 60) toc.scrollTop -= box.top + 60 - item.top;
        else if (item.bottom > box.bottom - 30) toc.scrollTop += item.bottom - box.bottom + 30;
    }

    let queued = false;
    function queueTrack() {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; track(); });
    }

    /* ---- Desktop: pinned open, rail, or open while hovered ---- */
    let pinned = store.get();
    let mode = '';
    let intro = false, introLeft = INTRO_MS, introStarted = 0, introTimer = 0, hoverTimer = 0;
    let inside = false;

    // Changes the layout without moving the text the visitor is reading.
    function setMode(next) {
        if (mode === next) return;
        const first = !mode;
        // The first line below the top bar is the one to hold still.
        const line = window.scrollY > 0 && [...document.querySelectorAll(':is(.main-content, .project-body) :is(h2, h3, h4, li, p, .lab-item, figure)')]
            .find(item => item.getBoundingClientRect().top >= 60);
        const before = line ? line.getBoundingClientRect().top : 0;
        const text = layout.querySelector('.main-content, .project-body'), from = text.getBoundingClientRect().left;
        root.style.overflowAnchor = 'none';
        layout.classList.remove('is-open', 'is-rail', 'is-peek', 'is-drawer');
        layout.classList.add('is-' + next);
        mode = next;
        if (line) window.scrollBy({ top: line.getBoundingClientRect().top - before, behavior: 'instant' });
        root.style.overflowAnchor = '';
        // The text makes room for the panel, so slide it across rather than jump.
        const moved = from - text.getBoundingClientRect().left;
        if (!first && next !== 'drawer' && moved && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            text.animate([{ transform: `translateX(${moved}px)` }, { transform: 'none' }], { duration: 220, easing: 'ease' });
        }
        reveal();
    }

    const hasKeyboardFocus = () => !!toc.querySelector(':focus-visible');

    function rest() {
        if (drawerQuery.matches || intro) return;
        setMode(pinned ? 'open' : inside || hasKeyboardFocus() ? 'peek' : 'rail');
    }

    function pauseIntro() {
        if (!introTimer) return;
        clearTimeout(introTimer);
        introTimer = 0;
        introLeft -= performance.now() - introStarted;
    }

    function runIntro() {
        if (!intro || introTimer || inside || hasKeyboardFocus() || document.hidden) return;
        introStarted = performance.now();
        introTimer = setTimeout(() => { introTimer = 0; intro = false; rest(); }, Math.max(0, introLeft));
    }

    function later(delay) {
        clearTimeout(hoverTimer);
        hoverTimer = setTimeout(rest, delay);
    }

    toc.addEventListener('pointerenter', event => {
        if (event.pointerType === 'touch') return;
        inside = true;
        pauseIntro();
        later(OPEN_MS);
    });
    toc.addEventListener('pointerleave', () => { inside = false; runIntro(); later(CLOSE_MS); });
    toc.addEventListener('focusin', () => { if (hasKeyboardFocus()) pauseIntro(); later(OPEN_MS); });
    toc.addEventListener('focusout', () => { setTimeout(runIntro); later(CLOSE_MS); });
    document.addEventListener('visibilitychange', () => document.hidden ? pauseIntro() : runIntro());

    function showPin() {
        pin.setAttribute('aria-pressed', String(pinned));
        pin.title = pinned ? 'Unpin: let the contents collapse' : 'Pin: keep the contents open';
    }

    pin.addEventListener('click', () => {
        pinned = !pinned;
        store.set(pinned);
        pauseIntro();
        intro = false;
        showPin();
        rest();
    });

    /* ---- Small and touch screens: drawer ---- */
    function setDrawer(open) {
        layout.classList.toggle('drawer-open', open);
        scrim.classList.toggle('visible', open);
        opener.setAttribute('aria-expanded', String(open));
        toc.inert = !open;
        root.style.overflow = open ? 'hidden' : '';
        if (open) { reveal(); close.focus({ preventScroll: true }); }
    }

    function closeDrawer() {
        if (!layout.classList.contains('drawer-open')) return;
        setDrawer(false);
        opener.focus({ preventScroll: true });
    }

    opener.addEventListener('click', () => setDrawer(true));
    close.addEventListener('click', closeDrawer);
    scrim.addEventListener('click', closeDrawer);
    document.addEventListener('keydown', event => { if (event.key === 'Escape') closeDrawer(); });
    toc.addEventListener('click', event => { if (mode === 'drawer' && event.target.closest('a')) setDrawer(false); });

    function hint() {
        layout.classList.add('drawer-hint');
        setTimeout(() => layout.classList.remove('drawer-hint'), 1600);
    }

    /* ---- Start ---- */
    function choose(first) {
        const drawer = drawerQuery.matches;
        opener.hidden = !drawer;
        document.body.classList.toggle('has-drawer', drawer);
        if (drawer) {
            pauseIntro();
            intro = false;
            setMode('drawer');
            setDrawer(false);
            if (first) setTimeout(hint, 600);
        } else {
            setDrawer(false);
            toc.inert = false;
            if (first && !pinned && showIntro()) { intro = true; setMode('open'); runIntro(); } else rest();
        }
    }

    showPin();
    track();
    if (!cards.length) opener.lastElementChild.textContent = toc.querySelector('.toc-active').textContent;
    choose(true);
    drawerQuery.addEventListener('change', () => choose(false));
    window.addEventListener('scroll', queueTrack, { passive: true });
    window.addEventListener('resize', queueTrack);
})();
