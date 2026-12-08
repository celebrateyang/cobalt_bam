// Browser merges of very large files are the least reliable YouTube path:
// every stall, storage limit or tab interruption affects more bytes. When the
// user did not pick a quality, keep the estimated merge near this size.
export const YOUTUBE_AUTO_QUALITY_MAX_BYTES = 1.5 * 1024 * 1024 * 1024;
export const YOUTUBE_AUTO_QUALITY_TARGET = 720;
// A phone may send its own, lower limit. When 720p is still more than twice
// that limit, 360p is selected instead; it is usually one progressive MP4
// that the phone saves without a browser merge.
export const YOUTUBE_AUTO_QUALITY_MIN_CLIENT_BYTES = 50 * 1024 * 1024;
export const YOUTUBE_AUTO_QUALITY_LOW_TARGET = 360;
export const YOUTUBE_AUTO_QUALITY_LOW_TIER_FACTOR = 2;

const isPositiveInteger = (value) => Number.isSafeInteger(value) && value > 0;

export const resolveAutoQualityMaxBytes = (clientMaxBytes) => isPositiveInteger(clientMaxBytes)
    ? Math.min(YOUTUBE_AUTO_QUALITY_MAX_BYTES, Math.max(YOUTUBE_AUTO_QUALITY_MIN_CLIENT_BYTES, clientMaxBytes))
    : YOUTUBE_AUTO_QUALITY_MAX_BYTES;

const normalizeAlternative = (value) => value && typeof value === "object"
    && isPositiveInteger(value.height) && isPositiveInteger(value.estimatedSizeBytes)
    ? { height: value.height, estimatedSizeBytes: value.estimatedSizeBytes }
    : null;

// Returns the response-safe auto quality object, or null when it is invalid.
export const normalizeYoutubeAutoQuality = (value) => {
    if (!value || typeof value !== "object"
        || !isPositiveInteger(value.fromHeight) || !isPositiveInteger(value.toHeight)
        || value.toHeight >= value.fromHeight
        || !isPositiveInteger(value.fromEstimatedSizeBytes)) return null;
    const alternatives = Array.isArray(value.alternatives)
        ? value.alternatives.map(normalizeAlternative)
            .filter((item) => item && item.height > value.toHeight && item.height < value.fromHeight)
            .slice(0, 3)
        : [];
    return {
        fromHeight: value.fromHeight,
        toHeight: value.toHeight,
        fromEstimatedSizeBytes: value.fromEstimatedSizeBytes,
        ...(isPositiveInteger(value.toEstimatedSizeBytes) ? { toEstimatedSizeBytes: value.toEstimatedSizeBytes } : {}),
        ...(alternatives.length ? { alternatives } : {}),
    };
};

export const isYoutubeAutoQuality = (value) => normalizeYoutubeAutoQuality(value) !== null;

// Returns true only for a known estimate above the limit at a height that a
// lower selection can actually reduce.
export const shouldLowerYoutubeQuality = ({ autoQuality, estimatedSizeBytes, height, maxBytes = YOUTUBE_AUTO_QUALITY_MAX_BYTES }) =>
    autoQuality === true
    && isPositiveInteger(estimatedSizeBytes)
    && estimatedSizeBytes > maxBytes
    && isPositiveInteger(height)
    && height > YOUTUBE_AUTO_QUALITY_TARGET;

// The 360p tier exists only for a client-supplied (phone) limit.
export const shouldUseLowYoutubeTier = ({ clientMaxBytes, estimatedSizeBytes }) =>
    isPositiveInteger(clientMaxBytes)
    && isPositiveInteger(estimatedSizeBytes)
    && estimatedSizeBytes > resolveAutoQualityMaxBytes(clientMaxBytes) * YOUTUBE_AUTO_QUALITY_LOW_TIER_FACTOR;
