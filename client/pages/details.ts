const OPEN_MENUS = 'details[data-dropdown][open]';

function closeMenus(except?: Node | null) {
    document.querySelectorAll<HTMLDetailsElement>(OPEN_MENUS).forEach((menu) => {
        if (!except || !menu.contains(except)) menu.open = false;
    });
}

document.addEventListener('click', (e) => {
    if (e.target instanceof Node) closeMenus(e.target);
});

document.addEventListener('focusin', (e) => {
    if (e.target instanceof Node) closeMenus(e.target);
});

document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    document.querySelectorAll<HTMLDetailsElement>(OPEN_MENUS).forEach((menu) => {
        menu.open = false;
        menu.querySelector('summary')?.focus();
    });
});