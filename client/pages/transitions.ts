const icons = () => document.querySelectorAll<HTMLElement>('.lib-icon');

window.addEventListener('pageswap', (e) => {
    if ((e as PageSwapEvent).viewTransition) icons().forEach(el => el.style.viewTransitionName = 'none');
});

window.addEventListener('pagereveal', (e) => {
    const vt = (e as PageRevealEvent).viewTransition;
    if (!vt) return;
    icons().forEach(el => el.style.viewTransitionName = 'none');
    vt.finished.finally(() => icons().forEach(el => el.style.viewTransitionName = ''));
});

window.addEventListener('pageshow', (e) => {
    if (e.persisted) icons().forEach(el => el.style.viewTransitionName = '');
});