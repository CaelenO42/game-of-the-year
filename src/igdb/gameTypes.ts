// IGDB game_type ids (from the `game_types` endpoint).
// 0 Main Game, 1 DLC, 2 Expansion, 3 Bundle, 4 Standalone Expansion, 5 Mod, 6 Episode,
// 7 Season, 8 Remake, 9 Remaster, 10 Expanded Game, 11 Port, 12 Fork, 13 Pack / Addon, 14 Update

// Curated lists (home page, similar games): keep these tight so editions and bundles don't crowd them.
export const MAIN_GAME_TYPES = [0, 8, 9] as const;

// Search, resync and look-up by id: also allow bundles (e.g. Halo: The Master Chief Collection)
// and expanded games (e.g. "Panoramic Edition" re-releases), since people own and search for those.
export const SEARCHABLE_GAME_TYPES = [0, 3, 8, 9, 10] as const;

export const gameTypeClause = (types: readonly number[]) => `game_type = (${types.join(", ")})`;
