// Videos longer than this can be offered as one-hour episodes or a custom clip.
export const YOUTUBE_LONG_VIDEO_SECONDS = 60 * 60;
// Clips are cut from sources up to this length. DURATION_LIMIT still bounds one
// clip and every complete download.
export const YOUTUBE_CLIP_SOURCE_LIMIT_SECONDS = 10 * 60 * 60;

// Validate against metadata obtained by the extractor, not client-provided duration.
export const validateYoutubeClipRange = (range, sourceDuration, durationLimit) => {
    if (!range || typeof range !== "object" || Array.isArray(range)) return null;
    const { start, end } = range;
    if (![start, end, sourceDuration, durationLimit].every(Number.isFinite)
        || !Number.isSafeInteger(start) || !Number.isSafeInteger(end)
        || sourceDuration <= 0 || durationLimit <= 0
        || start < 0 || end <= start || end > sourceDuration
        || end - start > durationLimit) {
        return null;
    }
    return { start, end, duration: end - start };
};
