import type { GameActivity, RatingBucket } from "../db/userGames.js";

export type CommunityView = {
    counts: { label: string; value: number }[];
    statuses: { label: string; value: number, status: string }[];
    buckets: { range: string; low: number; count: number; heightPercent: number; share: number }[];
    totalRatings: number;
    totalStatuses: number;
};

export function toCommunityView(activity: GameActivity, distribution: RatingBucket[]): CommunityView {
    const countByBucket = new Map(distribution.map((d) => [d.bucket, d.count]));
    const counts = Array.from({ length: 11 }, (_, i) => countByBucket.get(i) ?? 0);

    const max = Math.max(...counts);

    const total = counts.reduce((a, b) => a + b, 0);
    const buckets = counts.map((count, i) => ({
        range: i === 10 ? "100" : `${i * 10}-${i * 10 + 9}`,
        low: i * 10,
        count,
        heightPercent: max > 0 ? (count / max) * 100 : 0,
        share: total > 0 ? Math.round((count / total) * 100) : 0,
    }));

    const statuses = [
        { label: "Playing", value: activity.playing, status: "playing" },
        { label: "Completed", value: activity.completed, status: "completed" },
        { label: "On Hold", value: activity.on_hold, status: "on_hold" },
        { label: "Dropped", value: activity.dropped, status: "dropped" },
        { label: "Want to Play", value: activity.plan_to_play, status: "plan_to_play" },
    ];

    return {
        counts: [
            { label: "Favorited", value: activity.favorited },
            { label: "In Library", value: activity.in_library }
        ],
        statuses,
        buckets,
        totalRatings: distribution.reduce((sum, d) => sum + d.count, 0),
        totalStatuses: statuses.reduce((sum, d) => sum + d.value, 0)
    };
}