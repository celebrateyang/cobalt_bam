import { spawn } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { mkdtemp, writeFile, rm } from "node:fs/promises";

import { genericUserAgent } from "../config.js";
import { getRedirectingURL } from "../misc/utils.js";
import { getCookie } from "./cookie/manager.js";
import { buildPodcastExpandResult } from "./podcast.js";
import { sliceCollectionFromItemKey } from "./collection-window.js";
import { normalizeTikTokShortLinkAlias } from "./tiktok-short-link.js";
import { expandAparat } from "./services/aparat.js";
import { fetchBilibiliApi } from "./services/bilibili-visitor.js";
import { requestAparatUpstream } from "./aparat-upstream.js";

const DEFAULT_TIMEOUT_MS = 15000;
const DEFAULT_YTDLP_TIMEOUT_MS = 35000;

const BILIBILI_UGC_SEASON_PAGE_EXPAND_LIMIT = 30;
const BILIBILI_UGC_SEASON_EXPAND_LIMIT = 100;
const BILIBILI_LONG_VIDEO_COLLECTION_LIMIT_SECONDS = 180 * 60;
const BILIBILI_MEDIA_LIST_EXPAND_LIMIT = 100;

// Mobile UA is required for Douyin share pages + mix API to work without X-Bogus.
// Verified working as of Dec 2025.
const DOUYIN_MOBILE_UA =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1";
const DOUYIN_DESKTOP_UA =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36";

const isBilibiliHost = (hostname) => {
    return (
        hostname === "b23.tv" ||
        hostname.endsWith(".bilibili.com") ||
        hostname === "bilibili.com" ||
        hostname.endsWith(".bilibili.tv") ||
        hostname === "bilibili.tv"
    );
};

const isDouyinHost = (hostname) => {
    return (
        hostname === "v.douyin.com" ||
        hostname === "douyin.com" ||
        hostname.endsWith(".douyin.com") ||
        hostname === "iesdouyin.com" ||
        hostname.endsWith(".iesdouyin.com")
    );
};

const isTikTokHost = (hostname) => {
    return hostname === "tiktok.com" || hostname.endsWith(".tiktok.com");
};

const isYouTubeHost = (hostname) => {
    return (
        hostname === "youtu.be" ||
        hostname === "youtube.com" ||
        hostname.endsWith(".youtube.com") ||
        hostname === "youtube-nocookie.com" ||
        hostname.endsWith(".youtube-nocookie.com")
    );
};

const uniqBy = (items, keyFn) => {
    const seen = new Set();
    const result = [];
    for (const item of items) {
        const key = keyFn(item);
        if (seen.has(key)) continue;
        seen.add(key);
        result.push(item);
    }
    return result;
};

const isPodcastCandidateHost = (hostname) => {
    return (
        hostname === "xiaoyuzhoufm.com" ||
        hostname.endsWith(".xiaoyuzhoufm.com") ||
        hostname === "ximalaya.com" ||
        hostname.endsWith(".ximalaya.com")
    );
};

const isPodcastFeedCandidate = (url) => {
    const path = String(url?.pathname || "").toLowerCase();
    return (
        path.endsWith(".xml") ||
        path.endsWith(".rss") ||
        path.endsWith(".atom") ||
        isPodcastCandidateHost(url.hostname)
    );
};

const cleanDouyinTitle = (value) =>
    String(value || "")
        .trim()
        .replace(/[\u0000-\u001F\u007F-\u009F]+/g, " ")
        .replace(/\s+/g, " ")
        .replace(/#[^\s#]+/g, "")
        .replace(/\s*[|｜]\s*/g, "  ")
        .replace(/ {3,}/g, "  ")
        .replace(/^(\u7b2c\d+\s*\u96c6)\s+/, "$1  ")
        .trim();

const getDouyinCurrentEpisode = (item) => {
    const episode = Number(item?.mix_info?.statis?.current_episode);
    return Number.isFinite(episode) && episode > 0 ? Math.trunc(episode) : null;
};

const buildDouyinItemTitle = (item) => {
    const title = cleanDouyinTitle(item?.desc);
    const episode = getDouyinCurrentEpisode(item);
    if (!title || !episode || /^\u7b2c\d+\s*\u96c6/.test(title)) return title;
    return `\u7b2c${episode}\u96c6  ${title}`;
};

const runProcess = (command, args, timeoutMs) => new Promise((resolve) => {
    const child = spawn(command, args, {
        stdio: ["ignore", "pipe", "pipe"],
        windowsHide: true,
    });

    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let finished = false;

    const done = (result) => {
        if (finished) return;
        finished = true;
        resolve(result);
    };

    const timer = setTimeout(() => {
        timedOut = true;
        try { child.kill("SIGKILL"); } catch {}
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
        stdout += chunk.toString();
    });

    child.stderr.on("data", (chunk) => {
        stderr += chunk.toString();
    });

    child.on("error", (error) => {
        clearTimeout(timer);
        done({
            code: null,
            stdout,
            stderr,
            timedOut,
            error,
        });
    });

    child.on("close", (code) => {
        clearTimeout(timer);
        done({
            code,
            stdout,
            stderr,
            timedOut,
            error: null,
        });
    });
});

let ytDlpRunnerPromise = null;

const probeYtDlp = async () => {
    const configured = String(process.env.YTDLP_BIN || "").trim();
    const candidates = [];

    if (configured) {
        candidates.push({ command: configured, prefixArgs: [] });
    }

    candidates.push(
        { command: "yt-dlp", prefixArgs: [] },
        { command: "python3", prefixArgs: ["-m", "yt_dlp"] },
        { command: "python", prefixArgs: ["-m", "yt_dlp"] },
        { command: "py", prefixArgs: ["-m", "yt_dlp"] },
    );

    for (const candidate of candidates) {
        const result = await runProcess(
            candidate.command,
            [...candidate.prefixArgs, "--version"],
            6000,
        );

        if (result.code === 0) {
            console.log(
                `======> [expand] yt-dlp runner selected: ${candidate.command} ${candidate.prefixArgs.join(" ")}`.trim(),
            );
            return candidate;
        }
    }

    return null;
};

const resolveYtDlpRunner = async () => {
    if (!ytDlpRunnerPromise) {
        ytDlpRunnerPromise = probeYtDlp();
    }

    return ytDlpRunnerPromise;
};

const parseYtDlpJson = (stdoutText = "") => {
    const trimmed = String(stdoutText).trim();
    if (!trimmed) return null;

    try {
        return JSON.parse(trimmed);
    } catch {
        const lines = trimmed
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean);

        for (let i = lines.length - 1; i >= 0; i -= 1) {
            try {
                return JSON.parse(lines[i]);
            } catch {}
        }
    }

    return null;
};

const parseCookieHeaderPairs = (cookieHeader = "") => {
    return String(cookieHeader)
        .split(";")
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => {
            const eq = part.indexOf("=");
            if (eq <= 0) return null;

            const name = part.slice(0, eq).trim();
            const value = part.slice(eq + 1).trim();
            if (!name || !value) return null;

            return { name, value };
        })
        .filter(Boolean);
};

const buildNetscapeCookieFile = async (cookieHeader = "") => {
    const pairs = parseCookieHeaderPairs(cookieHeader);
    if (!pairs.length) return null;

    const tempDir = await mkdtemp(path.join(os.tmpdir(), "expand-ytdlp-cookies-"));
    const filePath = path.join(tempDir, "cookies.txt");
    const expiry = Math.floor(Date.now() / 1000) + 7 * 24 * 3600;

    const lines = [
        "# Netscape HTTP Cookie File",
        "# Generated by cobalt expand youtube playlist helper",
    ];

    for (const { name, value } of pairs) {
        const secure = name.startsWith("__Secure-") || name.startsWith("__Host-") ? "TRUE" : "FALSE";
        lines.push(`.youtube.com\tTRUE\t/\t${secure}\t${expiry}\t${name}\t${value}`);
        lines.push(`.google.com\tTRUE\t/\t${secure}\t${expiry}\t${name}\t${value}`);
    }

    await writeFile(filePath, `${lines.join("\n")}\n`, "utf8");
    return { tempDir, filePath };
};

const buildCollectionKey = (service, kind, id) => {
    if (!service || !kind || !id) return;
    return `${service}:${kind}:${id}`;
};

const toStringId = (value) => {
    if (value == null) return;
    const id = String(value);
    return id ? id : undefined;
};

const toSeconds = (value) =>
    typeof value === "number" && Number.isFinite(value)
        ? Math.round(value)
        : undefined;

const toSecondsMaybeMs = (value) =>
    typeof value === "number" && Number.isFinite(value)
        ? value > 1000
            ? Math.round(value / 1000)
            : Math.round(value)
        : undefined;

const hasLongBilibiliCollectionItem = (items) =>
    Array.isArray(items) &&
    items.some((item) => (
        typeof item?.duration === "number" &&
        Number.isFinite(item.duration) &&
        item.duration >= BILIBILI_LONG_VIDEO_COLLECTION_LIMIT_SECONDS
    ));

const buildBilibiliLongCollectionError = () => ({
    service: "bilibili",
    kind: "error",
    error: {
        code: "error.api.bilibili.collection_has_long_video",
        context: {
            limit: Math.round(BILIBILI_LONG_VIDEO_COLLECTION_LIMIT_SECONDS / 60),
        },
    },
});

const extractYouTubePlaylistId = (urlString) => {
    if (!urlString) return;

    try {
        const url = new URL(urlString);
        const listId = url.searchParams.get("list");
        return listId?.trim() || undefined;
    } catch {
        return;
    }
};

const isBlockedYouTubePlaylistId = (playlistId) => {
    if (!playlistId) return false;
    return (
        playlistId === "WL" ||
        playlistId.startsWith("RD") ||
        playlistId.startsWith("RL")
    );
};

const normalizeYouTubeEntryUrl = (entry) => {
    const rawUrl = typeof entry?.url === "string" ? entry.url.trim() : "";
    const id = toStringId(entry?.id);

    if (rawUrl) {
        if (rawUrl.startsWith("https://") || rawUrl.startsWith("http://")) {
            return rawUrl;
        }

        if (rawUrl.startsWith("/")) {
            try {
                return new URL(rawUrl, "https://www.youtube.com").toString();
            } catch {
                // ignore
            }
        }
    }

    if (id) {
        return `https://www.youtube.com/watch?v=${id}`;
    }
};

const fetchYouTubePlaylistInfo = async ({ inputUrl, cookieHeader = "" }) => {
    const runner = await resolveYtDlpRunner();
    if (!runner) return null;

    const timeoutMs = (() => {
        const parsed = parseInt(String(process.env.YTDLP_TIMEOUT_MS || ""), 10);
        if (Number.isFinite(parsed) && parsed > 0) return parsed;
        return DEFAULT_YTDLP_TIMEOUT_MS;
    })();

    const args = [
        ...runner.prefixArgs,
        "--ignore-config",
        "--flat-playlist",
        "--dump-single-json",
        "--skip-download",
        "--no-warnings",
    ];

    let cookieBundle = null;

    try {
        if (cookieHeader) {
            cookieBundle = await buildNetscapeCookieFile(cookieHeader);
            if (cookieBundle?.filePath) {
                args.push("--cookies", cookieBundle.filePath);
            }
        }

        args.push(inputUrl);

        const result = await runProcess(runner.command, args, timeoutMs);
        if (result.error || result.timedOut || result.code !== 0) {
            return null;
        }

        return parseYtDlpJson(result.stdout);
    } finally {
        if (cookieBundle?.tempDir) {
            await rm(cookieBundle.tempDir, { recursive: true, force: true }).catch(() => {});
        }
    }
};

const resolveFinalURL = async (inputUrl, maxHops = 5) => {
    let current = inputUrl;

    for (let hop = 0; hop < maxHops; hop++) {
        const next = await getRedirectingURL(current, undefined, {
            "user-agent": genericUserAgent,
        });
        if (!next) break;

        try {
            const resolved = new URL(next, current);
            // Prevent redirect chains from leaving the expected service domains.
            if (!isBilibiliHost(resolved.hostname)) {
                break;
            }
            current = resolved.toString();
        } catch {
            break;
        }
    }

    return current;
};

const TIKTOK_APP_ID = "1180";
const TIKTOK_HEADERS = Object.freeze({
    "user-agent": genericUserAgent,
    referer: "https://www.tiktok.com/",
    accept: "application/json, text/plain, */*",
});

const extractTikTokVideoId = (urlString) => {
    if (!urlString) return;

    let url;
    try {
        url = new URL(urlString);
    } catch {
        return;
    }

    const path = url.pathname;

    const match =
        path.match(/\/video\/(\d+)/) ||
        path.match(/\/photo\/(\d+)/) ||
        path.match(/^\/i18n\/share\/video\/(\d+)/) ||
        path.match(/^\/v\/(\d+)\.html$/);

    if (match?.[1]) return match[1];
};

const extractTikTokPlaylistId = (urlString) => {
    if (!urlString) return;

    let url;
    try {
        url = new URL(urlString);
    } catch {
        return;
    }

    const match = url.pathname.match(/\/playlist\/[^/]*?(\d{6,})\/?$/);
    if (match?.[1]) return match[1];
};

const isTikTokSharedCollectionUrl = (urlString) => {
    if (!urlString) return false;

    try {
        const url = new URL(urlString);
        return isTikTokHost(url.hostname) && /\/collection\/[^/]+/i.test(url.pathname);
    } catch {
        return false;
    }
};

const resolveTikTokShortLink = async (urlString) => {
    try {
        const res = await fetch(urlString, {
            redirect: "manual",
            headers: {
                "user-agent": genericUserAgent.split(" Chrome/1")[0],
            },
            signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
        });

        const location = res.headers.get("location");
        if (location) {
            try {
                return new URL(location, urlString).toString();
            } catch {
                return location;
            }
        }

        const html = await res.text();
        if (html?.startsWith('<a href=\"https://')) {
            return html.split('<a href=\"')[1].split('?')[0];
        }
    } catch {
        // ignore
    }
};

const extractTikTokUniversalData = (html) => {
    const marker =
        '<script id=\"__UNIVERSAL_DATA_FOR_REHYDRATION__\" type=\"application/json\">';

    const start = html.indexOf(marker);
    if (start < 0) return null;

    const end = html.indexOf("</script>", start);
    if (end < 0) return null;

    try {
        const json = html.slice(start + marker.length, end);
        return JSON.parse(json);
    } catch {
        return null;
    }
};

const fetchTikTokVideoDetail = async (postId) => {
    const url = `https://www.tiktok.com/@i/video/${postId}`;

    const html = await fetch(url, {
        headers: {
            "user-agent": genericUserAgent,
        },
        signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
    })
        .then((r) => (r.ok ? r.text() : null))
        .catch(() => null);

    if (!html) return null;

    const data = extractTikTokUniversalData(html);
    const videoDetail = data?.__DEFAULT_SCOPE__?.["webapp.video-detail"];
    if (!videoDetail) return null;

    if (videoDetail.statusMsg) {
        return { error: "content.post.unavailable" };
    }

    const item = videoDetail?.itemInfo?.itemStruct;
    if (item?.isContentClassified) {
        return { error: "content.post.age" };
    }

    return { item };
};

const fetchTikTokPlaylistItems = async (playlistId) => {
    const items = [];
    let cursor = 0;

    for (let page = 0; page < 200; page++) {
        const url = new URL("https://www.tiktok.com/api/reflow/playlist/item_list/");
        url.searchParams.set("app_id", TIKTOK_APP_ID);
        url.searchParams.set("playlist_id", String(playlistId));
        url.searchParams.set("cursor", String(cursor));
        url.searchParams.set("count", "30");

        const json = await fetch(url, {
            headers: TIKTOK_HEADERS,
            signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
        })
            .then((r) => r.json())
            .catch(() => null);

        if (!json || json.status_code !== 0) {
            break;
        }

        const list = Array.isArray(json.item_list) ? json.item_list : [];

        for (const entry of list) {
            const basic = entry?.item_basic;
            const id = basic?.id ? String(basic.id) : null;
            if (!id) continue;

            const creator = basic?.creator?.base?.unique_id;
            const isPhoto = !basic?.video?.video_play_info && !!basic?.image_post;
            const pathType = isPhoto ? "photo" : "video";

            const itemUrl = creator
                ? `https://www.tiktok.com/@${creator}/${pathType}/${id}`
                : `https://www.tiktok.com/@i/${pathType}/${id}`;

            items.push({
                itemKey: `tiktok:post:${id}`,
                url: itemUrl,
                title: basic?.desc,
                duration: toSeconds(basic?.video?.video_play_info?.duration),
            });
        }

        const hasMore = json.has_more === true || json.has_more === 1;
        if (!hasMore) break;

        const nextCursor =
            typeof json.cursor === "number" && Number.isFinite(json.cursor)
                ? json.cursor
                : null;

        if (nextCursor == null || nextCursor === cursor) {
            break;
        }

        cursor = nextCursor;
    }

    return uniqBy(items, (i) => i.url);
};

const resolveDouyinShortLink = async (shortLink) => {
    const url = `https://v.douyin.com/${shortLink}/`;

    const res = await fetch(url, {
        method: "HEAD",
        redirect: "follow",
        headers: {
            "user-agent": DOUYIN_MOBILE_UA,
        },
        signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
    });

    return res.url;
};

const extractDouyinVideoId = (urlString) => {
    if (!urlString) return;

    let url;
    try {
        url = new URL(urlString);
    } catch {
        return;
    }

    const path = url.pathname;

    const match =
        path.match(/^\/share\/(?:slides|video|note)\/(\d+)/) ||
        path.match(/^\/(?:video|note)\/(\d+)/);

    if (match?.[1]) return match[1];

    const mid = url.searchParams.get("mid");
    if (mid) return mid;
};

const extractDouyinMixId = (urlString) => {
    try {
        return new URL(urlString).pathname.match(
            /^\/(?:share\/mix\/detail|collection)\/(\d+)(?:\/\d+)?\/?$/,
        )?.[1];
    } catch {
        return;
    }
};

const parseDouyinShareData = (html) => {
    try {
        const router = html.match(
            /window\._ROUTER_DATA\s*=\s*(.*?)(?=<\/script>)/s,
        );
        if (router?.[1]) {
            return JSON.parse(router[1].trim());
        }

        const render = html.match(
            /window\._RENDER_DATA\s*=\s*(.*?)(?=<\/script>)/s,
        );
        if (render?.[1]) {
            return JSON.parse(decodeURIComponent(render[1].trim()));
        }
    } catch {
        // ignore
    }

    return null;
};

const toDouyinMixItem = (aweme) => {
    const awemeId = aweme?.aweme_id ? String(aweme.aweme_id) : null;
    if (!awemeId) return null;

    return {
        itemKey: `douyin:video:${awemeId}`,
        url: `https://www.douyin.com/video/${awemeId}`,
        title: buildDouyinItemTitle(aweme),
        duration: toSecondsMaybeMs(aweme?.video?.duration ?? aweme?.duration),
        episode: getDouyinCurrentEpisode(aweme),
    };
};

const paginateDouyinMix = async (buildUrl, referer) => {
    const items = [];
    let cursor = 0;

    for (let page = 0; page < 100; page++) {
        const json = await fetch(buildUrl(cursor), {
            headers: {
                "user-agent": DOUYIN_MOBILE_UA,
                referer,
                accept: "application/json, text/plain, */*",
            },
            signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
        })
            .then((r) => r.json())
            .catch(() => null);

        if (!json || json.status_code !== 0) {
            break;
        }

        const list = Array.isArray(json.aweme_list) ? json.aweme_list : [];
        for (const aweme of list) {
            const item = toDouyinMixItem(aweme);
            if (item) items.push(item);
        }

        // m.douyin.com returns has_more as 0/1, iesdouyin.com as a boolean.
        if (json.has_more !== 1 && json.has_more !== true) {
            break;
        }

        const nextCursor = Number(json.cursor);
        if (!Number.isFinite(nextCursor) || nextCursor <= cursor) {
            break;
        }

        cursor = nextCursor;
    }

    return items;
};

// iesdouyin.com returns every public episode. m.douyin.com silently drops
// some of them (mix 7371853399949576230: 7 of 19 episodes, cursor still
// advancing by the page size), so it is only a supplement and a fallback.
const fetchDouyinMixItemsIes = (mixId) =>
    paginateDouyinMix((cursor) => {
        const url = new URL("https://www.iesdouyin.com/web/api/mix/item/list/");
        url.searchParams.set("mix_id", String(mixId));
        url.searchParams.set("cursor", String(cursor));
        url.searchParams.set("count", "20");
        return url;
    }, "https://www.iesdouyin.com/");

const fetchDouyinMixItemsMobile = (mixId) =>
    paginateDouyinMix((cursor) => {
        const url = new URL("https://m.douyin.com/aweme/v1/mix/aweme/");
        url.searchParams.set("mix_id", String(mixId));
        url.searchParams.set("cursor", String(cursor));
        url.searchParams.set("count", "20");
        url.searchParams.set("device_type", "");
        url.searchParams.set("device_platform", "web");
        url.searchParams.set("version_code", "280500");
        url.searchParams.set("version_name", "28.5.0");
        url.searchParams.set("aid", "1128");
        return url;
    }, "https://m.douyin.com/");

const fetchDouyinMixItems = async (mixId) => {
    const [iesItems, mobileItems] = await Promise.all([
        fetchDouyinMixItemsIes(mixId).catch(() => []),
        fetchDouyinMixItemsMobile(mixId).catch(() => []),
    ]);

    const merged = uniqBy([...iesItems, ...mobileItems], (i) => i.url);
    if (merged.length > 1 && merged.every((i) => i.episode)) {
        merged.sort((a, b) => a.episode - b.episode);
    }

    return merged.map(({ episode, ...item }) => item);
};

const fetchDouyinMixTitle = async (mixId) => {
    const url = new URL("https://m.douyin.com/aweme/v1/mix/detail/");
    url.searchParams.set("mix_id", String(mixId));
    url.searchParams.set("aid", "1128");
    url.searchParams.set("device_platform", "web");
    url.searchParams.set("version_code", "280500");
    url.searchParams.set("version_name", "28.5.0");

    const json = await fetch(url, {
        headers: {
            "user-agent": DOUYIN_MOBILE_UA,
            referer: "https://m.douyin.com/",
            accept: "application/json, text/plain, */*",
        },
        signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
    })
        .then((r) => r.json())
        .catch(() => null);

    if (!json || json.status_code !== 0) return;
    return json?.mix_info?.mix_name;
};

const fetchDouyinWebAwemeDetail = async (videoId) => {
    if (!videoId) return null;

    const url = new URL("https://www.douyin.com/aweme/v1/web/aweme/detail/");
    url.searchParams.set("aweme_id", String(videoId));
    url.searchParams.set("aid", "1128");
    url.searchParams.set("device_platform", "webapp");

    const json = await fetch(url, {
        headers: {
            "user-agent": DOUYIN_DESKTOP_UA,
            referer: `https://www.douyin.com/video/${videoId}`,
            accept: "application/json, text/plain, */*",
        },
        signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
    })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);

    return json?.aweme_detail || null;
};

const bilibiliView = async ({ id }) => {
    const viewUrl = new URL("https://api.bilibili.com/x/web-interface/view");

    const lowered = String(id).toLowerCase();
    if (lowered.startsWith("bv")) {
        viewUrl.searchParams.set("bvid", id);
    } else if (lowered.startsWith("av")) {
        viewUrl.searchParams.set("aid", String(id).slice(2));
    } else if (/^\d+$/.test(String(id))) {
        viewUrl.searchParams.set("aid", String(id));
    } else {
        viewUrl.searchParams.set("bvid", id);
    }

    return fetchBilibiliApi(viewUrl, { timeoutMs: DEFAULT_TIMEOUT_MS });
};

const getBilibiliPlaybackAvailability = async ({ bvid, cid, duration }) => {
    if (!bvid || !cid) return;

    const playUrl = new URL("https://api.bilibili.com/x/player/playurl");
    playUrl.searchParams.set("bvid", bvid);
    playUrl.searchParams.set("cid", String(cid));
    playUrl.searchParams.set("fnval", "4048");
    playUrl.searchParams.set("qn", "64");
    playUrl.searchParams.set("fourk", "1");

    const payload = await fetchBilibiliApi(playUrl);
    const playInfo = payload?.code === 0 ? payload?.data : null;
    if (!playInfo) return;

    const hasDashVideo = Array.isArray(playInfo?.dash?.video) && playInfo.dash.video.length > 0;
    const hasDashAudio = Array.isArray(playInfo?.dash?.audio) && playInfo.dash.audio.length > 0;
    if (hasDashVideo && hasDashAudio) return "available";

    const fullDurationMs = Number(playInfo?.timelength) || Number(duration) * 1000;
    const previewDurationMs = Array.isArray(playInfo?.durl)
        ? playInfo.durl.reduce(
            (total, entry) => total + (Number(entry?.length) || 0),
            0,
        )
        : 0;

    if (
        fullDurationMs > 0 &&
        previewDurationMs > 0 &&
        previewDurationMs < fullDurationMs * 0.9
    ) {
        return "platform_restricted";
    }
};

const bilibiliCurrentUgcSection = (data) => {
    const sections = Array.isArray(data?.ugc_season?.sections)
        ? data.ugc_season.sections
        : [];
    const currentBvid = toStringId(data?.bvid);
    const section = currentBvid
        ? sections.find((candidate) => (
            candidate?.episodes?.some((episode) => episode?.bvid === currentBvid)
        ))
        : undefined;

    if (section) {
        return {
            id: toStringId(section.id),
            title: section.title,
            episodes: section.episodes ?? [],
        };
    }

    return {
        episodes: sections.flatMap((candidate) => candidate?.episodes ?? []),
    };
};

const bilibiliUgcSeasonFromView = async (data) => {
    const season = data?.ugc_season;
    if (!season?.sections?.length) return;

    const seasonId = toStringId(season?.id);
    const currentSection = bilibiliCurrentUgcSection(data);
    const episodes = currentSection.episodes;
    // A normal video URL should remain usable even when Bilibili attaches an
    // exceptionally large UGC season. Expanding it would trigger one playback
    // availability request per episode and can hit upstream rate limits before
    // the user can download the video they actually submitted.
    if (episodes.length > BILIBILI_UGC_SEASON_EXPAND_LIMIT) return;
    const items = episodes
        .map((ep) => {
            // Bilibili can return arc.duration for the entire multi-page video, while the
            // actual /video/:bvid download without ?p= will fetch the first page only.
            // Prefer the first page duration when available.
            const duration = toSeconds(
                ep?.page?.duration ??
                ep?.pages?.[0]?.duration ??
                ep?.duration ??
                ep?.arc?.duration,
            );
            return {
                itemKey: ep?.bvid ? `bilibili:video:${ep.bvid}` : undefined,
                url: ep?.bvid
                    ? `https://www.bilibili.com/video/${ep.bvid}`
                    : undefined,
                title: ep?.title || ep?.arc?.title,
                duration,
                cid: ep?.page?.cid ?? ep?.cid,
            };
        })
        .filter((item) => item.url);

    if (items.length <= 1) return;
    if (hasLongBilibiliCollectionItem(items)) {
        return buildBilibiliLongCollectionError();
    }

    const currentItemKey = data?.bvid
        ? `bilibili:video:${data.bvid}`
        : undefined;
    const visibleItems = sliceCollectionFromItemKey(
        uniqBy(items, (item) => item.url),
        currentItemKey,
    );
    const checkedItems = await Promise.all(
        visibleItems.map(async ({ cid, ...item }) => ({
            ...item,
            availability: await getBilibiliPlaybackAvailability({
                bvid: item.itemKey?.split(":")[2],
                cid,
                duration: item.duration,
            }),
        })),
    );

    return {
        service: "bilibili",
        kind: "bilibili-ugc-season",
        collectionKey: currentSection.id
            ? buildCollectionKey("bilibili", "ugc-section", currentSection.id)
            : seasonId
                ? buildCollectionKey("bilibili", "ugc-season", seasonId)
            : undefined,
        title: currentSection.title || season.title,
        items: checkedItems,
    };
};

const bilibiliUgcSeasonPagesFromView = async (data) => {
    const season = data?.ugc_season;
    if (!season?.sections?.length) return;

    const seasonId = toStringId(season?.id);
    const currentSection = bilibiliCurrentUgcSection(data);
    const episodes = uniqBy(
        currentSection.episodes,
        (ep) => ep?.bvid,
    ).filter((ep) => ep?.bvid);

    if (episodes.length <= 1 || episodes.length > BILIBILI_UGC_SEASON_PAGE_EXPAND_LIMIT) {
        return;
    }

    const currentBvid = toStringId(data?.bvid);
    const episodeViews = await Promise.all(
        episodes.map(async (ep) => {
            if (ep.bvid === currentBvid) {
                return { ep, data };
            }

            const view = await bilibiliView({ id: ep.bvid });
            return {
                ep,
                data: view?.code === 0 ? view?.data : null,
            };
        }),
    );

    const items = [];
    let expandedPages = false;

    for (const { ep, data: episodeData } of episodeViews) {
        const bvid = toStringId(episodeData?.bvid || ep?.bvid);
        if (!bvid) continue;

        const episodeTitle = episodeData?.title || ep?.title || ep?.arc?.title;
        const pages = episodeData?.pages;

        if (Array.isArray(pages) && pages.length > 1) {
            expandedPages = true;
            for (const page of pages) {
                if (typeof page?.page !== "number") continue;

                const pageTitle = page?.part;
                items.push({
                    itemKey: `bilibili:video:${bvid}:p=${page.page}`,
                    url: `https://www.bilibili.com/video/${bvid}?p=${page.page}`,
                    title: episodeTitle && pageTitle
                        ? `${episodeTitle} - ${pageTitle}`
                        : pageTitle || episodeTitle,
                    duration: toSeconds(page?.duration),
                });
            }
            continue;
        }

        items.push({
            itemKey: `bilibili:video:${bvid}`,
            url: `https://www.bilibili.com/video/${bvid}`,
            title: episodeTitle,
            duration: toSeconds(
                episodeData?.duration ?? ep?.page?.duration ?? ep?.duration ?? ep?.arc?.duration,
            ),
        });
    }

    const uniqueItems = uniqBy(items, (i) => i.url);

    if (!expandedPages || uniqueItems.length <= 1) return;
    if (hasLongBilibiliCollectionItem(uniqueItems)) {
        return buildBilibiliLongCollectionError();
    }

    return {
        service: "bilibili",
        kind: "bilibili-ugc-season-pages",
        collectionKey: currentSection.id
            ? buildCollectionKey("bilibili", "ugc-section-pages", currentSection.id)
            : seasonId
                ? buildCollectionKey("bilibili", "ugc-season-pages", seasonId)
            : undefined,
        title: currentSection.title || season.title,
        items: uniqueItems,
    };
};

const bilibiliMultiPageFromView = (data) => {
    const pages = data?.pages;
    const bvid = data?.bvid;

    if (!bvid || !Array.isArray(pages) || pages.length <= 1) return;

    const bvidString = toStringId(bvid);
    const items = pages
        .map((page) => ({
            itemKey:
                typeof page?.page === "number" && bvidString
                    ? `bilibili:video:${bvidString}:p=${page.page}`
                    : undefined,
            url:
                typeof page?.page === "number"
                    ? `https://www.bilibili.com/video/${bvid}?p=${page.page}`
                    : undefined,
            title: page?.part,
            duration: toSeconds(page?.duration),
        }))
        .filter((item) => item.url);

    if (items.length <= 1) return;
    if (hasLongBilibiliCollectionItem(items)) {
        return buildBilibiliLongCollectionError();
    }

    return {
        service: "bilibili",
        kind: "bilibili-multi-page",
        collectionKey: bvidString
            ? buildCollectionKey("bilibili", "multi-page", bvidString)
            : undefined,
        title: data?.title,
        items: uniqBy(items, (i) => i.url),
    };
};

const bilibiliSingleFromView = (data, fallbackId, partId) => {
    const canonicalBvid = data?.bvid || fallbackId;
    if (!canonicalBvid) return;

    const selectedPage = (() => {
        if (!Array.isArray(data?.pages) || !data.pages.length) return null;

        if (partId) {
            return data.pages.find((page) => String(page?.page) === String(partId)) || null;
        }

        if (data?.cid) {
            return data.pages.find((page) => String(page?.cid) === String(data.cid)) || data.pages[0];
        }

        return data.pages[0];
    })();
    const itemUrl = new URL(`https://www.bilibili.com/video/${canonicalBvid}`);
    if (selectedPage?.page) {
        itemUrl.searchParams.set("p", String(selectedPage.page));
    }

    return {
        service: "bilibili",
        kind: "single",
        title: data?.title,
        items: [
            {
                url: itemUrl.toString(),
                duration: toSeconds(selectedPage?.duration ?? data?.duration),
            },
        ],
    };
};

const bilibiliUgcSeasonFromSpace = async ({ mid, seasonId }) => {
    const pageSize = 30;

    const allArchives = [];
    let pageNum = 1;
    let total = Infinity;

    while ((pageNum - 1) * pageSize < total && pageNum < 200) {
        const url = new URL(
            "https://api.bilibili.com/x/polymer/web-space/seasons_archives_list"
        );
        url.searchParams.set("mid", String(mid));
        url.searchParams.set("season_id", String(seasonId));
        url.searchParams.set("page_num", String(pageNum));
        url.searchParams.set("page_size", String(pageSize));

        const json = await fetchBilibiliApi(url, {
            referer: `https://space.bilibili.com/${mid}`,
        });

        if (!json?.data || json?.code !== 0) break;

        const meta = json.data.meta;
        const archives = json.data.archives ?? [];
        const page = json.data.page;

        total = page?.total ?? meta?.total ?? total;

        for (const a of archives) {
            if (!a?.bvid) continue;
            allArchives.push({
                itemKey: `bilibili:video:${a.bvid}`,
                url: `https://www.bilibili.com/video/${a.bvid}`,
                title: a.title,
                duration: toSeconds(a?.duration),
            });
        }

        if (!archives.length) break;
        pageNum += 1;
    }

    const items = uniqBy(allArchives, (i) => i.url);

    if (items.length <= 1) return;
    if (hasLongBilibiliCollectionItem(items)) {
        return buildBilibiliLongCollectionError();
    }

    // Fetch meta from the first page (already done) is best effort; if missing, we still return items.
    const metaUrl = new URL(
        "https://api.bilibili.com/x/polymer/web-space/seasons_archives_list"
    );
    metaUrl.searchParams.set("mid", String(mid));
    metaUrl.searchParams.set("season_id", String(seasonId));
    metaUrl.searchParams.set("page_num", "1");
    metaUrl.searchParams.set("page_size", "1");

    const metaJson = await fetchBilibiliApi(metaUrl, {
        referer: `https://space.bilibili.com/${mid}`,
    });

    const title = metaJson?.data?.meta?.name || metaJson?.data?.meta?.title;

    return {
        service: "bilibili",
        kind: "bilibili-ugc-season",
        collectionKey: seasonId
            ? buildCollectionKey("bilibili", "ugc-season", String(seasonId))
            : undefined,
        title,
        items,
    };
};

const bilibiliMediaList = async ({ mediaId }) => {
    const pageSize = 20;
    const allItems = [];
    let title;
    let totalCount;

    for (
        let pageNum = 1;
        allItems.length < BILIBILI_MEDIA_LIST_EXPAND_LIMIT;
        pageNum += 1
    ) {
        const listUrl = new URL(
            "https://api.bilibili.com/x/v3/fav/resource/list",
        );
        listUrl.searchParams.set("media_id", String(mediaId));
        listUrl.searchParams.set("pn", String(pageNum));
        listUrl.searchParams.set("ps", String(pageSize));

        const json = await fetchBilibiliApi(listUrl, {
            referer: `https://www.bilibili.com/list/ml${mediaId}`,
            timeoutMs: DEFAULT_TIMEOUT_MS,
        });

        if (json?.code !== 0 || !json?.data) break;

        title ||= json.data?.info?.title;
        totalCount ??= Number(json.data?.info?.media_count) || undefined;

        const medias = Array.isArray(json.data?.medias)
            ? json.data.medias
            : [];
        for (const media of medias) {
            const bvid = toStringId(media?.bvid);
            if (!bvid) continue;
            allItems.push({
                itemKey: `bilibili:video:${bvid}`,
                url: `https://www.bilibili.com/video/${bvid}`,
                title: media?.title,
                duration: toSeconds(media?.duration),
            });
            if (allItems.length >= BILIBILI_MEDIA_LIST_EXPAND_LIMIT) break;
        }

        if (!medias.length || json.data?.has_more !== true) break;
    }

    const items = uniqBy(allItems, (item) => item.url);
    if (!items.length) return;

    return {
        service: "bilibili",
        kind: "bilibili-media-list",
        collectionKey: buildCollectionKey(
            "bilibili",
            "media-list",
            String(mediaId),
        ),
        title,
        totalCount,
        truncated: typeof totalCount === "number" && totalCount > items.length,
        items,
    };
};

const expandBilibili = async (inputUrl) => {
    let inputParsed;
    try {
        inputParsed = new URL(inputUrl);
    } catch {
        return {
            service: "bilibili",
            kind: "single",
            items: [{ url: inputUrl }],
        };
    }

    const finalUrlString = inputParsed.hostname === "b23.tv"
        ? await resolveFinalURL(inputUrl)
        : inputUrl;

    let url;
    try {
        url = new URL(finalUrlString);
    } catch {
        return {
            service: "bilibili",
            kind: "single",
            items: [{ url: inputUrl }],
        };
    }

    // The newer creator-wide player uses /list/:mid for every item and stores
    // the selected video's identity in bvid/oid. Resolve only that current
    // video; never interpret this page as a request for the creator's archive.
    if (/^\/list\/\d+\/?$/i.test(url.pathname)) {
        const selectedBvid = String(url.searchParams.get("bvid") || "").trim();
        const selectedAid = String(url.searchParams.get("oid") || "").trim();
        const selectedId = /^BV[0-9A-Za-z]+$/i.test(selectedBvid)
            ? selectedBvid
            : /^\d+$/.test(selectedAid)
                ? selectedAid
                : null;

        if (!selectedId) {
            return {
                service: "bilibili",
                kind: "error",
                error: {
                    code: "error.api.bilibili.list.missing_video",
                },
            };
        }

        const selectedUrl = new URL(`https://www.bilibili.com/video/${selectedId}`);
        const partId = String(url.searchParams.get("p") || "").trim();
        if (/^\d+$/.test(partId)) selectedUrl.searchParams.set("p", partId);
        return expandBilibili(selectedUrl.toString());
    }

    // These are alternate entry points for the same Bilibili media list:
    // - /list/ml:id is the legacy desktop player
    // - /medialist/play/ml:id is an older desktop entry point
    // - m.bilibili.com/playlist/pl:id is the mobile sharing URL
    // The selected video may be carried in the query string even though the
    // pathname itself does not contain a downloadable video id.
    const mediaListMatch = url.pathname.match(
        /^\/(?:list\/ml|medialist\/play\/ml|playlist\/pl)(\d+)\/?$/i,
    );
    if (mediaListMatch) {
        const selectedBvid = url.searchParams.get("bvid");
        const selectedAid = url.searchParams.get("oid");
        const selectedId = selectedBvid || (
            selectedAid && /^\d+$/.test(selectedAid)
                ? selectedAid
                : null
        );

        if (selectedId) {
            const selectedUrl = new URL(
                `https://www.bilibili.com/video/${selectedId}`,
            );
            const partId = url.searchParams.get("p");
            if (partId && /^\d+$/.test(partId)) {
                selectedUrl.searchParams.set("p", partId);
            }
            return expandBilibili(selectedUrl.toString());
        }

        const mediaList = await bilibiliMediaList({
            mediaId: mediaListMatch[1],
        });
        if (mediaList) return mediaList;
    }

    // /video/:id
    const videoMatch = url.pathname.match(/^\/video\/([^/]+)\/?$/);
    if (videoMatch) {
        const id = videoMatch[1];
        const view = await bilibiliView({ id });
        const data = view?.code === 0 ? view?.data : null;

        if (data) {
            const partId = url.searchParams.get("p");
            const currentSingle = bilibiliSingleFromView(data, id, partId);
            const currentDuration = currentSingle?.items?.[0]?.duration;
            if (
                typeof currentDuration === "number" &&
                currentDuration >= BILIBILI_LONG_VIDEO_COLLECTION_LIMIT_SECONDS
            ) {
                return currentSingle;
            }

            if (partId) {
                const multi = bilibiliMultiPageFromView(data);
                if (multi?.error) return currentSingle;
                if (multi) {
                    const selectedItemKey = `bilibili:video:${data.bvid || id}:p=${partId}`;
                    return {
                        ...multi,
                        currentUrl: currentSingle?.items?.[0]?.url,
                        items: sliceCollectionFromItemKey(
                            multi.items,
                            selectedItemKey,
                            currentSingle?.items?.[0],
                        ),
                    };
                }
            }

            // A video URL can reveal its surrounding UGC season. Keep batch
            // expansion when every item is within the limit. If a long item is
            // found, fall back to the exact video/page the user submitted; only
            // explicit collection URLs should surface the collection error.
            const season = await bilibiliUgcSeasonFromView(data);

            const seasonPages = await bilibiliUgcSeasonPagesFromView(data);
            if (seasonPages && !seasonPages.error) return { ...seasonPages, currentUrl: currentSingle?.items?.[0]?.url };

            const multi = bilibiliMultiPageFromView(data);
            if (multi?.error) return currentSingle;
            if (multi) return { ...multi, currentUrl: currentSingle?.items?.[0]?.url };

            if (season && !season.error) return { ...season, currentUrl: currentSingle?.items?.[0]?.url };

            return currentSingle;
        }

        return {
            service: "bilibili",
            kind: "single",
            items: [{ url: finalUrlString }],
        };
    }

    // space.bilibili.com/:mid/channel/collectiondetail?sid=:sid
    // space.bilibili.com/:mid/lists/:sid
    if (url.hostname === "space.bilibili.com") {
        const parts = url.pathname.split("/").filter(Boolean);
        const mid = parts?.[0];
        const channelPage = parts?.slice(1).join("/") || "";
        const listPageSid = parts?.[1] === "lists" ? parts?.[2] : undefined;
        const sid = url.searchParams.get("sid") || listPageSid;

        if (
            mid &&
            sid &&
            (channelPage === "channel/collectiondetail" || parts?.[1] === "lists")
        ) {
            const season = await bilibiliUgcSeasonFromSpace({
                mid,
                seasonId: sid,
            });
            if (season) return season;
        }
    }

    return {
        service: "bilibili",
        kind: "single",
        items: [{ url: finalUrlString }],
    };
};

const expandDouyin = async (inputUrl) => {
    let url;
    try {
        url = new URL(inputUrl);
    } catch {
        return {
            service: "douyin",
            kind: "single",
            items: [{ url: inputUrl }],
        };
    }

    // Explicit mix detail and collection URLs can be expanded directly.
    const explicitMixId = extractDouyinMixId(inputUrl);
    if (explicitMixId) {
        const [title, items] = await Promise.all([
            fetchDouyinMixTitle(explicitMixId),
            fetchDouyinMixItems(explicitMixId),
        ]);

        if (items.length > 1) {
            return {
                service: "douyin",
                kind: "douyin-mix",
                collectionKey: buildCollectionKey("douyin", "mix", explicitMixId),
                title,
                items,
            };
        }

        return {
            service: "douyin",
            kind: "single",
            items: [{ url: inputUrl }],
        };
    }

    let videoId = extractDouyinVideoId(inputUrl);

    if (!videoId && url.hostname === "v.douyin.com") {
        const parts = url.pathname.split("/").filter(Boolean);
        const shortLink = parts?.[0];
        if (shortLink) {
            const finalUrl = await resolveDouyinShortLink(shortLink);
            if (extractDouyinMixId(finalUrl)) {
                return expandDouyin(finalUrl);
            }
            videoId = extractDouyinVideoId(finalUrl);
        }
    } else if (!videoId && url.pathname.startsWith("/_shortLink/")) {
        const parts = url.pathname.split("/").filter(Boolean);
        const shortLink = parts?.[1];
        if (shortLink) {
            const finalUrl = await resolveDouyinShortLink(shortLink);
            if (extractDouyinMixId(finalUrl)) {
                return expandDouyin(finalUrl);
            }
            videoId = extractDouyinVideoId(finalUrl);
        }
    }

    if (!videoId) {
        return {
            service: "douyin",
            kind: "single",
            items: [{ url: inputUrl }],
        };
    }

    const shareUrl = `https://www.iesdouyin.com/share/video/${videoId}`;
    const html = await fetch(shareUrl, {
        headers: { "user-agent": DOUYIN_MOBILE_UA },
        signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
    })
        .then((r) => (r.ok ? r.text() : null))
        .catch(() => null);

    if (!html) {
        return {
            service: "douyin",
            kind: "single",
            items: [{ url: inputUrl }],
        };
    }

    const data = parseDouyinShareData(html);
    const loaderData = data?.loaderData;

    if (!loaderData) {
        return {
            service: "douyin",
            kind: "single",
            items: [{ url: inputUrl }],
        };
    }

    const videoPageKey = Object.keys(loaderData).find(
        (k) => k.includes("video_") && k.includes("/page"),
    );

    const item =
        videoPageKey && loaderData[videoPageKey]?.videoInfoRes?.item_list
            ? loaderData[videoPageKey].videoInfoRes.item_list[0]
            : null;

    const canonicalUrl = `https://www.douyin.com/video/${videoId}`;

    if (!item) {
        return {
            service: "douyin",
            kind: "single",
            items: [{ url: canonicalUrl }],
        };
    }

    const detailItem = item?.mix_info?.mix_id
        ? null
        : await fetchDouyinWebAwemeDetail(videoId);
    const enrichedItem = detailItem || item;
    const mixId = enrichedItem?.mix_info?.mix_id;
    if (!mixId) {
        const title = buildDouyinItemTitle(enrichedItem) || enrichedItem?.desc || item?.desc;
        return {
            service: "douyin",
            kind: "single",
            title,
            items: [
                {
                    url: canonicalUrl,
                    title,
                    duration: toSecondsMaybeMs(
                        enrichedItem?.video?.duration ?? enrichedItem?.duration ?? item?.video?.duration ?? item?.duration,
                    ),
                },
            ],
        };
    }

    const expandedItems = sliceCollectionFromItemKey(
        await fetchDouyinMixItems(mixId),
        `douyin:video:${videoId}`,
        {
            itemKey: `douyin:video:${videoId}`,
            url: canonicalUrl,
            title: buildDouyinItemTitle(enrichedItem),
            duration: toSecondsMaybeMs(
                enrichedItem?.video?.duration ?? enrichedItem?.duration,
            ),
        },
    );

    if (expandedItems.length <= 1) {
        return {
            service: "douyin",
            kind: "single",
            title: item?.desc,
            items: [{ url: canonicalUrl }],
        };
    }

    return {
        service: "douyin",
        kind: "douyin-mix",
        collectionKey: buildCollectionKey("douyin", "mix", String(mixId)),
        currentUrl: canonicalUrl,
        title: enrichedItem?.mix_info?.mix_name,
        items: expandedItems,
    };
};

const expandTikTokPlaylist = async (playlistId, sourceUrl) => {
    const items = await fetchTikTokPlaylistItems(playlistId);
    if (items.length > 1) {
        let title;
        try {
            const firstUrl = items[0]?.url ? new URL(items[0].url) : null;
            const match = firstUrl?.pathname?.match(/^\/@([^/]+)\//);
            if (match?.[1]) title = `@${match[1]} playlist`;
        } catch {
            // ignore
        }

        return {
            service: "tiktok",
            kind: "tiktok-playlist",
            collectionKey: buildCollectionKey(
                "tiktok",
                "playlist",
                String(playlistId),
            ),
            title,
            items,
        };
    }

    return {
        service: "tiktok",
        kind: "single",
        items: [{ url: sourceUrl }],
    };
};

const expandTikTok = async (inputUrl) => {
    if (isTikTokSharedCollectionUrl(inputUrl)) {
        return {
            service: "tiktok",
            kind: "tiktok-shared-collection",
            error: { code: "error.api.tiktok.collection.unsupported" },
        };
    }

    const playlistIdFromUrl = extractTikTokPlaylistId(inputUrl);
    if (playlistIdFromUrl) {
        return expandTikTokPlaylist(playlistIdFromUrl, inputUrl);
    }

    let postId = extractTikTokVideoId(inputUrl);

    if (!postId) {
        // Attempt resolving short-link style URLs (vt/vm/t) into a canonical video link.
        const resolved = await resolveTikTokShortLink(inputUrl);
        if (resolved) {
            if (isTikTokSharedCollectionUrl(resolved)) {
                return {
                    service: "tiktok",
                    kind: "tiktok-shared-collection",
                    error: { code: "error.api.tiktok.collection.unsupported" },
                };
            }

            const resolvedPlaylistId = extractTikTokPlaylistId(resolved);
            if (resolvedPlaylistId) {
                return expandTikTokPlaylist(resolvedPlaylistId, resolved);
            }
            postId = extractTikTokVideoId(resolved);
        }
    }

    if (!postId) {
        return {
            service: "tiktok",
            kind: "single",
            items: [{ url: inputUrl }],
        };
    }

    const detail = await fetchTikTokVideoDetail(postId);
    if (detail?.error) {
        return {
            service: "tiktok",
            kind: "single",
            items: [{ url: inputUrl }],
        };
    }

    const item = detail?.item;
    const authorId = item?.author?.uniqueId;
    const canonicalUrl = authorId
        ? `https://www.tiktok.com/@${authorId}/video/${postId}`
        : `https://www.tiktok.com/@i/video/${postId}`;

    const playlistId = item?.playlistId;
    if (!playlistId) {
        return {
            service: "tiktok",
            kind: "single",
            title: item?.desc,
            items: [
                {
                    url: canonicalUrl,
                    title: item?.desc,
                    duration: toSeconds(item?.video?.duration ?? item?.music?.duration),
                },
            ],
        };
    }

    const playlistItems = await fetchTikTokPlaylistItems(playlistId);

    if (playlistItems.length <= 1) {
        return {
            service: "tiktok",
            kind: "single",
            title: item?.desc,
            items: [{ url: canonicalUrl }],
        };
    }

    return {
        service: "tiktok",
        kind: "tiktok-playlist",
        collectionKey: buildCollectionKey("tiktok", "playlist", String(playlistId)),
        currentUrl: canonicalUrl,
        title: authorId ? `@${authorId} playlist` : undefined,
        items: playlistItems,
    };
};

const expandYouTube = async (inputUrl) => {
    const playlistId = extractYouTubePlaylistId(inputUrl);

    if (!playlistId || isBlockedYouTubePlaylistId(playlistId)) {
        return {
            service: "youtube",
            kind: "single",
            items: [{ url: inputUrl }],
        };
    }

    const browserCookieHeader = getCookie("youtube")?.toString() || "";
    const attempts = [
        { cookieHeader: "" },
        ...(browserCookieHeader ? [{ cookieHeader: browserCookieHeader }] : []),
    ];

    for (const attempt of attempts) {
        const playlistInfo = await fetchYouTubePlaylistInfo({
            inputUrl,
            cookieHeader: attempt.cookieHeader,
        });

        const entries = Array.isArray(playlistInfo?.entries) ? playlistInfo.entries : [];
        const items = uniqBy(
            entries
                .map((entry, index) => {
                    const id = toStringId(entry?.id);
                    const url = normalizeYouTubeEntryUrl(entry);
                    if (!url) return null;

                    return {
                        itemKey: id ? `youtube:video:${id}` : undefined,
                        url,
                        playlistPosition: Number.isSafeInteger(entry?.playlist_index) && entry.playlist_index > 0
                            ? entry.playlist_index : index + 1,
                        title:
                            typeof entry?.title === "string" && entry.title.trim()
                                ? entry.title.trim()
                                : undefined,
                        duration: toSeconds(entry?.duration),
                    };
                })
                .filter(Boolean),
            (item) => item.url,
        );

        if (items.length > 0) {
            const resolvedPlaylistId = toStringId(playlistInfo?.id) || playlistId;
            const title =
                typeof playlistInfo?.title === "string" && playlistInfo.title.trim()
                    ? playlistInfo.title.trim()
                    : undefined;

            return {
                service: "youtube",
                kind: "youtube-playlist",
                collectionKey: resolvedPlaylistId
                    ? buildCollectionKey("youtube", "playlist", resolvedPlaylistId)
                    : undefined,
                title,
                items,
            };
        }
    }

    return {
        service: "youtube",
        kind: "single",
        items: [{ url: inputUrl }],
    };
};

export const expandURL = async (url) => {
    let input = String(url || "");
    let parsed;
    try {
        parsed = new URL(input);
        const canonical = normalizeTikTokShortLinkAlias(parsed);
        if (canonical !== parsed) {
            parsed = canonical;
            input = canonical.toString();
        }
    } catch {
        return {
            service: undefined,
            kind: "single",
            items: [],
        };
    }

    if (isPodcastFeedCandidate(parsed)) {
        const podcast = await buildPodcastExpandResult(input).catch(() => null);
        if (podcast) return podcast;
    }

    if (["aparat.com", "www.aparat.com", "shorts.aparat.com"].includes(parsed.hostname)) {
        if (/^\/playlist\/\d{1,20}\/?$/.test(parsed.pathname)
            || (/^\/v\/[a-zA-Z0-9]{1,32}\/?$/.test(parsed.pathname) && /^\d{1,20}$/.test(parsed.searchParams.get("playlist") || ""))) {
            const upstream = await requestAparatUpstream({ url: input }, { expand: true });
            if (upstream) return upstream.body;
        }
        return expandAparat(input);
    }

    if (isBilibiliHost(parsed.hostname)) {
        return expandBilibili(input);
    }

    if (isDouyinHost(parsed.hostname)) {
        return expandDouyin(input);
    }

    if (isTikTokHost(parsed.hostname)) {
        return expandTikTok(input);
    }

    if (isYouTubeHost(parsed.hostname)) {
        return expandYouTube(input);
    }

    return {
        service: undefined,
        kind: "single",
        items: [{ url: input }],
    };
};
