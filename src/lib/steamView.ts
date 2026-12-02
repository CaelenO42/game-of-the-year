import type { SteamRow } from "../db/steam.js";
import type { SteamAppDetails } from "../steam/types.js";

export type Tone = "green" | "yellow" | "red";

// `flag` chips are warnings (e.g. in-app purchases): always shown, and styled differently.
export type SteamFeature = { label: string; icon: string; flag: boolean };

export type SteamView = {
    appId: number;
    storeUrl: string;
    reviews: {
        description: string | null;
        total: number;
        percentPositive: number | null;
        tone: Tone | null;
    } | null;
    metascore: { score: number; url: string; label: string; tone: Tone } | null;
    price: {
        isFree: boolean;
        current: string | null;
        original: string | null;
        discountPercent: number;
    } | null;
    controller: { level: "full" | "partial"; label: string } | null;
    features: SteamFeature[];
};

const TONES: Record<string, Tone> = {
    "Overwhelmingly Positive": "green",
    "Very Positive": "green",
    "Positive": "green",
    "Mostly Positive": "green",
    "Mixed": "yellow",
    "Mostly Negative": "red",
    "Negative": "red",
    "Very Negative": "red",
    "Overwhelmingly Negative": "red",
};

const FEATURES: { id: number; label: string; icon: string; supersededBy?: number[]; flag?: boolean }[] = [
    // modes
    { id: 2,  label: "Single-player",              icon: "fa-solid fa-user" },
    { id: 1,  label: "Multi-player",               icon: "fa-solid fa-users",     supersededBy: [9, 38, 39, 49, 36] },
    { id: 9,  label: "Co-op",                      icon: "fa-solid fa-handshake", supersededBy: [38, 39] },
    { id: 38, label: "Online Co-op",               icon: "fa-solid fa-globe" },
    { id: 39, label: "Split-screen Co-op",         icon: "fa-solid fa-table-columns" },
    { id: 24, label: "Split-screen",               icon: "fa-solid fa-table-columns" },
    { id: 49, label: "PvP",                        icon: "fa-solid fa-hand-fist", supersededBy: [36] },
    { id: 36, label: "Online PvP",                 icon: "fa-solid fa-hand-fist" },
    { id: 27, label: "Cross-platform",             icon: "fa-solid fa-arrows-left-right" },
    { id: 20, label: "MMO",                        icon: "fa-solid fa-earth-americas" },
    // steam features
    { id: 23, label: "Steam Cloud",                icon: "fa-solid fa-cloud" },
    { id: 22, label: "Achievements",               icon: "fa-solid fa-trophy" },
    { id: 30, label: "Workshop",                   icon: "fa-solid fa-wrench" },
    // flags
    { id: 35, label: "In-app purchases",           icon: "fa-solid fa-cart-shopping", flag: true },
];

const MAX_FEATURES = 6;

const FULL_CONTROLLER_ID = 28;
const PARTIAL_CONTROLLER_ID = 18;

export function toSteamView(row: SteamRow | null): SteamView | null {
    if (!row) return null;

    return {
        appId: row.steam_app_id,
        storeUrl: `https://store.steampowered.com/app/${row.steam_app_id}`,
        reviews: reviewsView(row),
        metascore: metascoreView(row.data),
        price: row.data ? priceView(row.data) : null,
        controller: controllerView(row.data),
        features: featuresView(row.data),
    };
}

function reviewsView(row: SteamRow): SteamView["reviews"] {
    if (row.steam_reviews_total === null) return null;

    const total = row.steam_reviews_total;
    const positive = row.steam_reviews_positive ?? 0;
    const description = row.steam_reviews_desc;

    return {
        description,
        total,
        percentPositive: total > 0 ? Math.round((positive / total) * 100) : null,
        tone: description ? (TONES[description] ?? null) : null,
    };
}

function metascoreView(data: SteamAppDetails | null): SteamView["metascore"] {
    const metacritic = data?.metacritic;
    if (!metacritic) return null;

    return { score: metacritic.score, url: metacritic.url, ...metascoreVerdict(metacritic.score) };
}

function metascoreVerdict(score: number): { label: string; tone: Tone } {
    if (score >= 90) return { label: "Universal Acclaim", tone: "green" };
    if (score >= 75) return { label: "Generally Favorable", tone: "green" };
    if (score >= 50) return { label: "Mixed or Average", tone: "yellow" };
    if (score >= 20) return { label: "Generally Unfavorable", tone: "red" };
    return { label: "Overwhelming Dislike", tone: "red" };
}

function priceView(data: SteamAppDetails): SteamView["price"] {
    if (data.is_free) return { isFree: true, current: null, original: null, discountPercent: 0 };

    const price = data.price_overview;
    if (!price) return null;

    return {
        isFree: false,
        current: price.final_formatted,
        original: price.discount_percent > 0 ? price.initial_formatted : null,
        discountPercent: price.discount_percent,
    };
}

function controllerView(data: SteamAppDetails | null): SteamView["controller"] {
    const ids = new Set(data?.categories?.map(c => c.id));

    if (ids.has(FULL_CONTROLLER_ID)) return { level: "full", label: "Full" };
    if (ids.has(PARTIAL_CONTROLLER_ID)) return { level: "partial", label: "Partial" };
    return null;
}

function featuresView(data: SteamAppDetails | null): SteamFeature[] {
    const ids = new Set(data?.categories?.map(c => c.id));

    const matched = FEATURES
        .filter(f => ids.has(f.id))
        .filter(f => !f.supersededBy?.some(id => ids.has(id)));   // before the cap, so a freed slot is reused

    // Only regular chips count toward the cap; flags are always appended after them.
    const regular = matched.filter(f => !f.flag).slice(0, MAX_FEATURES);
    const flags = matched.filter(f => f.flag);

    return [...regular, ...flags].map(({ label, icon, flag }) => ({ label, icon, flag: flag === true }));
}
