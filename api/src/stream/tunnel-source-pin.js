// A browser downloads one file as many separate /tunnel range requests, and each
// request rebuilds its internal stream. The candidate URLs of most services are
// different encodings (different sizes), so every later range must come from the
// file that answered the first one. That choice is remembered here, keyed by the
// URL stored in the tunnel. On 2026-12-28 Douyin downloads picked a random
// candidate per range and restarted from byte 0 up to 146 times.

const MAX_ENTRIES = 1000;
const TTL_MS = 4 * 60 * 60 * 1000;

const entries = new Map();

export const getSourcePin = (originUrl, now = Date.now()) => {
    const entry = entries.get(originUrl);
    if (!entry) return null;
    if (entry.expiresAt <= now) {
        entries.delete(originUrl);
        return null;
    }
    return entry;
};

// `total` is the whole file size as a bigint, or 0n when the source hides it.
export const setSourcePin = (originUrl, { url, total }, now = Date.now()) => {
    entries.delete(originUrl);
    entries.set(originUrl, { url, total, expiresAt: now + TTL_MS });
    while (entries.size > MAX_ENTRIES) entries.delete(entries.keys().next().value);
};

export const resetSourcePins = () => entries.clear();
