import type { IgdbInvolvedCompany } from '../igdb/types.js';
import { STATUSES, type Status } from '../validation/userGame.js';
import { pool } from './pool.js';

const USER_GAME_COLUMNS = 'user_id, game_id, status, rating, favorited_at, library_added_at, created_at, updated_at';

type ValueColumn = 'status' | 'rating';
type TimestampColumn = 'favorited_at' | 'library_added_at';
type UpdateColumn = ValueColumn | TimestampColumn;

export type UserGameRow = {
    user_id: number,
    game_id: number,
    status: Status | null,
    rating: number | null,
    favorited_at: Date | null,
    library_added_at: Date | null,
    created_at: Date,
    updated_at: Date
}

export type GameStats = {
    average: number | null,
    count: number
}

export type GameActivity = {
    in_library: number,
    favorited: number,
    plan_to_play: number,
    playing: number,
    dropped: number,
    on_hold: number,
    completed: number
}

export type RatingBucket = { bucket: number; count: number; };

export type UserActivity = GameActivity & {
    ratings: number;
    reviews: number;
    mean: number | null;
};

export async function getUserGame(userId: number, gameId: number): Promise<UserGameRow | undefined> {
    const gameRow = await pool.query<UserGameRow>(`
        SELECT ${USER_GAME_COLUMNS}
        FROM user_game
        WHERE user_id = $1
        AND game_id = $2
    `, [userId, gameId]);

    return gameRow.rows[0];
}

export async function getGameStats(gameId: number): Promise<GameStats> {
    const stats = await pool.query<GameStats>(`
        SELECT AVG(rating)::float AS average, COUNT(rating)::int AS count
        FROM user_game
        WHERE game_id = $1
    `, [gameId]);

    return stats.rows[0]!;
}

export async function getGameActivity(gameId: number): Promise<GameActivity> {
    const activity = await pool.query<GameActivity>(`
        SELECT
            COUNT(*) FILTER (WHERE library_added_at IS NOT NULL)::int AS in_library,
            COUNT(*) FILTER (WHERE favorited_at IS NOT NULL)::int     AS favorited,
            COUNT(*) FILTER (WHERE status = 'plan_to_play')::int      AS plan_to_play,
            COUNT(*) FILTER (WHERE status = 'playing')::int           AS playing,
            COUNT(*) FILTER (WHERE status = 'dropped')::int           AS dropped,
            COUNT(*) FILTER (WHERE status = 'on_hold')::int           AS on_hold,
            COUNT(*) FILTER (WHERE status = 'completed')::int         AS completed
        FROM user_game
        WHERE game_id = $1
    `, [gameId])

    return activity.rows[0]!;
}

export async function getUserActivity(userId: number): Promise<UserActivity> {
    const activity = await pool.query<UserActivity>(`
        SELECT
            COUNT(rating)::int                                         AS ratings,
            COUNT(*) FILTER (WHERE favorited_at IS NOT NULL)::int      AS favorited,
            COUNT(*) FILTER (WHERE library_added_at IS NOT NULL)::int  AS in_library,
            COUNT(*) FILTER (WHERE status = 'plan_to_play')::int       AS plan_to_play,
            COUNT(*) FILTER (WHERE status = 'playing')::int            AS playing,
            COUNT(*) FILTER (WHERE status = 'dropped')::int            AS dropped,
            COUNT(*) FILTER (WHERE status = 'on_hold')::int            AS on_hold,
            COUNT(*) FILTER (WHERE status = 'completed')::int          AS completed,
            (SELECT COUNT(*)::int FROM user_review WHERE user_id = $1) AS reviews,
            AVG(rating)::float                                         AS mean
        FROM user_game
        WHERE user_id = $1
    `, [userId])

    return activity.rows[0]!;
}

export async function getRatingDistribution(gameId: number): Promise<RatingBucket[]> {
    const dist = await pool.query<RatingBucket>(`
        SELECT (rating / 10)::int AS bucket, COUNT(*)::int AS count
        FROM user_game
        WHERE game_id = $1 AND rating IS NOT NULL
        GROUP BY 1
    `, [gameId])

    return dist.rows;
}

export async function getUserRatingDistribution(userId: number): Promise<RatingBucket[]> {
    const dist = await pool.query<RatingBucket>(`
        SELECT (rating / 10)::int AS bucket, COUNT(*)::int AS count
        FROM user_game
        WHERE user_id = $1 AND rating IS NOT NULL
        GROUP BY 1
    `, [userId])

    return dist.rows;
}

export async function setStatus(userId: number, gameId: number, status: Status | null): Promise<UserGameRow | undefined> {
    if (status !== null) return upsert('status', userId, gameId, status);
    return remove('status', userId, gameId);
}

export function setRating(userId: number, gameId: number, rating: number | null): Promise<UserGameRow | undefined> {
    if (rating !== null) return upsertRating(userId, gameId, rating);
    return remove('rating', userId, gameId);
}

// Same as upsert('rating', ...), but also stamps rated_at (only a rating change counts, not status/favorite edits).
async function upsertRating(userId: number, gameId: number, rating: number): Promise<UserGameRow> {
    const userGame = await pool.query<UserGameRow>(`
        INSERT INTO user_game (user_id, game_id, rating, rated_at)
        VALUES ($1, $2, $3, NOW())
        ON CONFLICT (user_id, game_id) DO UPDATE
        SET rating = EXCLUDED.rating,
            rated_at = NOW(),
            updated_at = NOW()
        RETURNING ${USER_GAME_COLUMNS}
    `, [userId, gameId, rating]);
    return userGame.rows[0]!;
}

export function setFavorite(userId: number, gameId: number, favorited: boolean): Promise<UserGameRow | undefined> {
    if (favorited) return upsertTimestamp('favorited_at', userId, gameId);
    return remove('favorited_at', userId, gameId);
}

export function setLibrary(userId: number, gameId: number, libraryAdded: boolean): Promise<UserGameRow | undefined> {
    if (libraryAdded) return upsertTimestamp('library_added_at', userId, gameId);
    return remove('library_added_at', userId, gameId);
}

async function upsert(column: ValueColumn, userId: number, gameId: number, value: string | number): Promise<UserGameRow> {
    const userGame = await pool.query<UserGameRow>(`
        INSERT INTO user_game (user_id, game_id, ${column})
        VALUES ($1, $2, $3)
        ON CONFLICT (user_id, game_id) DO UPDATE
        SET ${column} = EXCLUDED.${column},
            updated_at = NOW()
        RETURNING ${USER_GAME_COLUMNS}
    `, [userId, gameId, value]);
    return userGame.rows[0]!;
}

async function upsertTimestamp(column: TimestampColumn, userId: number, gameId: number): Promise<UserGameRow> {
    const userGame = await pool.query<UserGameRow>(`
        INSERT INTO user_game (user_id, game_id, ${column})
        VALUES ($1, $2, NOW())
        ON CONFLICT (user_id, game_id) DO UPDATE
        SET ${column} = COALESCE(user_game.${column}, NOW())
        RETURNING ${USER_GAME_COLUMNS}
    `, [userId, gameId]);
    return userGame.rows[0]!;
}

async function remove(column: UpdateColumn, userId: number, gameId: number): Promise<UserGameRow | undefined> {
    const result = await pool.query<UserGameRow>(`
        DELETE FROM user_game
        WHERE user_id = $1 AND game_id = $2
        AND ${column} IS NOT NULL
        AND num_nonnulls(status, rating, favorited_at, library_added_at) = 1
    `, [userId, gameId]);

    if (result.rowCount === 1) return undefined;

    const userGame = await pool.query<UserGameRow>(`
        UPDATE user_game SET ${column} = NULL, updated_at = NOW()
        WHERE user_id = $1 AND game_id = $2
        RETURNING ${USER_GAME_COLUMNS}
    `, [userId, gameId]);
    return userGame.rows[0];
}

const RATED_THIS_YEAR = `ug.rating IS NOT NULL
    AND g.first_release_date >= date_trunc('year', current_date)::date
    AND g.first_release_date <  (date_trunc('year', current_date) + interval '1 year')::date`;

const LISTS = {
    favorites: { where: "ug.favorited_at IS NOT NULL", order: "ug.favorited_at DESC" },
    recentlyRated: { where: "ug.rating IS NOT NULL", order: "ug.rated_at DESC NULLS LAST" },
    topThisYear: {
        where: RATED_THIS_YEAR,
        order: "ug.rating DESC, ug.updated_at DESC",
    },
} as const;

export type ProfileGame = {
    id: number; name: string; cover_image_id: string | null;
    first_release_date: Date | null;
    involved_companies: IgdbInvolvedCompany[] | null;
    rating: number | null;
    rated_at: Date | null;
    status?: string | null;
};

export async function listUserGames(userId: number, kind: keyof typeof LISTS, limit: number): Promise<ProfileGame[]> {
    const { where, order } = LISTS[kind];
    const result = await pool.query<ProfileGame>(`
        SELECT g.id, g.name, g.cover_image_id, g.first_release_date,
               g.igdb_data->'involved_companies' AS involved_companies,
               ug.rating, ug.rated_at
        FROM user_game ug
        JOIN game g ON g.id = ug.game_id
        WHERE ug.user_id = $1 AND ${where}
        ORDER BY ${order}
        LIMIT $2
    `, [userId, limit]);
    return result.rows;
}

const STATUS_VIEWS = Object.fromEntries(
    STATUSES.map((s) => [s, { where: `ug.status = '${s}'`, defaultSort: "name" }]),
) as Record<(typeof STATUSES)[number], { where: string; defaultSort: string }>;

export const GAME_LIST_VIEWS = {
    favorites: { where: "ug.favorited_at IS NOT NULL", defaultSort: "-favorited" },
    rated:     { where: "ug.rating IS NOT NULL",       defaultSort: "-rated" },
    best:      { where: RATED_THIS_YEAR,               defaultSort: "-rating" },
    library:   { where: "ug.library_added_at IS NOT NULL", defaultSort: "name" },
    ...STATUS_VIEWS,
} as const;
export type GameListView = keyof typeof GAME_LIST_VIEWS;

export function isGameListView(value: unknown): value is GameListView {
    return typeof value === "string" && Object.hasOwn(GAME_LIST_VIEWS, value);
}

const SORT_KEYS = {
    status:    "array_position(ARRAY['playing','completed','on_hold','dropped','plan_to_play'], ug.status)",
    rating:    "ug.rating",
    rated:     "ug.rated_at",
    favorited: "ug.favorited_at",
    added:     "ug.library_added_at",
    name:      "g.name",
    release:   "g.first_release_date",
} as const;
export type SortKey = keyof typeof SORT_KEYS;
export type SortSpec = { key: SortKey; desc: boolean };

export function isSortKey(value: string): value is SortKey {
    return Object.hasOwn(SORT_KEYS, value);
}

export async function listUserGamesPage(
    userId: number, view: GameListView, sort: SortSpec[], limit: number, offset: number,
): Promise<{ games: ProfileGame[]; total: number }> {
    const orderBy = [
        ...sort.map((s) => `${SORT_KEYS[s.key]} ${s.desc ? "DESC" : "ASC"} NULLS LAST`),
        "g.name",
        "g.id",
    ].join(", ");

    const result = await pool.query<ProfileGame & { total: number }>(`
        SELECT g.id, g.name, g.cover_image_id, g.first_release_date,
            g.igdb_data->'involved_companies' AS involved_companies,
            ug.rating, ug.rated_at, ug.status,
            count(*) OVER()::int AS total
        FROM user_game ug
        JOIN game g ON g.id = ug.game_id
        WHERE ug.user_id = $1 AND ${GAME_LIST_VIEWS[view].where}
        ORDER BY ${orderBy}
        LIMIT $2 OFFSET $3
    `, [userId, limit, offset]);

    return { games: result.rows, total: result.rows[0]?.total ?? 0 };
}