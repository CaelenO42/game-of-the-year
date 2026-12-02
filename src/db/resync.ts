import consola from "consola";
import { pool } from "./pool.js";
import { saveGame } from "./games.js";
import { getGamesIgdb } from "../igdb/games.js";

const BATCH_SIZE = 100;
const DELAY_MS = 300; // keeps us under IGDB's 4 requests per second
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

function chunk<T>(items: T[], size: number): T[][] {
    const out: T[][] = [];
    for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
    return out;
}

try {
    const result = await pool.query<{ igdb_id: number }>(`
        SELECT igdb_id
        FROM game
        ORDER BY id
    `);
    const ids = result.rows.map(row => row.igdb_id);
    const batches = chunk(ids, BATCH_SIZE);

    consola.info(`Resyncing ${ids.length} games in ${batches.length} batches`);

    let saved = 0;
    let missing = 0; // ids IGDB did not return
    let failedBatches = 0;

    for (const [n, batch] of batches.entries()) {
        const started = Date.now();

        try {
            const games = await getGamesIgdb(batch);
            await Promise.all(games.map(game => saveGame(game)));

            saved += games.length;
            missing += batch.length - games.length;
            consola.info(`Batch ${n + 1}/${batches.length}: saved ${games.length} of ${batch.length}`);
        } catch (err) {
            failedBatches++;
            consola.error(`Batch ${n + 1}/${batches.length} failed:`, err);
        }

        const elapsed = Date.now() - started;
        if (elapsed < DELAY_MS) await sleep(DELAY_MS - elapsed);
    }

    consola.success(`Done: ${saved} saved, ${missing} not returned by IGDB, ${failedBatches} failed batches`);
    if (failedBatches > 0) process.exitCode = 1;
} finally {
    await pool.end();
}
