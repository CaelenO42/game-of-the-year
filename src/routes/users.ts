import { Router } from "express";
import { getUserByUsername } from "../db/users.js";
import { toProfileView } from "../lib/profileView.js";
import { getUserActivity, getUserRatingDistribution, listUserGames } from "../db/userGames.js";
import { gameCardView, recentReviewView } from "../lib/gameView.js";
import { listLatestReviews } from "../db/userReviews.js";

export const usersRouter = Router();

usersRouter.get('/user/:username', async (req, res) => {
    const profile = await getUserByUsername(req.params.username);
    if (!profile) return res.status(404).render('errors/404');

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