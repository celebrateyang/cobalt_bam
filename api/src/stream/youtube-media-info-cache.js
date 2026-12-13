// A browser fetches a long YouTube file as hundreds of 8 MB range requests, and each
// request used to send its own HEAD to googlevideo for the same size and type.
// The size of a signed media URL never changes, so the first probe is reused until
// the URL expires. A failed stream drops its entry so the next request probes again.

const MAX_ENTRIES = 500;
const DEFAULT_TTL_MS = 30 * 60 * 1000;
const MAX_TTL_MS = 6 * 60 * 60 * 1000;
const EXPIRY_MARGIN_MS = 60 * 1000;

const entries = new Map();

// Milliseconds a signed googlevideo URL stays usable, from its `expire` parameter.
export const signedUrlTtlMs = (url, now = Date.now()) => {
    let expireSeconds;
    try {
        expireSeconds = Number(new URL(url).searchParams.get("expire"));
    } catch {
        return 0;
    }
    if (!Number.isFinite(expireSeconds) || expireSeconds <= 0) return DEFAULT_TTL_MS;
    return Math.min(MAX_TTL_MS, expireSeconds * 1000 - EXPIRY_MARGIN_MS - now);
};

export const getYoutubeMediaInfo = (url, now = Date.now()) => {
    const entry = entries.get(url);
    if (!entry) return null;
    if (entry.expiresAt <= now) {
        entries.delete(url);
        return null;
    }
    return entry.info;
};

export const setYoutubeMediaInfo = (url, info, now = Date.now()) => {
    if (typeof url !== "string" || !url) return;
    if (typeof info?.finalUrl !== "string" || typeof info.size !== "bigint" || info.size <= 0n) return;
    const ttl = Math.min(signedUrlTtlMs(url, now), signedUrlTtlMs(info.finalUrl, now));
    if (!(ttl > 0)) return;
    entries.delete(url);
    entries.set(url, {
        info: { finalUrl: info.finalUrl, size: info.size, contentType: info.contentType || null },
        expiresAt: now + ttl,
    });
    while (entries.size > MAX_ENTRIES) entries.delete(entries.keys().next().value);
};

export const invalidateYoutubeMediaInfo = (url) => {
    entries.delete(url);
};

export const resetYoutubeMediaInfoCache = () => entries.clear();
