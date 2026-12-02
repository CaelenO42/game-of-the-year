import { Router } from "express";
import { toProfileView } from "../lib/profileView.js";
import { GAME_LIST_VIEWS, getUserActivity, getUserRatingDistribution, isGameListView, listUserGames, listUserGamesPage, type GameListView } from "../db/userGames.js";
import { gameCardView, recentReviewView } from "../lib/gameView.js";
import { listLatestReviews } from "../db/userReviews.js";
import { findUser } from "./helpers.js";
import { normalizePage } from "../lib/page.js";
import { parseSort } from "../lib/listSort.js";
import { serializeSort, toGameListPage } from "../lib/gameListView.js";

export const usersRouter = Router();

const MAX_GAME_PAGES = 1024;
const GAMES_PER_PAGE = 6 * 10;

usersRouter.get('/user/:username', async (req, res) => {
    const profile = await findUser(req, res);
    if (!profile) return;

    if (req.params.username !== profile.username) {
        return res.redirect(301, `/user/${profile.username}`);
    }

    const [activity, distribution, favorites, top, recents, reviews] = await Promise.all([
        getUserActivity(profile.id),
        getUserRatingDistribution(profile.id),
        listUserGames(profile.id, 'favorites', 5),
        listUserGames(profile.id, 'topThisYear', 5),
        listUserGames(profile.id, 'recentlyRated', 10),
        listLatestReviews(5, profile.id)
    ]);

    return res.render('users/profile', {
        profile,
        view: {
            ...toProfileView(activity, distribution),
            favorites: favorites.map(gameCardView),
            top: top.map(gameCardView),
            recents: recents.map(gameCardView),
            reviews: reviews.map(recentReviewView),
        }
    });
});

usersRouter.get('/user/:username/games', async (req, res) => {
    const profile = await findUser(req, res);
    if (!profile) return;

    if (req.params.username !== profile.username) {
        const qs = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
        return res.redirect(301, `/user/${profile.username}/games${qs}`);
    }

    const raw = req.query.view;
    if (raw !== undefined && !isGameListView(raw)) return res.status(404).render('errors/404');
    const view: GameListView = raw ?? 'library';
    const page = normalizePage(req.query.p, MAX_GAME_PAGES);
    const sort = parseSort(req.query.sort, GAME_LIST_VIEWS[view].defaultSort);

    const [{ games, total }, activity] = await Promise.all([
        listUserGamesPage(profile.id, view, sort, GAMES_PER_PAGE, (page - 1) * GAMES_PER_PAGE),
        getUserActivity(profile.id),
    ]);

    if (games.length === 0 && page > 1) {
        return res.redirect(`/user/${profile.username}/games?view=${view}&sort=${serializeSort(sort)}`);
    }

    return res.render('users/game_list', {
        profile,
        games: games.map(gameCardView),
        page,
        totalPages: Math.max(1, Math.ceil(total / GAMES_PER_PAGE)),
        ...toGameListPage(profile.username, view, sort, total, activity),
    });
})