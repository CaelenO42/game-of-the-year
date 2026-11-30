const TOLERANCE = 4;

function update(row: HTMLElement) {
    const fade = getComputedStyle(row).getPropertyValue('--scroller-fade');
    const atStart = row.scrollLeft <= TOLERANCE;
    const atEnd = row.scrollLeft + row.clientWidth >= row.scrollWidth - TOLERANCE;

    const { prev, next } = buttons(row);
    if (prev) prev.hidden = atStart;
    if (next) next.hidden = atEnd;

    row.style.setProperty('--fade-left', atStart ? '0px' : fade);
    row.style.setProperty('--fade-right', atEnd ? '0px' : fade);
}

function init(root: ParentNode) {
    root.querySelectorAll<HTMLElement>('[data-scroller]').forEach((row) => {
        if (row.dataset.scrollerReady) return;
        row.dataset.scrollerReady = 'true';
        row.addEventListener('scroll', () => update(row), { passive: true });
        new ResizeObserver(() => update(row)).observe(row);
        update(row);

        const { prev, next } = buttons(row);
        const step = (dir: 1 | -1) => () => row.scrollBy({
            left: dir * row.clientWidth * 0.8,
            behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        });
        prev?.addEventListener('click', step(-1));
        next?.addEventListener('click', step(1));
    });
}

function buttons(row: HTMLElement) {
    const wrap = row.parentElement;
    return {
        prev: wrap?.querySelector<HTMLButtonElement>('[data-scroller-prev]') ?? null,
        next: wrap?.querySelector<HTMLButtonElement>('[data-scroller-next]') ?? null,
    };
}

init(document);
document.body.addEventListener('htmx:load', (e) => {
    if (e.target instanceof Element) init(e.target);
});