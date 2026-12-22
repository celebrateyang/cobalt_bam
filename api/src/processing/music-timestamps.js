import { extract, normalizeURL } from "./url.js";
import { env } from "../config.js";
import { parseSubtitleSource } from "./video-subtitles.js";
import { youtubeChapterMetadata } from "./services/youtube.js";
import { bilibiliChapterMetadata } from "./services/bilibili.js";
import { fetchDouyinSubtitleDetails, resolveSubtitleVideoId } from "./services/douyin.js";
import kuaishou from "./services/kuaishou.js";

export function chapterSource(value) {
    if (typeof value !== "string" || value.length > 2048) return null;
    try {
        const url = new URL(value);
        if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.port) return null;
        if (url.hostname === "music.youtube.com") url.hostname = "www.youtube.com";
        const source = parseSubtitleSource(url.href);
        if (source) return env.enabledServices.has(source.platform) ? source : null;
        const { host, patternMatch } = extract(normalizeURL(url.href)) ?? {};
        if (host === "bilibili" && (patternMatch.comId || patternMatch.comShortLink)) {
            return { platform: host, ...patternMatch };
        }
        if (host === "kuaishou" && (patternMatch.id || patternMatch.shortLink || patternMatch.shareToken)) {
            const { id, shortLink, shareToken } = patternMatch;
            return { platform: host, id, shortLink, shareToken };
        }
    } catch {
        return null;
    }
    return null;
}

export function publicChapters(info) {
    if (!info || info.error) return null;
    const duration = Number.isFinite(info.duration) && info.duration > 0 ? Math.ceil(info.duration) : null;
    const chapters = [];
    for (const item of Array.isArray(info.chapters) ? info.chapters : []) {
        const time = Math.floor(item?.start_time);
        if (item?.start_time == null || !Number.isSafeInteger(time) || time < 0 || (duration && time >= duration)) continue;
        const title = typeof item.title === "string" ? item.title.replace(/\s+/g, " ").trim() : "";
        if (title) chapters.push({ time, title });
    }
    // Never forward the extractor object, playback URLs or request headers.
    return { duration, chapters, description: typeof info.description === "string" ? info.description.slice(0, 30000) : "" };
}

export function douyinChapters(details) {
    const info = details.find(item => item.desc) ?? details[0];
    const duration = Number(info.video?.duration ?? info.duration) / 1000;
    const list = details.find(item => Array.isArray(item.chapter_list) && item.chapter_list.length)?.chapter_list ?? [];
    // Select one time unit for the entire list, including the first short intro.
    const scale = list.some(item => Number(item?.timestamp) > duration) ? 1000 : 1;
    return publicChapters({
        duration,
        description: info.desc,
        chapters: list.filter(item => item?.timestamp != null).map(item => ({
            start_time: Number(item.timestamp) / scale, title: item.desc || item.detail,
        })),
    });
}

export async function readMusicTimestamps(source) {
    switch (source.platform) {
        case "youtube":
            return publicChapters(await youtubeChapterMetadata(source.id));
        case "bilibili":
            return publicChapters(await bilibiliChapterMetadata(source));
        case "kuaishou":
            return publicChapters(await kuaishou({ ...source, chaptersOnly: true }));
        case "douyin": {
            const id = source.id || await resolveSubtitleVideoId(source.short);
            if (!id) return null;
            return douyinChapters(await fetchDouyinSubtitleDetails(id));
        }
        default: return null;
    }
}
