import { isSortKey, type SortSpec } from "../db/userGames.js";

const MAX_SORT_KEYS = 3;

function parseKeys(text: string): SortSpec[] {
    const specs: SortSpec[] = [];
    for (const part of text.split(",")) {
        const desc = part.startsWith("-");
        const key = desc ? part.slice(1) : part;
        if (!isSortKey(key) || specs.some((s) => s.key === key)) continue;
        specs.push({ key, desc });
        if (specs.length === MAX_SORT_KEYS) break;
    }
    return specs;
}

export function parseSort(raw: unknown, fallback: string): SortSpec[] {
    const parsed = typeof raw === "string" ? parseKeys(raw) : [];
    return parsed.length > 0 ? parsed : parseKeys(fallback);
}