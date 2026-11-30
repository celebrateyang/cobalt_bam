// Browser merges of very large files are the least reliable YouTube path:
// every stall, storage limit or tab interruption affects more bytes. When the
// user did not pick a quality, keep the estimated merge near this size.
export const YOUTUBE_AUTO_QUALITY_MAX_BYTES = 1.5 * 1024 * 1024 * 1024;
export const YOUTUBE_AUTO_QUALITY_TARGET = 720;

const isPositiveInteger = (value) => Number.isSafeInteger(value) && value > 0;

export const isYoutubeAutoQuality = (value) => !!value && typeof value === "object"
    && isPositiveInteger(value.fromHeight) && isPositiveInteger(value.toHeight)
    && value.toHeight < value.fromHeight
    && isPositiveInteger(value.fromEstimatedSizeBytes);

// Returns true only for a known estimate above the limit at a height that a
// lower selection can actually reduce.
export const shouldLowerYoutubeQuality = ({ autoQuality, estimatedSizeBytes, height }) =>
    autoQuality === true
    && isPositiveInteger(estimatedSizeBytes)
    && estimatedSizeBytes > YOUTUBE_AUTO_QUALITY_MAX_BYTES
    && isPositiveInteger(height)
    && height > YOUTUBE_AUTO_QUALITY_TARGET;
