import { Router } from "express"
import { requireAuth } from "../middleware/auth.js";
import { validateRating, validateStatus } from "../validation/userGame.js";
import { getGameActivity, getGameStats, getRatingDistribution, getUserGame, setFavorite, setLibrary, setRating, setStatus } from "../db/userGames.js";
import { publish } from "../realtime/live.js";
import { findGame } from "./helpers.js";
import { toCommunityView } from "../lib/communityView.js";

export const userGamesRouter = Router();


userGamesRouter.get('/game/:id/stats', async (req, res) => {
    const game = await findGame(req, res);
    if (!game) return;

    const stats = await getGameStats(game.id);
    res.render('games/partials/game_stats', { game, stats });
})

userGamesRouter.get('/game/:id/community', async (req, res) => {
    const game = await findGame(req, res);
    if (!game) return;

    const [activity, distribution] = await Promise.all([
        getGameActivity(game.id),
        getRatingDistribution(game.id)
    ])
    res.render('games/partials/community', { game, community: toCommunityView(activity, distribution) });
})

userGamesRouter.get('/game/:id/rating/edit', requireAuth, async (req, res) => {
    if (!req.user) return res.status(401).end();

    const game = await findGame(req, res);
    if (!game) return;
    const userGame = await getUserGame(req.user.id, game.id);
    res.render('games/partials/user_game_rating', {game, userGame, editing: true});
})

userGamesRouter.post('/game/:id/rating', requireAuth, async (req, res) => {
    if (!req.user) return res.status(401).end();

    const game = await findGame(req, res);
    if (!game) return;

    const rating = req.body?.rating;
    const parsed = validateRating(rating);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });
    if (parsed.rating === null) return res.status(400).json({ error: 'Use the DELETE route to remove a rating'});

    const userGame = await setRating(req.user.id, game.id, parsed.rating);
    publish(`game:${game.id}`, 'stats-changed');

    res.set('HX-Trigger', 'stats-changed');
    res.render('games/partials/user_game_rating', {game, userGame});
})

userGamesRouter.delete('/game/:id/rating', requireAuth, async (req, res) => {
    if (!req.user) return res.status(401).end();

    const game = await findGame(req, res);
    if (!game) return;
    const userGame = await setRating(req.user.id, game.id, null);
    publish(`game:${game.id}`, 'stats-changed');

    res.set('HX-Trigger', 'stats-changed');
    res.render('games/partials/user_game_rating', {game, userGame});
})

userGamesRouter.post('/game/:id/favorite', requireAuth, async (req, res) => {
    if (!req.user) return res.status(401).end();

    const game = await findGame(req, res);
    if (!game) return;

    const favorite = req.body?.favorite;
    if (favorite !== 'true' && favorite !== 'false') return res.status(400).json({ error: 'favorite must be a boolean'});
    const favBool = favorite === 'true';

    const userGame = await setFavorite(req.user.id, game.id, favBool);
    publish(`game:${game.id}`, 'stats-changed');

    res.set('HX-Trigger', 'stats-changed');
    res.render('games/partials/user_game_collection', {game, userGame});
})

userGamesRouter.post('/game/:id/library', requireAuth, async (req, res) => {
    if (!req.user) return res.status(401).end();

    const game = await findGame(req, res);
    if (!game) return;

    const library = req.body?.library;
    if (library !== 'true' && library !== 'false') return res.status(400).json({ error: 'library must be a boolean'});
    const libBool = library === 'true';

    const userGame = await setLibrary(req.user.id, game.id, libBool);
    publish(`game:${game.id}`, 'stats-changed');

    res.set('HX-Trigger', 'stats-changed');
    res.render('games/partials/user_game_collection', {game, userGame});
})

userGamesRouter.post('/game/:id/status', requireAuth, async (req, res) => {
    if (!req.user) return res.status(401).end();

    const game = await findGame(req, res);
    if (!game) return;

    const status = req.body?.status;
    const parsed = validateStatus(status);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });

    const userGame = await setStatus(req.user.id, game.id, parsed.status);
    publish(`game:${game.id}`, 'stats-changed');

    res.set('HX-Trigger', 'stats-changed');
    res.render('games/partials/user_game_rating', {game, userGame});
})

