import { signedUrlTtlMs } from "./youtube-media-info-cache.js";

// A browser fetches each YouTube track as many separate /tunnel range requests,
// and every request rebuilds its internal stream from the URL stored at
// extraction time. A URL refreshed after a 403 used to be forgotten when that
// request ended, so each later chunk started from the stale URL again and ran
// yt-dlp once more (2026-12-12 on api7: 1041 extractions for one 4K download,
// about 4 s before every 8 MB chunk). The newest refreshed URL is kept here,
// keyed by the stored URL, until it expires.

const MAX_ENTRIES = 500;
// A request that hits 403 shortly after another request refreshed the same
// track first tries that refreshed URL instead of running yt-dlp again.
export const YOUTUBE_REFRESH_REUSE_MS = 30 * 1000;

const entries = new Map();

export const getRefreshedYoutubeUrl = (originUrl, now = Date.now()) => {
    const entry = entries.get(originUrl);
    if (!entry) return null;
    if (entry.expiresAt <= now) {
        entries.delete(originUrl);
        return null;
    }
    return entry;
};

export const recordRefreshedYoutubeUrl = (originUrl, url, candidates, now = Date.now()) => {
    if (typeof originUrl !== "string" || !originUrl || typeof url !== "string" || !url) return;
    if (url === originUrl) {
        entries.delete(originUrl);
        return;
    }
    const ttl = signedUrlTtlMs(url, now);
    if (!(ttl > 0)) return;
    const previous = entries.get(originUrl);
    entries.delete(originUrl);
    entries.set(originUrl, {
        url,
        candidates: Array.isArray(candidates) && candidates.length > 1 ? candidates : undefined,
        refreshedAt: now,
        expiresAt: now + ttl,
        refreshCount: (previous?.refreshCount || 0) + 1,
    });
    while (entries.size > MAX_ENTRIES) entries.delete(entries.keys().next().value);
};

export const resetYoutubeUrlRefreshCache = () => entries.clear();
