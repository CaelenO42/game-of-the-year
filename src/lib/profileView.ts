import type { GameListView, RatingBucket, UserActivity } from "../db/userGames.js";
import { toCommunityView, type CommunityView } from "./communityView.js";

export type ProfileView = {
    stats: { label: string; value: number; view?: GameListView }[];
    community: CommunityView;
    year: number;
};

export function toProfileView(activity: UserActivity, distribution: RatingBucket[]): ProfileView {
    const mean = activity.mean === null ? null : Math.round(activity.mean * 10) / 10;

    return {
        year: new Date().getUTCFullYear(),
        stats: [
            { label: "Ratings", value: activity.ratings, view: "rated" },
            { label: "Reviews", value: activity.reviews },
            { label: "Favorites", value: activity.favorited, view: "favorites" },
            { label: "In Library", value: activity.in_library, view: "library" },
        ],
        community: {
            ...toCommunityView(activity, distribution),
            counts: mean === null ? [] : [{ label: "Mean Score", value: mean }],
        },
    };
}