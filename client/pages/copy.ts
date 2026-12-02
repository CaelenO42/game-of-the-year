const RESET_MS = 2000;
const timers = new WeakMap<HTMLButtonElement, number>();

function flash(button: HTMLButtonElement, label: string, ok: boolean) {
    const original = button.dataset.label ?? button.textContent ?? "Copy";
    button.dataset.label = original;
    button.textContent = label;
    button.classList.toggle("copied", ok);

    window.clearTimeout(timers.get(button));
    timers.set(button, window.setTimeout(() => {
        button.textContent = original;
        button.classList.remove("copied");
    }, RESET_MS));
}

document.addEventListener("click", async (e) => {
    if (!(e.target instanceof Element)) return;

    const button = e.target.closest<HTMLButtonElement>("button[data-copy]");
    if (!button) return;

    const source = document.querySelector<HTMLInputElement>(button.dataset.copy ?? "");
    if (!source) return;

    try {
        await navigator.clipboard.writeText(source.value);
        flash(button, "Copied!", true);
    } catch {
        source.select();
        flash(button, "Press Ctrl+C", false);
    }
});
