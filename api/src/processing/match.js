import { strict as assert } from "node:assert";

import { env } from "../config.js";
import { createResponse } from "../processing/request.js";
import { createStream } from "../stream/manage.js";
import { requestUpstream } from "./upstream/request.js";
import { requestYoutubeUpstream } from "./upstream/youtube.js";
import { getYoutubeUpstreamDurationError } from "./youtube-duration.js";
import { validateYoutubeClipRange } from "./youtube-clip-range.js";
import { hasFreeClipSlot } from "../stream/youtube-clip-slots.js";

import { testers } from "./service-patterns.js";
import matchAction from "./match-action.js";

import { friendlyServiceName } from "./service-alias.js";

import amazon from "./services/amazon.js";
import youporn from "./services/youporn.js";
import analdin from "./services/analdin.js";
import bilibili from "./services/bilibili.js";
import bilibiliCdn from "./services/bilibili-cdn.js";
import bjnews from "./services/bjnews.js";
import newsHtml from "./services/news-html.js";
import cctv from "./services/cctv.js";
import reddit from "./services/reddit.js";
import twitter from "./services/twitter.js";
import youtube from "./services/youtube.js";
import vk from "./services/vk.js";
import ok from "./services/ok.js";
import tiktok from "./services/tiktok.js";
import tumblr from "./services/tumblr.js";
import vimeo from "./services/vimeo.js";
import soundcloud from "./services/soundcloud.js";
import instagram from "./services/instagram.js";
import pinterest from "./services/pinterest.js";
import podcast from "./services/podcast.js";
import streamable from "./services/streamable.js";
import twitch from "./services/twitch.js";
import rutube from "./services/rutube.js";
import dailymotion from "./services/dailymotion.js";
import deeplearningai from "./services/deeplearningai.js";
import suno from "./services/suno.js";
import aparat from "./services/aparat.js";
import { requestAparatUpstream } from "./aparat-upstream.js";
import {
    isBilibiliDirectRedirect,
    shouldTryBilibiliUpstreamFallback,
} from "./bilibili-upstream-fallback.js";
import magnific from "./services/magnific.js";
import xinpianchang from "./services/xinpianchang.js";
import snapchat from "./services/snapchat.js";
import sooplive from "./services/sooplive.js";
import loom from "./services/loom.js";
import facebook from "./services/facebook.js";
import threads from "./services/threads.js";
import haokan from "./services/haokan.js";
import bluesky from "./services/bluesky.js";
import xiaohongshu from "./services/xiaohongshu.js";
import newgrounds from "./services/newgrounds.js";
import niconico from "./services/niconico.js";
import douyin from "./services/douyin.js";
import kuaishou from "./services/kuaishou.js";
import kugou from "./services/kugou.js";
import naver from "./services/naver.js";
import toutiao from "./services/toutiao.js";
import weibo from "./services/weibo.js";
import zhshjn from "./services/zhshjn.js";
import wechatChannels from "./services/wechat-channels.js";
import tencentVideo from "./services/tencent-video.js";
import iqiyi from "./services/iqiyi.js";

let freebind;
const twitterUpstreamFallbackErrors = new Set([
    "content.post.age",
    "content.post.private",
    "content.post.unavailable",
    "fetch.empty",
]);
// TWITTER_UPSTREAM_URLS pins the Twitter fallback to the node(s) holding the
// logged-in X cookie; undefined lets every eligible global node be used.
export const twitterUpstreamOrigins = () =>
    env.twitterUpstreamURLs?.length ? env.twitterUpstreamURLs : undefined;
const tiktokUpstreamFallbackErrors = new Set([
    "fetch.fail",
    "fetch.empty",
    "content.post.unavailable",
    "content.post.age",
]);
const vimeoUpstreamFallbackErrors = new Set([
    "fetch.fail",
    "fetch.empty",
    "content.video.unavailable",
]);
const redditUpstreamFallbackErrors = new Set([
    "fetch.short_link",
    "fetch.fail",
    "fetch.empty",
]);
const isUpstreamServer = (() => {
    const raw = String(process.env.IS_UPSTREAM_SERVER || "").toLowerCase().trim();
    return raw === "true" || raw === "1";
})();

const getRequestHost = (payload) => {
    try {
        if (payload instanceof URL) {
            return payload.hostname.toLowerCase();
        }

        if (payload && typeof payload === "object") {
            if (payload.url instanceof URL) {
                return payload.url.hostname.toLowerCase();
            }

            if (typeof payload.url === "string") {
                return new URL(payload.url).hostname.toLowerCase();
            }
        }

        const raw = String(payload || "");
        return new URL(raw).hostname.toLowerCase();
    } catch {
        return "";
    }
};

const isYouTubeHost = (host) =>
    host === "youtu.be"
    || host === "youtube.com"
    || host.endsWith(".youtube.com");

const shouldWrapUpstreamTunnelLocally = (payload, value) => {
    if (typeof value !== "string") return false;

    let parsed;
    try {
        parsed = new URL(value);
    } catch {
        return false;
    }

    if (parsed.pathname !== "/tunnel") {
        return false;
    }

    const requestHost = getRequestHost(payload);
    return requestHost === "vimeo.com" || requestHost.endsWith(".vimeo.com");
};

const requestUpstreamCobalt = async (payload, options = {}) => {
    if (isUpstreamServer) {
        return null;
    }

    const configuredTimeoutMs =
        typeof env.upstreamTimeoutMs === "number"
        && Number.isFinite(env.upstreamTimeoutMs)
        && env.upstreamTimeoutMs > 0
            ? env.upstreamTimeoutMs
            : 12000;
    const timeoutMs = options.timeoutMs || configuredTimeoutMs;

    const request = isYouTubeHost(getRequestHost(payload)) ? requestYoutubeUpstream : requestUpstream;
    const upstream = await request({
        payload,
        service: getRequestHost(payload) || "download",
        timeoutMs: isYouTubeHost(getRequestHost(payload))
            ? Math.max(timeoutMs, env.upstreamYoutubeHeadersTimeoutMs)
            : timeoutMs,
        bodyTimeoutMs: options.bodyTimeoutMs || env.upstreamBodyTimeoutMs,
        maxAttempts: options.maxAttempts,
        allowedUpstreamOrigins: options.allowedUpstreamOrigins,
        returnFailureResponse: options.returnFailureResponse !== false,
    });

    if (!upstream?.body) {
        return null;
    }

    try {
        const body = upstream.body;
        if (options.durationOnly) {
            return { body: { duration: body.duration ?? body.error?.context?.sourceDuration } };
        }
        if (isYouTubeHost(getRequestHost(payload))) {
            const durationError = payload.youtubeFull360 ? null : getYoutubeUpstreamDurationError(body);
            if (durationError) {
                return createResponse("error", durationError);
            }
        }
        const upstreamOrigin = upstream.upstreamOrigin;
        const normalizeTunnelUrl = (value) => {
            if (typeof value !== "string") return value;

            let parsed;
            try {
                parsed = new URL(value, upstreamOrigin);
            } catch {
                return value;
            }

            if (parsed.pathname !== "/tunnel") {
                return value;
            }

            return new URL(
                parsed.pathname + parsed.search + parsed.hash,
                upstreamOrigin,
            ).toString();
        };

        const wrapUpstreamTunnel = (value, filename, serviceHint) => {
            const normalizedValue = normalizeTunnelUrl(value);
            if (!shouldWrapUpstreamTunnelLocally(payload, normalizedValue)) {
                return normalizedValue;
            }

            return createStream({
                type: "proxy",
                url: normalizedValue,
                service: serviceHint || "upstream",
                filename: typeof filename === "string" && filename.trim()
                    ? filename
                    : "download.bin",
            });
        };

        const normalizedBody = (() => {
            if (!body || typeof body !== "object") return body;

            if (body.status === "tunnel" || body.status === "redirect") {
                return {
                    ...body,
                    url: wrapUpstreamTunnel(body.url, body.filename, body.service),
                };
            }

            if (body.status === "picker" && Array.isArray(body.picker)) {
                return {
                    ...body,
                    picker: body.picker.map((item) => ({
                        ...item,
                        url: normalizeTunnelUrl(item?.url),
                    })),
                };
            }

            if (body.status === "local-processing" && Array.isArray(body.tunnel)) {
                return {
                    ...body,
                    tunnel: body.tunnel.map((item) => normalizeTunnelUrl(item)),
                    fallback: body.fallback?.url
                        ? {
                            ...body.fallback,
                            url: wrapUpstreamTunnel(body.fallback.url, body.fallback.filename, body.service),
                        }
                        : body.fallback,
                };
            }

            if (body.status === "picker" && Array.isArray(body.picker)) {
                return {
                    ...body,
                    audio: typeof body.audio === "string" ? normalizeTunnelUrl(body.audio) : body.audio,
                    picker: body.picker.map((item) => {
                        if (!item || typeof item !== "object") return item;
                        return {
                            ...item,
                            url: normalizeTunnelUrl(item.url),
                        };
                    }),
                };
            }

            if (body.status === "picker" && typeof body.audio === "string") {
                return {
                    ...body,
                    audio: normalizeTunnelUrl(body.audio),
                };
            }

            return body;
        })();

        return { status: upstream.status, body: normalizedBody };
    } catch {
        return null;
    }
};

export default async function({ host, patternMatch, params, authType, durationOnly = false }) {
    const { url } = params;
    assert(url instanceof URL);
    let dispatcher, requestIP;

    if (env.freebindCIDR) {
        if (!freebind) {
            freebind = await import('freebind');
        }

        requestIP = freebind.ip.random(env.freebindCIDR);
        dispatcher = freebind.dispatcherFromIP(requestIP, { strict: false });
    }

    try {
        let r,
            isAudioOnly = params.downloadMode === "audio",
            isAudioMuted = params.downloadMode === "mute";

        if (params.youtubeClip && (host !== "youtube" || params.batch === true
            || !validateYoutubeClipRange(params.youtubeClip, params.youtubeClip.end, env.durationLimit))) {
            return createResponse("error", { code: "error.api.youtube.clip.invalid" });
        }
        if (params.youtubeFull360 && (host !== "youtube" || params.batch === true || params.youtubeClip
            || isAudioOnly || isAudioMuted || params.subtitleLang || params.youtubeHLS)) {
            return createResponse("error", { code: "error.api.youtube.full360.unsupported" });
        }

        if (!testers[host]) {
            return createResponse("error", {
                code: "error.api.service.unsupported"
            });
        }
        if (!(testers[host](patternMatch))) {
            return createResponse("error", {
                code: "error.api.link.unsupported",
                context: {
                    service: friendlyServiceName(host),
                }
            });
        }

        // youtubeHLS will be fully removed in the future
        let youtubeHLS = params.youtubeHLS;
        const hlsEnv = env.enableDeprecatedYoutubeHls;

        if (hlsEnv === "never" || (hlsEnv === "key" && authType !== "key")) {
            youtubeHLS = false;
        }

        const subtitleLang =
            params.subtitleLang !== "none" ? params.subtitleLang : undefined;

        switch (host) {
            case "youporn":
                r = await youporn({ ...patternMatch, quality: params.videoQuality, isAudioOnly, isAudioMuted });
                break;
            case "amazon":
                r = await amazon({
                    id: patternMatch.id,
                    quality: params.videoQuality,
                    url,
                });
                break;

            case "analdin":
                r = await analdin({
                    id: patternMatch.id,
                });
                break;

            case "bjnews":
                r = await bjnews({
                    ...patternMatch,
                    url,
                });
                break;

            case "ourjiangsu":
                r = await newsHtml({
                    ...patternMatch,
                    url,
                    service: "ourjiangsu",
                });
                break;

            case "twitter":
                r = await twitter({
                    id: patternMatch.id,
                    index: patternMatch.index - 1,
                    alwaysProxy: params.alwaysProxy,
                    dispatcher,
                    subtitleLang
                });
                break;

            case "vk":
                r = await vk({
                    ownerId: patternMatch.ownerId,
                    videoId: patternMatch.videoId,
                    accessKey: patternMatch.accessKey,
                    quality: params.videoQuality,
                    subtitleLang,
                });
                break;

            case "ok":
                r = await ok({
                    id: patternMatch.id,
                    quality: params.videoQuality
                });
                break;

            case "bilibili":
                // Extract on this server. Bilibili's API answers the domestic
                // upstream with HTTP 412 (risk control), so trying it first only
                // added about 1.2 s; candidate URLs already prefer domestic CDN
                // hosts, so users in China still download from mainland nodes.
                r = await bilibili({
                    ...patternMatch,
                    durationOnly,
                    filenameTitle: params.batch ? params.filenameTitle : undefined,
                    preferProgressiveMp4: !isAudioOnly && !isAudioMuted,
                    forceProgressiveMp4: params.bilibiliDirectBridge === true,
                });

                // Only after local extraction fails (for example when
                // Bilibili's risk control blocks this server): ask an upstream
                // once and accept only a CDN redirect, never its tunnel.
                if (shouldTryBilibiliUpstreamFallback({ result: r, params, isUpstreamServer })) {
                    const startedAt = Date.now();
                    const upstreamDirect = await requestUpstreamCobalt(params, {
                        timeoutMs: 8000,
                        maxAttempts: 2,
                        returnFailureResponse: false,
                    });
                    const accepted = isBilibiliDirectRedirect(upstreamDirect?.body);
                    console.log(
                        `[bilibili] upstream fallback after local error=${r.error} accepted=${accepted} upstream_status=${upstreamDirect?.body?.status ?? "none"} elapsed_ms=${Date.now() - startedAt}`,
                    );
                    if (accepted) {
                        return upstreamDirect;
                    }
                }
                break;

            case "bilibili_cdn":
                r = await bilibiliCdn({ url });
                break;

            case "cctv":
                r = await cctv({
                    ...patternMatch,
                    quality: params.videoQuality,
                    url,
                });
                break;

            case "tencent_video":
                if (!isUpstreamServer) {
                    const upstream = await requestUpstreamCobalt(params, {
                        returnFailureResponse: false,
                    });
                    const upstreamBody = upstream?.body;
                    if (
                        upstreamBody?.status === "redirect" &&
                        upstreamBody?.service === "tencent_video" &&
                        typeof upstreamBody.directUrl === "string" &&
                        upstreamBody.directUrl.length > 0
                    ) {
                        return upstream;
                    }
                }

                r = await tencentVideo({
                    ...patternMatch,
                });
                break;

            case "iqiyi":
                r = await iqiyi({
                    ...patternMatch,
                    quality: params.videoQuality,
                    url,
                });
                break;

            case "wechat_channels":
                if (!isUpstreamServer) {
                    const upstream = await requestUpstreamCobalt(params);
                    if (upstream) return upstream;

                    return createResponse("error", {
                        code: "error.api.fetch.fail",
                        context: {
                            service: friendlyServiceName(host),
                        },
                    });
                }

                r = await wechatChannels({
                    ...patternMatch,
                    url,
                });
                break;

            case "youtube":
                // In API mode, route all YouTube requests to upstream directly.
                // This avoids using API node egress/cookies for YouTube extraction.
                if (!isUpstreamServer) {
                    const upstream = await requestUpstreamCobalt(params, { durationOnly });
                    if (upstream) {
                        return upstream;
                    }

                    return createResponse("error", {
                        code: "error.api.fetch.fail",
                        context: {
                            service: friendlyServiceName(host),
                        },
                    });
                }

                // Answer before extraction, so that another node can win the race
                // or the browser can wait for a free slot.
                if (params.youtubeClip?.mode === "server" && !durationOnly && !hasFreeClipSlot()) {
                    return createResponse("error", { code: "error.api.youtube.clip.busy" });
                }

                let fetchInfo = {
                    dispatcher,
                    id: patternMatch.id.slice(0, 11),
                    quality: params.videoQuality,
                    codec: params.youtubeVideoCodec,
                    container: params.youtubeVideoContainer,
                    isAudioOnly,
                    isAudioMuted,
                    dubLang: params.youtubeDubLang,
                    youtubeHLS,
                    subtitleLang,
                    requestClientIp: params.requestClientIp,
                    traceId: params.traceId,
                    traceReceivedAtMs: params.traceReceivedAtMs,
                    youtubeClip: params.youtubeClip,
                    youtubeFull360: params.youtubeFull360,
                    offerSplit: params.youtubeOfferSplit === true && !durationOnly,
                    autoQuality: params.youtubeAutoQuality === true,
                    autoQualityMaxBytes: params.youtubeAutoQualityMaxBytes,
                }

                if (url.hostname === "music.youtube.com" || isAudioOnly) {
                    fetchInfo.quality = "1080";
                    fetchInfo.codec = "vp9";
                    fetchInfo.isAudioOnly = true;
                    fetchInfo.isAudioMuted = false;

                    if (env.ytAllowBetterAudio && params.youtubeBetterAudio) {
                        fetchInfo.quality = "max";
                    }
                }

                r = await youtube(fetchInfo);
                break;

            case "reddit":
                r = await reddit({
                    ...patternMatch,
                    dispatcher,
                });
                break;

            case "tiktok":
                r = await tiktok({
                    postId: patternMatch.postId,
                    username: patternMatch.user,
                    shortLink: patternMatch.shortLink,
                    url: url.toString(),
                    quality: params.videoQuality,
                    fullAudio: params.tiktokFullAudio,
                    isAudioOnly,
                    h265: params.allowH265,
                    alwaysProxy: params.alwaysProxy,
                    subtitleLang,
                });
                break;

            case "threads":
                r = await threads({
                    ...patternMatch,
                    alwaysProxy: params.alwaysProxy,
                    dispatcher,
                });
                break;

            case "toutiao":
                r = await toutiao({
                    ...patternMatch,
                    quality: params.videoQuality,
                    url,
                });
                break;

            case "weibo":
                r = await weibo({
                    ...patternMatch,
                    quality: params.videoQuality,
                    url,
                });
                break;

            case "tumblr":
                r = await tumblr({
                    id: patternMatch.id,
                    user: patternMatch.user,
                    url
                });
                break;

            case "vimeo":
                r = await vimeo({
                    id: patternMatch.id.slice(0, 11),
                    password: patternMatch.password,
                    quality: params.videoQuality,
                    isAudioOnly,
                    subtitleLang,
                });
                break;

            case "soundcloud":
                isAudioOnly = true;
                isAudioMuted = false;
                r = await soundcloud({
                    ...patternMatch,
                    format: params.audioFormat,
                });
                break;

            case "instagram":
                r = await instagram({
                    ...patternMatch,
                    quality: params.videoQuality,
                    alwaysProxy: params.alwaysProxy,
                    dispatcher
                })
                break;

            case "pinterest":
                r = await pinterest({
                    id: patternMatch.id,
                    shortLink: patternMatch.shortLink || false
                });
                break;

            case "podcast":
                isAudioOnly = true;
                isAudioMuted = false;
                r = await podcast(patternMatch);
                break;

            case "streamable":
                r = await streamable({
                    id: patternMatch.id,
                    quality: params.videoQuality,
                    isAudioOnly,
                });
                break;

            case "twitch":
                r = await twitch({
                    clipId: patternMatch.clip || false,
                    quality: params.videoQuality,
                    isAudioOnly,
                });
                break;

            case "rutube":
                r = await rutube({
                    id: patternMatch.id,
                    yappyId: patternMatch.yappyId,
                    key: patternMatch.key,
                    quality: params.videoQuality,
                    isAudioOnly,
                    subtitleLang,
                });
                break;

            case "dailymotion":
                r = await dailymotion(patternMatch);
                break;

            case "aparat":
                if (!isUpstreamServer) {
                    const direct = await requestAparatUpstream(params);
                    if (direct) return direct;
                }
                r = await aparat({ ...patternMatch, quality: params.videoQuality }, fetch, { failFast: !isUpstreamServer });
                break;

            case "deeplearningai":
                r = await deeplearningai({
                    ...patternMatch,
                    url,
                });
                break;

            case "suno":
                r = await suno({ ...patternMatch, isAudioOnly, isAudioMuted });
                break;

            case "magnific":
                r = await magnific({ url });
                break;

            case "xinpianchang":
                r = await xinpianchang({ ...patternMatch, quality: params.videoQuality });
                break;

            case "douyin":
                r = await douyin({
                    ...patternMatch,
                    filenameTitle: params.batch ? params.filenameTitle : undefined,
                });
                break;

            case "kuaishou":
                r = await kuaishou(patternMatch);
                break;

            case "kugou":
                // Leave room for local fallback within the client's 30s timeout.
                if (!isUpstreamServer && !durationOnly) {
                    const upstream = await requestUpstreamCobalt(params, {
                        timeoutMs: 8000,
                        bodyTimeoutMs: 2000,
                        maxAttempts: 2,
                        returnFailureResponse: false,
                    });
                    // The pool can still return a 503 on a non-retryable timeout.
                    if (upstream && upstream.status !== 503) return upstream;
                }
                r = await kugou(patternMatch);
                break;

            case "snapchat":
                r = await snapchat({
                    ...patternMatch,
                    alwaysProxy: params.alwaysProxy,
                });
                break;

            case "sooplive":
                if (!isUpstreamServer) {
                    const upstream = await requestUpstreamCobalt(params, {
                        timeoutMs: 25000,
                        allowedUpstreamOrigins: (env.upstreamCnURLs || []).slice(0, 1),
                    });
                    if (upstream) return upstream;
                    return createResponse("error", {
                        code: "error.api.upstream.unavailable",
                        context: { service: friendlyServiceName(host) },
                    });
                }
                r = await sooplive({
                    ...patternMatch,
                    quality: params.videoQuality,
                    url,
                });
                break;

            case "loom":
                r = await loom({
                    id: patternMatch.id,
                    subtitleLang,
                });
                break;

            case "facebook":
                r = await facebook({
                    ...patternMatch,
                    dispatcher
                });
                break;

            case "haokan":
                r = await haokan({
                    ...patternMatch,
                    quality: params.videoQuality,
                    url,
                });
                break;

            case "bsky":
                r = await bluesky({
                    ...patternMatch,
                    alwaysProxy: params.alwaysProxy,
                    dispatcher
                });
                break;

            case "xiaohongshu":
                r = await xiaohongshu({
                    ...patternMatch,
                    h265: params.allowH265,
                    isAudioOnly,
                    dispatcher,
                    url,
                });
                break;

            case "zhshjn":
                r = await zhshjn({
                    ...patternMatch,
                    url,
                });
                break;

            case "newgrounds":
                r = await newgrounds({
                    ...patternMatch,
                    quality: params.videoQuality,
                });
                break;

            case "niconico":
                r = await niconico({
                    ...patternMatch,
                    type: url.pathname.startsWith("/shorts/") ? "shorts" : "watch",
                    quality: params.videoQuality,
                    isAudioOnly,
                    isAudioMuted,
                });
                break;

            case "naver":
                r = await naver({
                    ...patternMatch,
                    quality: params.videoQuality,
                });
                break;

            default:
                return createResponse("error", {
                    code: "error.api.service.unsupported"
                });
        }

        if (r.isAudioOnly) {
            isAudioOnly = true;
            isAudioMuted = false;
        }

        if (
            host === "tiktok"
            && !isUpstreamServer
            && !isAudioOnly
            && !isAudioMuted
            && !r?.picker
        ) {
            const shouldTryUpstream =
                tiktokUpstreamFallbackErrors.has(r?.error)
                || r?.tiktokPreferUpstream === true;

            if (shouldTryUpstream) {
                console.log(
                    `[tiktok] local result error=${r?.error || "none"} source=${r?.tiktokVideoSourceKind || "unknown"} embed=${r?.tiktokUsedEmbedFallback === true} -> trying upstream fallback`
                );

                const upstream = await requestUpstreamCobalt(params);
                if (upstream) {
                    console.log(
                        `[tiktok] upstream fallback success status=${upstream?.body?.status || "unknown"}`
                    );
                    return upstream;
                }

                console.log("[tiktok] upstream fallback unavailable, returning local result");
            }
        }

        if (
            host === "reddit"
            && !isUpstreamServer
            && redditUpstreamFallbackErrors.has(r?.error)
        ) {
            console.log(`[reddit] local error=${r.error}, trying global upstream fallback`);
            const upstream = await requestUpstreamCobalt(params);
            if (upstream?.body?.status && upstream.body.status !== "error") {
                return upstream;
            }
            console.log("[reddit] upstream fallback unavailable, returning local error");
        }

        if (host === "vimeo" && !isUpstreamServer) {
            const shouldTryUpstream =
                vimeoUpstreamFallbackErrors.has(r?.error);

            if (shouldTryUpstream) {
                console.log(
                    `[vimeo] local result error=${r?.error || "none"} hls=${r?.isHLS === true} -> trying upstream fallback`
                );

                const upstream = await requestUpstreamCobalt(params);
                if (upstream?.body?.status && upstream.body.status !== "error") {
                    console.log(
                        `[vimeo] upstream fallback success status=${upstream?.body?.status || "unknown"}`
                    );
                    return upstream;
                }

                console.log("[vimeo] upstream fallback unavailable, returning local result");
            }
        }

        if (r.error && r.critical) {
            return createResponse("critical", {
                code: `error.api.${r.error}`,
            })
        }

        if (host === "twitter" && twitterUpstreamFallbackErrors.has(r?.error)) {
            console.log(
                `[twitter] local error=${r.error}, trying upstream fallback`
            );
            const upstream = await requestUpstreamCobalt(params, {
                allowedUpstreamOrigins: twitterUpstreamOrigins(),
            });
            if (upstream) {
                console.log(
                    `[twitter] upstream fallback success status=${upstream?.body?.status || "unknown"}`
                );
                return upstream;
            }
            console.log("[twitter] upstream fallback unavailable, returning local error");
        }

        if (durationOnly) {
            return { body: { duration: r.sourceDuration ?? r.duration } };
        }

        if (r.error) {
            const normalizedError =
                host === "youtube"
                    ? ({
                        "youtube.auth_required": "youtube.login",
                        "youtube.no_session_tokens": "youtube.login",
                        "youtube.api_error": "fetch.fail",
                        "youtube.no_matching_format": "fetch.fail",
                        "youtube.timeout": "youtube.timeout",
                    }[r.error] || r.error)
                    : r.error;

            let context;
            const retryAfterSeconds =
                typeof r?.limit === "number" &&
                Number.isFinite(r.limit) &&
                r.limit > 0
                    ? Math.round(r.limit)
                    : 60;

            switch(normalizedError) {
                case "content.too_long":
                case "youtube.long_video":
                    context = {
                        limit: parseFloat((env.durationLimit / 60).toFixed(2)),
                        ...(host === "youtube" && Number.isFinite(r.sourceDuration) && r.sourceDuration > 0
                            ? { sourceDuration: r.sourceDuration } : {}),
                    }
                    break;

                case "fetch.fail":
                case "fetch.critical":
                case "link.unsupported":
                case "content.video.unavailable":
                case "content.platform_restricted":
                    context = {
                        service: friendlyServiceName(host),
                    }
                    break;

                case "fetch.rate":
                    context = {
                        service: friendlyServiceName(host),
                        limit: retryAfterSeconds,
                    }
                    break;
            }

            return createResponse("error", {
                code: `error.api.${normalizedError}`,
                context,
            })
        }

        if (host === "youtube" && params.youtubeFull360) {
            if (r.type !== "youtubeFull360" || !r.youtubeFull360) {
                return createResponse("error", { code: "error.api.youtube.full360.unsupported" });
            }
            return createResponse("redirect", { url: r.urls, directUrl: r.urls, filename: r.filename,
                service: "youtube", duration: r.duration, youtubeFull360: r.youtubeFull360 });
        }
        if (host === "youtube" && params.youtubeClip?.mode === "server") {
            if (r.type !== "youtubeServerClip" || r.youtubeClip?.version !== 3
                || !Array.isArray(r.urls) || (r.urls.length !== 1 && r.urls.length !== 2)) {
                return createResponse("error", { code: "error.api.youtube.clip.unsupported" });
            }
            // A phone may have to resume a large clip long after it started.
            const lifespanSec = Math.max(env.streamLifespan, 4 * 60 * 60);
            // One server tunnel that emits only the selected range. There is no
            // fallback to a complete download.
            if (r.youtubeClip.audioOnly) {
                const best = params.audioFormat === "best";
                const audioFormat = best ? r.bestAudio : params.audioFormat;
                return createResponse("tunnel", {
                    type: "youtube-clip", service: "youtube", url: r.urls, filename: `${r.filename}.${audioFormat}`,
                    duration: r.duration, youtubeClip: r.youtubeClip, originalRequest: r.originalRequest, lifespanSec,
                    audioFormat, audioBitrate: best ? "160" : params.audioBitrate,
                });
            }
            return createResponse("tunnel", {
                type: "youtube-clip", service: "youtube", url: r.urls, filename: r.filename,
                duration: r.duration, youtubeClip: r.youtubeClip, originalRequest: r.originalRequest, lifespanSec,
            });
        }
        if (host === "youtube" && params.youtubeClip) {
            if (!r.youtubeClip || r.type !== "merge" || !Array.isArray(r.urls) || r.urls.length !== 2) {
                return createResponse("error", { code: "error.api.youtube.clip.unsupported" });
            }
            return createResponse("local-processing", {
                type: "merge", service: "youtube", url: r.urls, filename: r.filename,
                duration: r.duration, youtubeClip: r.youtubeClip, originalRequest: r.originalRequest,
                frontendProcessing: "direct",
            });
        }

        let localProcessing = params.localProcessing;
        const lpEnv = env.forceLocalProcessing;
        const shouldForceLocal = lpEnv === "always" || (lpEnv === "session" && authType === "session");
        const localDisabled = (!localProcessing || localProcessing === "disabled");

        if (shouldForceLocal && localDisabled) {
            localProcessing = "preferred";
        }

        return matchAction({
            r,
            host,
            isBatchRequest: params.batch === true,
            audioFormat: params.audioFormat,
            isAudioOnly,
            isAudioMuted,
            disableMetadata: params.disableMetadata,
            filenameStyle: params.filenameStyle,
            convertGif: params.convertGif,
            requestIP,
            audioBitrate: params.audioBitrate,
            alwaysProxy: params.alwaysProxy || localProcessing === "forced",
            localProcessing,
        })
    } catch {
        return createResponse("error", {
            code: "error.api.fetch.critical",
            context: {
                service: friendlyServiceName(host),
            }
        })
    }
}
