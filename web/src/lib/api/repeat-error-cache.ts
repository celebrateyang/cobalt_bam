import type { CobaltErrorResponse } from "$lib/types/api";

export const POINTS_ERROR_TTL_MS = 10 * 60 * 1000;
export const CONTENT_ERROR_TTL_MS = 5 * 60 * 1000;

const POINTS_INSUFFICIENT = "error.api.points.insufficient";

// Errors that a repeat request for the same link cannot fix within minutes.
// Live streams are rechecked after the short TTL because they eventually end.
// too_long is left out: its dialog offers clipping, and the limit can change
// with the account's plan.
export const CACHED_CONTENT_ERRORS = new Set([
    "error.api.content.video.live",
    "error.api.content.video.unavailable",
    "error.api.content.video.private",
    "error.api.content.video.age",
    "error.api.content.video.members",
    "error.api.content.video.region",
    "error.api.content.post.unavailable",
    "error.api.content.post.private",
    "error.api.content.post.age",
    "error.api.youtube.link.unsupported",
]);

type Entry = {
    code: string,
    context?: CobaltErrorResponse["error"]["context"],
    at: number,
};

const keyFor = (url: string) => url.trim();

// Remembers recent errors per link so repeated clicks are answered locally
// instead of running the extraction on every upstream again.
export const createRepeatErrorCache = (now: () => number = Date.now) => {
    const entries = new Map<string, Entry>();

    const remember = (url: string | undefined, response: CobaltErrorResponse) => {
        if (!url) return;
        const { code, context } = response.error;
        if (code !== POINTS_INSUFFICIENT && !CACHED_CONTENT_ERRORS.has(code)) return;
        if (code === POINTS_INSUFFICIENT && !Number.isFinite(Number(context?.required))) return;
        entries.set(keyFor(url), { code, context, at: now() });
    };

    // points is the balance just fetched for this click; null when unknown.
    const lookup = (
        url: string | undefined,
        points: number | null,
        membershipActive: boolean,
    ): CobaltErrorResponse | null => {
        if (!url) return null;
        const key = keyFor(url);
        const entry = entries.get(key);
        if (!entry) return null;

        if (entry.code === POINTS_INSUFFICIENT) {
            const required = Number(entry.context?.required);
            const stillShort = points !== null && Number.isFinite(points)
                && points < required && !membershipActive;
            if (now() - entry.at > POINTS_ERROR_TTL_MS || !stillShort) {
                entries.delete(key);
                return null;
            }
            return {
                status: "error",
                error: { code: entry.code, context: { ...entry.context, current: points, required } },
            } as CobaltErrorResponse;
        }

        if (now() - entry.at > CONTENT_ERROR_TTL_MS) {
            entries.delete(key);
            return null;
        }
        return { status: "error", error: { code: entry.code, context: entry.context } } as CobaltErrorResponse;
    };

    return { remember, lookup };
};

export const repeatErrorCache = createRepeatErrorCache();
