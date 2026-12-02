import { queryIgdb } from "./client.js"
import { GAME_FIELDS } from "./games.js";
import { SEARCHABLE_GAME_TYPES, gameTypeClause } from "./gameTypes.js";
import type { IgdbGame } from "./types.js"

export async function searchIgdb(game: string) {
    const escaped = game.replaceAll(/["\\]/g, "\\$&");

    const body: string = `search "${escaped}"; fields ${GAME_FIELDS.join(", ")}; where ${gameTypeClause(SEARCHABLE_GAME_TYPES)}; limit 20;`

    return await queryIgdb<IgdbGame>("games", body);
}
