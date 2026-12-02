import consola from "consola";
import { saveGame } from "../db/games.js";
import { queryGamesIgdb } from "../igdb/games.js";
import type { IgdbGame } from "../igdb/types.js";
import { byline, companiesWith } from "../lib/gameView.js";
import { releaseLabel } from "../lib/date.js";

const DAY = 24 * 60 * 60;
const NEW_WINDOW_DAYS = 45;

const unix = (ms: number) => Math.floor(ms / 1000);
const startOfYear = (year: number) => unix(Date.UTC(year, 0, 1));

export type HomeGame = {
    id: number;
    name: string;
    coverImageId: string | null;
    releaseDate: Date | null;
    criticScore: number | null;
    criticCount: number | null;
    hypes: number | null;
    developer: string | null;
    dateLabel: string | null;
    byline: string;
};

export type HomeLists = { 
    newReleases: HomeGame[];
    anticipated: HomeGame[];
    topCritics: HomeGame[]
};

const TTL_MS = 6 * 60 * 60 * 1000;
let cached: { data: HomeLists; fetchedAt: number } | null = null;
let inFlight: Promise<HomeLists> | null = null;

export async function getHomeLists(): Promise<HomeLists> {
    if (cached && Date.now() - cached.fetchedAt < TTL_MS) return cached.data;

    inFlight ??= refresh()
        .then((data) => { cached = { data, fetchedAt: Date.now() }; return data; })
        .finally(() => { inFlight = null; });

    try {
        return await inFlight;
    } catch (err) {
        consola.error("Home lists refresh failed:", err);
        return cached?.data ?? { newReleases: [], anticipated: [], topCritics: [] };
    }
}

async function refresh(): Promise<HomeLists> {
    const [n, a, t] = await Promise.all([
        newReleases(),
        highlyAnticipated(),
        topCriticsThisYear()
    ]);

    const [newReleasesList, anticipated, topCritics] = await Promise.all([
        toHomeGames(n),
        toHomeGames(a),
        toHomeGames(t)
    ]);

    return { newReleases: newReleasesList, anticipated, topCritics };
}

async function toHomeGames(games: IgdbGame[]): Promise<HomeGame[]> {
    return Promise.all(games.map(async (g) => {
        const releaseDate = g.first_release_date ? new Date(g.first_release_date * 1000) : null;
        const developer = companiesWith({ igdb_data: g }, "developer")[0] ?? null;
        const dateLabel = releaseLabel(releaseDate, { utc: true });

        return {
            id: await saveGame(g),
            name: g.name,
            coverImageId: g.cover?.image_id ?? null,
            releaseDate,
            criticScore: g.aggregated_rating ?? null,
            criticCount: g.aggregated_rating_count ?? null,
            hypes: g.hypes ?? null,
            developer,
            dateLabel,
            byline: byline(developer, dateLabel),
        };
    }));
}

export async function newReleases() {
    const now = unix(Date.now());
    return queryGamesIgdb({
        where: [
            `first_release_date >= ${now - NEW_WINDOW_DAYS * DAY}`,
            `first_release_date <= ${now}`,
            `hypes >= 3`,
        ],
        sort: "hypes desc",
        limit: 12,
    });
}

export async function highlyAnticipated() {
    const now = unix(Date.now());
    return queryGamesIgdb({
        where: [
            `first_release_date > ${now}`,
            `hypes >= 3`
        ],
        sort: "hypes desc",
        limit: 6
    })
}

export async function topCriticsThisYear() {
    const year = new Date().getUTCFullYear();
    return queryGamesIgdb({
        where: [
            `first_release_date >= ${startOfYear(year)}`,
            `first_release_date < ${startOfYear(year + 1)}`,
            `aggregated_rating_count >= 5`,
        ],
        sort: "aggregated_rating desc",
        limit: 5
    })
}