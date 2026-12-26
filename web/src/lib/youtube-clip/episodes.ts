export const LONG_VIDEO_SECONDS = 60 * 60;
// Keep in step with YOUTUBE_CLIP_SOURCE_LIMIT_SECONDS in the API.
export const CLIP_SOURCE_LIMIT_SECONDS = 10 * 60 * 60;
const EPISODE_SECONDS = 60 * 60;
const SHORTEST_LAST_EPISODE_SECONDS = 10 * 60;

// Default length limit of one complete file; the API has the final say.
export const WHOLE_FILE_LIMIT_SECONDS = 3 * 60 * 60;

// YouTube Music links are always processed as audio by the API.
export const isAudioDownload = (url: string, downloadMode: string | undefined) =>
    downloadMode === 'audio' || /^"?(?:https?:\/\/)?music\.youtube\.com\//i.test(url.trim());

export type EpisodeRange = { start: number; end: number };

// One-hour episodes. A short remainder joins the previous episode instead of
// becoming a tiny file of its own.
export const splitIntoEpisodes = (duration: number): EpisodeRange[] => {
    const total = Math.floor(duration);
    if (!Number.isSafeInteger(total) || total <= 0) return [];
    const count = Math.max(1, Math.floor(total / EPISODE_SECONDS)
        + (total % EPISODE_SECONDS >= SHORTEST_LAST_EPISODE_SECONDS ? 1 : 0));
    return Array.from({ length: count }, (_, i) => ({
        start: i * EPISODE_SECONDS,
        end: i === count - 1 ? total : (i + 1) * EPISODE_SECONDS,
    }));
};

export const addFilenameSuffix = (filename: string, suffix: string) => {
    const dot = filename.lastIndexOf('.');
    return dot > 0 ? `${filename.slice(0, dot)} - ${suffix}${filename.slice(dot)}` : `${filename} - ${suffix}`;
};
