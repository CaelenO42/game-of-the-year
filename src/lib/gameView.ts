import type { GameDetail, GameSearchResult } from "../db/games.js";
import type { RecentReview } from "../db/userReviews.js";
import type { IgdbGame, IgdbInvolvedCompany } from "../igdb/types.js";
import { releaseLabel } from "./date.js";

export type GameView = GameDetail & {
    artwork: string | undefined;
    developers: string[];
    publishers: string[];
    links: WebsiteLink[];
    similar: SimilarGameView[];
};

export type WebsiteLink = { url: string; label: string; icon: string; trusted: boolean };

export function toGameView(game: GameDetail): GameView {
    return {
        ...game,
        artwork: pickArtwork(game),
        developers: companiesWith(game, "developer"),
        publishers: companiesWith(game, "publisher"),
        links: websiteLinks(game),
        platforms: platformIcons(game),
        similar: similarGames(game)
    };
}

const WANTED_TYPES = [1, 2, 4, 3];

export function pickArtwork(game: { id: number; igdb_data: IgdbGame }): string | undefined {
    const ids = (game.igdb_data.artworks ?? [])
        .filter(a => a.image_type !== undefined && WANTED_TYPES.includes(a.image_type))
        .map(a => a.image_id);
    return ids.length ? ids[game.id % ids.length] : undefined;
}

type CompanyRole = "developer" | "publisher" | "porting" | "supporting";

// Accepts a full IgdbGame, or just the companies fragment from a SQL query (which may be null or missing).
type HasCompanies = { igdb_data: { involved_companies?: IgdbInvolvedCompany[] | null | undefined } };

export function companiesWith(game: HasCompanies, role: CompanyRole): string[] {
    return (game.igdb_data.involved_companies ?? [])
        .filter(c => c[role])
        .map(c => c.company.name);
}

const WEBSITE_ICONS: Record<string, string> = {
    "Official Website":   "fa-solid fa-globe",
    "Community Wiki":     "fa-solid fa-book",
    "Wikipedia":          "fa-brands fa-wikipedia-w",
    "Facebook":           "fa-brands fa-facebook",
    "Twitter":            "fa-brands fa-x-twitter",
    "Twitch":             "fa-brands fa-twitch",
    "Instagram":          "fa-brands fa-instagram",
    "YouTube":            "fa-brands fa-youtube",
    "App Store (iPhone)": "fa-brands fa-apple",
    "App Store (iPad)":   "fa-brands fa-apple",
    "Google Play":        "fa-brands fa-google-play",
    "Steam":              "fa-brands fa-steam",
    "Subreddit":          "fa-brands fa-reddit",
    "Itch":               "fa-brands fa-itch-io",
    "Epic":               "fa-brands fa-epic-games",
    "Discord":            "fa-brands fa-discord",
    "Bluesky":            "fa-brands fa-bluesky",
    "Xbox":               "fa-brands fa-xbox",
    "Playstation":        "fa-brands fa-playstation",
    "Nintendo":           "fa-brands fa-nintendo-switch",
    "Meta":               "fa-brands fa-meta",
};
const FALLBACK_ICON = "fa-solid fa-link";

export function websiteLinks(game: { igdb_data: IgdbGame }): WebsiteLink[] {
    return (game.igdb_data.websites ?? [])
        .filter(w => w.url.startsWith("https://") || w.url.startsWith("http://"))
        .map(w => ({
            url: w.url,
            label: w.type.type,
            icon: WEBSITE_ICONS[w.type.type] ?? FALLBACK_ICON,
            trusted: w.trusted,
        }));
}

const PLATFORM_ICONS: Record<string, string> = {
    // computers and operating systems
    "win":       "fa-brands fa-windows",
    "mac":       "fa-brands fa-apple",
    "linux":     "fa-brands fa-ubuntu",
    "ios":       "fa-brands fa-apple",
    "android":   "fa-brands fa-android",
    "browser":   "fa-solid fa-globe",
    // PlayStation
    "ps": "fa-brands fa-playstation", "ps2": "fa-brands fa-playstation", "ps3": "fa-brands fa-playstation",
    "ps4--1": "fa-brands fa-playstation", "ps5": "fa-brands fa-playstation",
    "psp": "fa-brands fa-playstation", "psvr": "fa-brands fa-playstation",
    // Xbox
    "xbox360": "fa-brands fa-xbox", "xboxone": "fa-brands fa-xbox", "series-x-s": "fa-brands fa-xbox",
    // Nintendo (Font Awesome only has a Switch logo)
    "switch": "fa-brands fa-nintendo-switch", "switch-2": "fa-brands fa-nintendo-switch",
};

const PLATFORM_TYPE_ICONS: Record<string, string> = {
    "Console":          "fa-solid fa-gamepad",
    "Portable_console": "fa-solid fa-gamepad",
    "Computer":         "fa-solid fa-computer",
    "Operating_system": "fa-solid fa-desktop",
    "Arcade":           "fa-solid fa-ghost",
};
const FALLBACK_PLATFORM_ICON = "fa-solid fa-gamepad";

export type PlatformView = { name: string; abbreviation: string | null; slug: string; icon: string };

export function platformIcons(game: Pick<GameDetail, "platforms">): PlatformView[] {
    return game.platforms.map(p => ({
        ...p,
        icon: PLATFORM_ICONS[p.slug] ?? FALLBACK_PLATFORM_ICON,
    }));
}

export type SimilarGameView = { name: string; href: string; coverUrl: string; year: number | null };
const WANTED_GAME_TYPES = [0,8,9];

export function similarGames(game: { igdb_data: IgdbGame }): SimilarGameView[] {
    return (game.igdb_data.similar_games ?? [])
        .filter((g) => g.game_type !== undefined && WANTED_GAME_TYPES.includes(g.game_type))
        .sort((a, b) => (b.total_rating_count ?? 0) - (a.total_rating_count ?? 0))
        .flatMap(g => g.cover ? [{
            name: g.name,
            href: `/igdb/${g.id}`,
            coverUrl: `https://images.igdb.com/igdb/image/upload/t_cover_big/${g.cover.image_id}.webp`,
            year: g.first_release_date ? new Date(g.first_release_date * 1000).getUTCFullYear() : null,
        }] : []);
}

export function byline(developer: string | null | undefined, dateLabel: string | null | undefined): string {
    return [developer, dateLabel].filter(Boolean).join(" • ");
}

type CardSource = {
    id: number;
    name: string;
    cover_image_id: string | null;
    first_release_date: Date | null;
    involved_companies: IgdbInvolvedCompany[] | null;
    rated_at?: Date | null;      // only the profile lists carry this
};

export function gameCardView<T extends CardSource>(g: T) {
    const developer = companiesWith({ igdb_data: { involved_companies: g.involved_companies } }, "developer")[0] ?? null;
    const dateLabel = releaseLabel(g.first_release_date);
    return {
        ...g,
        coverImageId: g.cover_image_id,
        developer,
        dateLabel,
        byline: byline(developer, dateLabel),
        // "Oct 20" this year, "Oct 20, 2022" before that (rated_at is an instant, so local time like the other labels)
        ratedLabel: releaseLabel(g.rated_at),
    };
}

export function recentReviewView(r: RecentReview) {
    const developer = companiesWith({ igdb_data: { involved_companies: r.game_involved_companies } }, "developer")[0] ?? null;
    const dateLabel = releaseLabel(r.game_release_date);

    return { ...r, developer, dateLabel, byline: byline(developer, dateLabel) };
}