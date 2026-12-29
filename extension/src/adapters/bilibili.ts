import type { AdapterContext, AdapterResult, DetectedMedia, PlatformAdapter } from './types';
import {
    dedupeBy,
    formatDurationLabel,
    getPreferredThumbnail,
    readAssignedJsonFromScripts,
} from './utils';
import { normalizeUrl } from './runtime';
import { isBilibiliMediaUrl } from '../downloader/bilibili-job';

const BILIBILI_HOST_RE = /(^|\.)bilibili\.com$|(^|\.)bilibili\.tv$|(^|\.)b23\.tv$/i;
const API_CACHE_MS = 5 * 60_000;
const API_RETRY_MS = 15_000;
const API_TIMEOUT_MS = 8_000;

type Stream = Record<string, unknown>;
type Dash = { duration?: number; video?: Stream[]; audio?: Stream[] | null };
type BilibiliPlayInfo = {
    data?: { dash?: Dash; timelength?: number };
    dash?: Dash;
    timelength?: number;
};
type VideoData = {
    title?: string;
    pic?: string;
    cid?: number;
    pages?: Array<{ cid?: number; page?: number; part?: string }>;
};
type BilibiliState = { videoData?: VideoData; bvid?: string; aid?: number; cid?: number; p?: number };
type PageVideo = { param: string; id: string; page: number };
type Source = { dash: Dash; timelength?: number; title: string; pic?: string };

const getDash = (playInfo: BilibiliPlayInfo | null) => playInfo?.data?.dash ?? playInfo?.dash;
const getTimelength = (playInfo: BilibiliPlayInfo | null) =>
    playInfo?.data?.timelength ?? playInfo?.timelength ?? getDash(playInfo)?.duration;

// Stream ids name the quality; the picture height alone is wrong for vertical videos.
const QUALITY_LABELS: Record<number, string> = {
    127: '8K', 126: 'Dolby Vision', 125: 'HDR', 120: '4K', 116: '1080p60', 112: '1080p+',
    80: '1080p', 74: '720p60', 64: '720p', 32: '480p', 16: '360p', 6: '240p',
};
const qualityLabelForStream = (stream: Stream) =>
    QUALITY_LABELS[Number(stream.id)] || (typeof stream.height === 'number' ? `${stream.height}p` : undefined);

const codecPreference = (codecs: unknown) => {
    const value = typeof codecs === 'string' ? codecs.toLowerCase() : '';
    if (value.startsWith('avc')) return 3;
    if (value.startsWith('hev') || value.startsWith('hvc')) return 2;
    return value.startsWith('av01') ? 1 : 0;
};

// All URLs of a stream serve the same file. Bilibili's own hosts accept requests
// from the extension; the Akamai mirror often refuses them, so it goes last.
const streamUrls = (stream: Stream, pageUrl: string) => {
    const backups = stream.backupUrl ?? stream.backup_url;
    const urls = [stream.baseUrl ?? stream.base_url, ...(Array.isArray(backups) ? backups : [])]
        .filter((value): value is string => typeof value === 'string')
        .map((value) => normalizeUrl(value, pageUrl)?.replace(/^http:/i, 'https:'))
        .filter((value): value is string => Boolean(value && isBilibiliMediaUrl(value)));
    const rank = (value: string) => Number(!new URL(value).hostname.endsWith('.bilivideo.com'));
    return [...new Set(urls)].sort((left, right) => rank(left) - rank(right));
};

const numberOf = (value: unknown) => (typeof value === 'number' ? value : 0);

const buildItems = (context: AdapterContext, source: Source, thumbnailUrl: string | undefined) => {
    const durationLabel = formatDurationLabel(source.timelength);
    // Leave room for the quality and extension within the filename limit.
    const name = source.title.slice(0, 80).trim();
    const common = { source: 'adapter' as const, thumbnailUrl, durationLabel, sourcePageUrl: context.pageUrl };

    const audio = (source.dash.audio ?? [])
        .map((stream) => ({ stream, urls: streamUrls(stream, context.pageUrl) }))
        .filter(({ urls }) => urls.length)
        .sort((left, right) => numberOf(right.stream.bandwidth) - numberOf(left.stream.bandwidth));
    // Never offer a silent video as if it were complete.
    const audioMissing = Boolean(source.dash.audio?.length) && !audio.length;

    const videos = audioMissing ? [] : (source.dash.video ?? [])
        .map((stream) => ({ stream, urls: streamUrls(stream, context.pageUrl) }))
        .filter(({ urls }) => urls.length)
        .sort((left, right) =>
            numberOf(right.stream.id) - numberOf(left.stream.id) ||
            codecPreference(right.stream.codecs) - codecPreference(left.stream.codecs) ||
            numberOf(right.stream.bandwidth) - numberOf(left.stream.bandwidth));

    const videoItems = dedupeBy(videos, ({ stream }) => String(stream.id ?? stream.height))
        .slice(0, 6)
        .map(({ stream, urls }, index): DetectedMedia => {
            const qualityLabel = qualityLabelForStream(stream);
            return {
                ...common,
                id: `bilibili-video-${index + 1}`,
                kind: 'video',
                url: urls[0],
                backupUrls: urls.slice(1),
                audioUrls: audio[0]?.urls,
                label: `${name}${qualityLabel ? ` (${qualityLabel})` : ''}`,
                format: 'MP4',
                qualityLabel,
                score: 100 - index,
                filename: `${name}${qualityLabel ? `-${qualityLabel}` : ''}.mp4`,
            };
        });
    const audioItems = audio.slice(0, 1).map(({ stream, urls }): DetectedMedia => {
        const bandwidth = numberOf(stream.bandwidth);
        return {
            ...common,
            id: 'bilibili-audio-1',
            kind: 'audio',
            url: urls[0],
            backupUrls: urls.slice(1),
            label: 'Audio only',
            format: 'M4A',
            sizeLabel: bandwidth ? `${Math.round(bandwidth / 1000)} kbps` : undefined,
            score: 70,
            filename: `${name}-audio.m4a`,
        };
    });
    return [...videoItems, ...audioItems];
};

const pageVideoFromUrl = (pageUrl: string): PageVideo | null => {
    const url = new URL(pageUrl);
    if (!/(^|\.)bilibili\.com$/i.test(url.hostname)) return null;
    const listed = url.searchParams.get('bvid');
    const match = url.pathname.match(/\/video\/(?:(BV[0-9a-z]{10})|av(\d+))/i);
    const bvid = match?.[1] || (/^BV[0-9a-z]{10}$/i.test(listed || '') ? listed : undefined);
    const page = Math.max(1, Number(url.searchParams.get('p')) || 1);
    if (bvid) return { param: 'bvid', id: bvid, page };
    return match?.[2] ? { param: 'aid', id: match[2], page } : null;
};

const titleFor = (video: VideoData | undefined, page: number, fallback: string) => {
    const title = video?.title || fallback;
    const part = video?.pages && video.pages.length > 1 ? video.pages[page - 1]?.part : undefined;
    return part && part !== title ? `${title} - P${page} ${part}` : title;
};

// Bilibili swaps videos without reloading, so data embedded in the page can
// belong to the previous video. Use it only when it matches the address.
const sourceFromPage = (context: AdapterContext, video: PageVideo | null): Source | null => {
    const playInfo = readAssignedJsonFromScripts<BilibiliPlayInfo>(context.document, ['window.__playinfo__=', '__playinfo__=']);
    const dash = getDash(playInfo);
    if (!dash?.video?.length) return null;
    const state = readAssignedJsonFromScripts<BilibiliState>(context.document, ['window.__INITIAL_STATE__=', '__INITIAL_STATE__=']);
    if (video) {
        const sameVideo = video.param === 'bvid' ? state?.bvid === video.id : String(state?.aid) === video.id;
        const cid = state?.videoData?.pages?.[video.page - 1]?.cid ?? state?.cid ?? state?.videoData?.cid;
        const first = String(dash.video[0].baseUrl ?? dash.video[0].base_url ?? '');
        if (!sameVideo || !cid || !first.includes(`/${cid}/`)) return null;
    }
    return {
        dash,
        timelength: getTimelength(playInfo),
        title: titleFor(state?.videoData, video?.page ?? 1, context.pageTitle),
        pic: state?.videoData?.pic,
    };
};

const apiGet = async <T>(path: string, params: Record<string, string>): Promise<T | null> => {
    const response = await fetch(`https://api.bilibili.com${path}?${new URLSearchParams(params)}`, {
        credentials: 'include',
        signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const body = await response.json() as { code?: number; data?: T };
    return body.code === 0 ? body.data ?? null : null;
};

const loadFromApi = async (video: PageVideo): Promise<Source | null> => {
    const view = await apiGet<VideoData>('/x/web-interface/view', { [video.param]: video.id });
    const cid = view?.pages?.[video.page - 1]?.cid ?? (video.page === 1 ? view?.cid : undefined);
    if (!view || !cid) return null;
    const play = await apiGet<{ dash?: Dash; timelength?: number }>('/x/player/playurl', {
        [video.param === 'aid' ? 'avid' : 'bvid']: video.id, cid: String(cid), qn: '127', fnval: '4048', fourk: '1',
    });
    if (!play?.dash?.video?.length) return null;
    return { dash: play.dash, timelength: play.timelength, title: titleFor(view, video.page, video.id), pic: view.pic };
};

// The popup rescans every two seconds and re-injects this script each time, so
// the answer is kept on the window rather than in this module.
type ApiCache = { key: string; expires: number; result: Promise<Source | null> };
const sourceFromApi = (video: PageVideo) => {
    const store = globalThis as typeof globalThis & { __fsvBilibiliSource?: ApiCache };
    const key = `${video.id}|${video.page}`;
    const cached = store.__fsvBilibiliSource;
    if (cached?.key === key && cached.expires > Date.now()) return cached.result;
    const entry: ApiCache = {
        key,
        expires: Date.now() + API_CACHE_MS,
        result: loadFromApi(video).catch(() => null).then((source) => {
            if (!source) entry.expires = Date.now() + API_RETRY_MS;
            return source;
        }),
    };
    store.__fsvBilibiliSource = entry;
    return entry.result;
};

// Last resort: pair the video and audio files the player requested most recently.
const sourceFromNetwork = (context: AdapterContext): Source | null => {
    const files = context.performanceEntries
        .flatMap((entry) => {
            const url = normalizeUrl(entry.name, context.pageUrl);
            const match = url && isBilibiliMediaUrl(url) ? new URL(url).pathname.match(/\/(\d+)[^/]*-(\d+)\.m4s$/i) : null;
            return url && match ? [{ url, cid: match[1], audio: /^30(?:2[1-9]\d)$/.test(match[2]) }] : [];
        })
        .reverse();
    const cid = files[0]?.cid;
    const video = files.find((file) => file.cid === cid && !file.audio);
    const audio = files.find((file) => file.cid === cid && file.audio);
    if (!video || !audio) return null;
    return { dash: { video: [{ baseUrl: video.url }], audio: [{ baseUrl: audio.url }] }, title: context.pageTitle };
};

export const bilibiliAdapter: PlatformAdapter = {
    id: 'bilibili',
    label: 'Bilibili adapter',
    matches(url) {
        return BILIBILI_HOST_RE.test(url.hostname);
    },
    async scan(context): Promise<AdapterResult> {
        const video = pageVideoFromUrl(context.pageUrl);
        const source = sourceFromPage(context, video) ||
            (video && await sourceFromApi(video)) ||
            sourceFromNetwork(context);
        const thumbnailUrl = normalizeUrl(source?.pic || '', context.pageUrl)?.replace(/^http:/i, 'https:') ||
            getPreferredThumbnail(context.document, context.pageUrl);
        const media = source ? buildItems(context, source, thumbnailUrl) : [];
        const result = {
            platform: 'bilibili' as const,
            pageUrl: context.pageUrl,
            pageTitle: source?.title || context.pageTitle,
            hostname: context.hostname,
        };
        if (media.length) return { ...result, status: 'ok', media };

        // Raw .m4s files are half a video (picture or sound only); leave them out.
        const fallback = context.genericScan().filter((item) => !/\.m4s(?:[?#]|$)/i.test(item.url)).slice(0, 8);
        return {
            ...result,
            status: 'needsPlayback',
            media: fallback,
            warnings: ['No downloadable Bilibili video was found on this page yet.'],
        };
    },
};
