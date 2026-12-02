import type { GameListView, SortSpec, UserActivity } from "../db/userGames.js";

export type GameListPage = {
    label: string;
    total: number;
    baseUrl: string;
    tabs: { label: string; count: number | null; href: string; active: boolean }[];
    presets: { label: string; href: string; active: boolean }[];
    sortLabel: string;
};

const VIEW_META: Record<GameListView, { label: string; count: (a: UserActivity) => number | null }> = {
    library:      { label: "Library",       count: (a) => a.in_library },
    favorites:    { label: "Favorites",     count: (a) => a.favorited },
    best:         { label: `Best of ${new Date().getUTCFullYear()}`, count: () => null },
    playing:      { label: "Playing",       count: (a) => a.playing },
    completed:    { label: "Completed",     count: (a) => a.completed },
    on_hold:      { label: "On Hold",       count: (a) => a.on_hold },
    dropped:      { label: "Dropped",       count: (a) => a.dropped },
    plan_to_play: { label: "Want to Play",  count: (a) => a.plan_to_play },
    rated:        { label: "Rated",         count: (a) => a.ratings },
};

const TAB_ORDER: GameListView[] = ["library", "favorites", "rated", "best", "playing", "completed", "on_hold", "dropped", "plan_to_play"];

const PRESETS = [
    { label: "Status, then score", sort: "status,-rating" },
    { label: "Score",              sort: "-rating" },
    { label: "Recently rated",     sort: "-rated" },
    { label: "Recently added",     sort: "-added" },
    { label: "A to Z",             sort: "name" },
];

export const serializeSort = (sort: SortSpec[]) => sort.map((s) => (s.desc ? "-" : "") + s.key).join(",");

export function toGameListPage(username: string, view: GameListView, sort: SortSpec[], total: number, activity: UserActivity): GameListPage {
    const base = `/user/${encodeURIComponent(username)}/games`;
    const sortParam = serializeSort(sort);

    const presets = PRESETS.map((p) => ({
        label: p.label,
        href: `${base}?view=${view}&sort=${p.sort}`,
        active: p.sort === sortParam,
    }))

    return {
        label: VIEW_META[view].label,
        total,
        baseUrl: `${base}?view=${view}&sort=${sortParam}`,
        tabs: TAB_ORDER.map((v) => ({
            label: VIEW_META[v].label,
            count: VIEW_META[v].count(activity),
            href: `${base}?view=${v}`,
            active: v === view,
        })),
        presets,
        sortLabel: presets.find((p) => p.active)?.label ?? "Custom",
    };
}