import { Router } from "express";
import { getGame, getGameByIgdbId, saveGame } from "../db/games.js";
import { getSteamData } from "../services/steamData.js";
import { slugify } from "../lib/slug.js";
import consola from "consola";
import { getTwitchData } from "../services/twitchData.js";
import { PAGE_SIZE, searchWithFallback } from "../services/gameSearch.js";
import { getGameActivity, getGameStats, getRatingDistribution, getUserGame } from "../db/userGames.js";
import { normalizePage, pageWindow } from "../lib/page.js";
import { findGameFromSlug } from "./helpers.js";
import { fetchLatestReviews } from "../services/reviews.js";
import { getUserReview } from "../db/userReviews.js";
import { gameCardView, toGameView } from "../lib/gameView.js";
import { toSteamView } from "../lib/steamView.js";
import { toCommunityView } from "../lib/communityView.js";
import { getGamesIgdb } from "../igdb/games.js";

export const gamesRouter = Router();

const MAX_PAGE = 500;

gamesRouter.get('/game/:idslug', async (req, res) => {
    const game = await findGameFromSlug(req, res);
    if (!game) return;

    const path = `/game/${game.id}-${slugify(game.name)}`;
    if (req.path !== path) return res.redirect(301, path);

    const [steam, twitch, stats, reviews, userGame, userReview, activity, distribution] = await Promise.all([
        getSteamData(game.id).catch((err) => {
            consola.error(`Steam data failed for game ${game.id}:`, err);
            return null;
        }),
        getTwitchData(game.id),
        getGameStats(game.id),
        fetchLatestReviews(game.id),
        (req.user) ? getUserGame(req.user.id, game.id) : undefined,
        (req.user) ? getUserReview(req.user.id, game.id) : undefined,
        getGameActivity(game.id),
        getRatingDistribution(game.id)
    ])

    return res.render('games/game', { game: toGameView(game), steam: toSteamView(steam), community: toCommunityView(activity, distribution), twitch, stats, reviews: reviews.reviews, totalReviews: reviews.total, userGame, userReview, host: req.hostname });
});

gamesRouter.get('/igdb/:igdbId', async (req, res) => {
    const id = Number(req.params.igdbId);
    if (!Number.isInteger(id) || id <= 0) return res.status(404).render('errors/404');
    const game = await getGameByIgdbId(id);
    if (!game) {
        const igdbGame = await getGamesIgdb([id]);
        if (igdbGame[0]) {
            const gameId = await saveGame(igdbGame[0]);
            return res.redirect(302, `/game/${gameId}-${slugify(igdbGame[0].name)}`);
        }
        return res.status(404).render('errors/404');
    }
    return res.redirect(302, `/game/${game.id}-${slugify(game.name)}`);
})

gamesRouter.get('/search', async (req, res) => {
    const query = req.query.q;
    const page = normalizePage(req.query.p, MAX_PAGE);
    if (typeof query !== 'string' || query.length === 0) return res.redirect('/');

    const { results, total } = await searchWithFallback(query, page);
    const cards = results.map(gameCardView);
    if (results.length === 0 && page > 1) return res.redirect(`/search?q=${encodeURIComponent(query)}`);
    return res.render('games/search', { 
        cards, total, page, query, 
        totalPages: Math.ceil(total / PAGE_SIZE)
    });
});