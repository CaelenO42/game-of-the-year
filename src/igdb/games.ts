import { queryIgdb } from "./client.js";
import { MAIN_GAME_TYPES, SEARCHABLE_GAME_TYPES, gameTypeClause } from "./gameTypes.js";
import type { IgdbGame } from "./types.js";

export const GAME_FIELDS = [
    "id",
    "name",
    "summary",
    "updated_at",
    "cover.image_id",

    // artworks
    "artworks.image_id",
    "artworks.image_type",

    // ratings
    "age_ratings.rating_category.rating",
    "age_ratings.organization.name",
    "aggregated_rating",
    "aggregated_rating_count",
    "total_rating_count",
    "hypes",

    // release
    "first_release_date",
    "release_dates.date",
    "release_dates.date_format",
    "release_dates.platform",
    "release_dates.release_region.region",

    // franchises and engines
    "franchises.name",
    "franchises.slug",
    "game_engines.description",
    "game_engines.name",
    "game_engines.slug",
    "game_engines.id",

    // genres and platforms
    "genres.id",
    "platforms.id",
    // "platforms.abbreviation",
    // "platforms.name",
    // "platforms.platform_logo.image_id",
    // "platforms.platform_type.name",

    // companies
    "involved_companies.company.name",
    "involved_companies.developer",
    "involved_companies.porting",
    "involved_companies.publisher",
    "involved_companies.supporting",

    // related and external
    "similar_games.id",
    "similar_games.name",
    "similar_games.cover.image_id",
    "similar_games.first_release_date",
    "similar_games.aggregated_rating",
    "similar_games.total_rating_count",
    "similar_games.game_type",
    "websites.url",
    "websites.trusted",
    "websites.type.type",
    "external_games.uid",
    "external_games.external_game_source.name",
];

// Look-up by id (resync, "similar game" click-through, imports): allows the wider set of types.
export function getGamesIgdb(ids: number[]) {
    if (ids.length === 0) return Promise.resolve([]);
    return queryGamesIgdb({ where: [`id = (${ids.join(", ")})`], limit: ids.length, types: SEARCHABLE_GAME_TYPES });
}

// `types` defaults to the tight list, which is what the curated home-page lists want.
type GameQuery = { where?: string[]; sort?: string; limit: number; types?: readonly number[] };

export async function queryGamesIgdb({ where = [], sort, limit, types = MAIN_GAME_TYPES }: GameQuery): Promise<IgdbGame[]> {
    const clauses = [gameTypeClause(types), "cover != null", ...where];
    const body = `fields ${GAME_FIELDS.join(", ")}; where ${clauses.join(" & ")};`
        + (sort ? ` sort ${sort};` : "")
        + ` limit ${limit};`;
    return queryIgdb<IgdbGame>("games", body);
}