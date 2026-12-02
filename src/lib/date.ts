const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year',   365 * 24 * 3600],
    ['month',   30 * 24 * 3600],
    ['week',     7 * 24 * 3600],
    ['day',          24 * 3600],
    ['hour',              3600],
    ['minute',              60],
];

export function timeAgo(date: Date, now = new Date()): string {
    const seconds = Math.trunc((now.getTime() - date.getTime()) / 1000);
    if (seconds < 60) return 'just now';

    const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
    for (const [unit, size] of UNITS) {
        if (seconds >= size) return rtf.format(-Math.trunc(seconds / size), unit);
    }
    return 'just now';
}

export function releaseLabel(
    date: Date | null | undefined,
    { utc = false, now = new Date() }: { utc?: boolean; now?: Date } = {},
): string | null {
    if (!date) return null;

    const year = utc ? date.getUTCFullYear() : date.getFullYear();
    const month = utc ? date.getUTCMonth() : date.getMonth();
    const day = utc ? date.getUTCDate() : date.getDate();
    const thisYear = utc ? now.getUTCFullYear() : now.getFullYear();

    if (month === 11 && day === 31 && date > now) return String(year);

    return new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        year: year === thisYear ? undefined : 'numeric',
        timeZone: utc ? 'UTC' : undefined,
    }).format(date);
}

const ORDINAL_RULES = new Intl.PluralRules('en-US', { type: 'ordinal' });
const ORDINAL_SUFFIX: Record<string, string> = { one: 'st', two: 'nd', few: 'rd', other: 'th' };
const DATE_PARTS = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

export function ordinalDate(date: Date): string {
    const parts = Object.fromEntries(DATE_PARTS.formatToParts(date).map(p => [p.type, p.value]));
    const day = Number(parts.day);
    return `${parts.month} ${day}${ORDINAL_SUFFIX[ORDINAL_RULES.select(day)]}, ${parts.year}`;
}
