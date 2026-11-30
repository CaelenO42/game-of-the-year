import cookieParser from 'cookie-parser';
import express, { type Express, type Request, type Response, type NextFunction } from 'express';
import nunjucks from 'nunjucks';
import { enforceOnboarding, loadUser } from './middleware/auth.js';
import consola from 'consola';
import { ordinalDate, timeAgo } from './lib/date.js';
import { authRouter } from './routes/auth.js';
import { homeRouter } from './routes/home.js';
import { gamesRouter } from './routes/games.js';
import { usersRouter } from './routes/users.js';
import path from 'node:path';
import { userGamesRouter } from './routes/userGames.js';
import { STATUSES } from './validation/userGame.js';
import { adminRouter } from './routes/admin.js';
import { ROLES } from './validation/roles.js';
import { reviewsRouter } from './routes/reviews.js';
import { REVIEW_MAX_LENGTH } from './validation/review.js';
import { slugify } from './lib/slug.js';
import { liveRouter } from './routes/live.js';
import { apiKeyRouter } from './routes/apiKeys.js';
import { apiV1Router } from './routes/api.js';
import { pageWindow } from './lib/page.js';

export function createApp(): Express {
    const app = express();

    // ┌───────────────────────┐
    // │     Nunjucks Init     │
    // └───────────────────────┘
    const njk = nunjucks.configure(path.join(import.meta.dirname, '../views'), {
        autoescape: true,
        express: app,
        noCache: process.env.NODE_ENV !== 'production'
    });
    njk.addFilter('timeAgo', (d: Date) => timeAgo(d, new Date()));
    njk.addFilter('fullDate', (d: Date) => new Intl.DateTimeFormat('en-US', {dateStyle: 'long'}).format(d));
    njk.addFilter('ordinalDate', ordinalDate);
    njk.addFilter('number', (n: number | null | undefined) => n == null ? '' : n.toLocaleString('en-US'));
    njk.addFilter('slugify', slugify);
    njk.addGlobal('STATUSES', STATUSES);
    njk.addGlobal('ROLES', ROLES);
    njk.addGlobal('REVIEW_MAX_LENGTH', REVIEW_MAX_LENGTH);
    njk.addGlobal('pageWindow', pageWindow)
    app.set("view engine", "njk");

    // ┌───────────────────────┐
    // │      Health Check     │
    // └───────────────────────┘
    app.get('/healthz', (req, res) => res.status(200).send('ok'));

    // ┌───────────────────────┐
    // │          API          │
    // └───────────────────────┘
    app.use('/api/v1', apiV1Router); // Define API route before cookie / user / onboarding middleware can take effect
    // ┌───────────────────────┐
    // │       Middleware      │
    // └───────────────────────┘
    app.use(express.json());
    app.use(express.static(path.join(import.meta.dirname, '../public')));
    app.use(cookieParser());
    app.use(express.urlencoded({ extended: false }))

    app.use(loadUser);
    app.use(enforceOnboarding);

    // ┌───────────────────────┐
    // │        Routers        │
    // └───────────────────────┘
    app.use(homeRouter);
    app.use(authRouter);
    app.use(gamesRouter);
    app.use(usersRouter);
    app.use(userGamesRouter);
    app.use(adminRouter);
    app.use(reviewsRouter);
    app.use(liveRouter);
    app.use(apiKeyRouter);
    // ┌───────────────────────┐
    // │      Error Routes     │
    // └───────────────────────┘
    app.use((req, res) => {
        res.status(404).render('errors/404');
    });

    // 500 Error catch all
    app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
        consola.error(err);
        if (res.headersSent) return next(err);
        res.status(500).render('errors/500'); 
    });

    return app;
}