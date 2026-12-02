import { Router } from "express"
import { getHomeLists } from "../services/homeLists.js";
import { listLatestReviews } from "../db/userReviews.js";
import { recentReviewView } from "../lib/gameView.js";

export const homeRouter = Router();

homeRouter.get('/', async (req, res) => {
    const [lists, reviews] = await Promise.all([
        getHomeLists(),
        listLatestReviews().then((rows) => rows.map(recentReviewView))
    ]);
    res.render('home', { lists, reviews });
});