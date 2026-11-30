export function normalizePage(value: unknown, maxPage: number): number {
    const page = Math.floor(Number(value));
    if (!Number.isFinite(page)) return 1;
    return Math.min(Math.max(page, 1), maxPage);
}

export function pageWindow(page: number, totalPages: number, radius = 2): (number | null)[] {
    const first = Math.max(2, page - radius);
    const last = Math.min(totalPages - 1, page + radius);

    const items: (number | null)[] = [1];
    if (first > 2) items.push(null);
    for (let p = first; p <= last; p++) items.push(p);
    if (last < totalPages - 1) items.push(null);
    if (totalPages > 1) items.push(totalPages);
    return items;
}