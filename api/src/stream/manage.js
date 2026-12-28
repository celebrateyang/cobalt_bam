import Store from "../store/store.js";

import { nanoid } from "nanoid";
import { randomBytes } from "crypto";
import { strict as assert } from "assert";
import { setMaxListeners } from "node:events";

import { env } from "../config.js";
import { closeRequest } from "./shared.js";
import { decryptStream, encryptStream } from "../misc/crypto.js";
import { hashHmac } from "../security/secrets.js";
import { zip } from "../misc/utils.js";
import {
    YOUTUBE_REFRESH_REUSE_MS,
    getRefreshedYoutubeUrl,
    recordRefreshedYoutubeUrl,
} from "./youtube-url-refresh.js";

// optional dependency
const freebind = env.freebindCIDR && await import('freebind').catch(() => {});

const streamCache = new Store('streams');

const internalStreamCache = new Map();

const normalizeUrlCandidateList = (primaryUrl, rawCandidates) => {
    const unique = [];
    const push = (value) => {
        if (typeof value !== "string") return;
        const url = value.trim();
        if (!url || unique.includes(url)) return;
        unique.push(url);
    };

    push(primaryUrl);
    if (Array.isArray(rawCandidates)) {
        for (const candidate of rawCandidates) {
            push(candidate);
        }
    }

    return unique;
};

// Only Bilibili candidates are mirrors of one file, so only they may be spread
// at random. Other services list different encodings: start from the selected
// URL and let stream/internal.js fall back without changing the file.
const pickCandidateUrl = (service, primaryUrl, rawCandidates) => {
    const candidates = normalizeUrlCandidateList(primaryUrl, rawCandidates);
    if (candidates.length <= 1 || service !== 'bilibili') {
        return {
            url: primaryUrl,
            candidates,
        };
    }

    const randomIndex = Math.floor(Math.random() * candidates.length);
    return {
        url: candidates[randomIndex],
        candidates,
    };
};

export function createStream(obj) {
    const lifespanSec =
        typeof obj?.lifespanSec === "number" &&
        Number.isFinite(obj.lifespanSec) &&
        obj.lifespanSec > 0
            ? Math.max(1, Math.round(obj.lifespanSec))
            : env.streamLifespan;

    const normalizedCandidates =
        typeof obj.url === "string"
            ? normalizeUrlCandidateList(obj.url, obj.urlCandidates)
            : [];

    const streamID = nanoid(),
        iv = randomBytes(16).toString('base64url'),
        secret = randomBytes(32).toString('base64url'),
        exp = new Date().getTime() + lifespanSec * 1000,
        hmac = hashHmac(`${streamID},${exp},${iv},${secret}`, 'stream').toString('base64url'),
        streamData = {
            exp: exp,
            type: obj.type,
            urls: obj.url,
            service: obj.service,
            filename: obj.filename,

            requestIP: obj.requestIP,
            headers: obj.headers,

            metadata: obj.fileMetadata || false,

            audioBitrate: obj.audioBitrate,
            audioCopy: !!obj.audioCopy,
            audioFormat: obj.audioFormat,

            isHLS: obj.isHLS || false,
            hlsAudioCodec: obj.hlsAudioCodec,
            iqiyiTsConcat: obj.iqiyiTsConcat === true,
            bypassTunnelRateLimit: obj.bypassTunnelRateLimit === true,
            originalRequest: obj.originalRequest,
            genericDownload: obj.genericDownload,
            urlCandidates: normalizedCandidates.length > 1 ? normalizedCandidates : undefined,

            youtubeClip: obj.type === 'youtube-clip' ? obj.youtubeClip : undefined,

            // url to a subtitle file
            subtitles: obj.subtitles,
        };

    // FIXME: this is now a Promise, but it is not awaited
    //        here. it may happen that the stream is not
    //        stored in the Store before it is requested.
    streamCache.set(
        streamID,
        encryptStream(streamData, iv, secret),
        lifespanSec
    );

    let streamLink = new URL('/tunnel', env.apiURL);

    const params = {
        'id': streamID,
        'exp': exp,
        'sig': hmac,
        'sec': secret,
        'iv': iv
    }

    for (const [key, value] of Object.entries(params)) {
        streamLink.searchParams.append(key, value);
    }

    return streamLink.toString();
}

export function createProxyTunnels(info) {
    const proxyTunnels = [];

    let urls = info.url;

    if (typeof urls === "string") {
        urls = [urls];
    }

    const tunnelTemplate = {
        type: "proxy",
        headers: info?.headers,
        requestIP: info?.requestIP,
        // Browser downloads fetch separate tracks serially and can exceed the
        // default 30-minute upstream lifetime before requesting the next chunk.
        ...(info?.service === "youtube"
            ? { lifespanSec: Math.max(env.streamLifespan, 4 * 60 * 60) }
            : {}),
    }

    const streamSelectionHint =
        info?.type === "audio"
            ? "audio"
            : (info?.type === "mute" ? "video" : undefined);

    for (const [index, url] of urls.entries()) {
        const tunnelOriginalRequest = info?.originalRequest
            ? {
                ...info.originalRequest,
                __streamIndex: index,
                __streamCount: urls.length,
                ...(streamSelectionHint
                    ? { __streamSelection: streamSelectionHint }
                    : {}),
            }
            : undefined;
        const tunnelUrlCandidates = (() => {
            if (!Array.isArray(info?.urlCandidates)) return undefined;
            if (urls.length === 1 && info.urlCandidates.every(item => typeof item === "string")) {
                return info.urlCandidates;
            }
            return info.urlCandidates[index];
        })();

        proxyTunnels.push(
            createStream({
                ...tunnelTemplate,
                url,
                service: info?.service,
                originalRequest: tunnelOriginalRequest,
                urlCandidates: tunnelUrlCandidates,
            })
        );
    }

    if (info.subtitles) {
        proxyTunnels.push(
            createStream({
                ...tunnelTemplate,
                url: info.subtitles,
                service: `${info?.service}-subtitles`,
            })
        );
    }

    if (info.cover) {
        proxyTunnels.push(
            createStream({
                ...tunnelTemplate,
                url: info.cover,
                service: `${info?.service}-cover`,
            })
        );
    }

    return proxyTunnels;
}

export function getInternalTunnel(id) {
    return internalStreamCache.get(id);
}

export function getInternalTunnelFromURL(url) {
    url = new URL(url);
    if (url.hostname !== '127.0.0.1') {
        return;
    }

    const id = url.searchParams.get('id');
    return getInternalTunnel(id);
}

export function createInternalStream(url, obj = {}, isSubtitles) {
    assert(typeof url === 'string');

    let dispatcher = obj.dispatcher;
    if (obj.requestIP && freebind) {
        dispatcher = freebind.dispatcherFromIP(obj.requestIP, { strict: false })
    }

    const streamID = nanoid();
    let controller = obj.controller;

    if (!controller) {
        controller = new AbortController();
        setMaxListeners(Infinity, controller.signal);
    }

    let headers;
    if (obj.headers) {
        headers = new Map(obj.headers instanceof Map ? obj.headers : Object.entries(obj.headers));
    }

    // subtitles don't need special treatment unlike big media files
    const service = isSubtitles ? `${obj.service}-subtitles` : obj.service;
    const urlCandidates = normalizeUrlCandidateList(url, obj.urlCandidates);

    internalStreamCache.set(streamID, {
        url,
        urlCandidates: urlCandidates.length > 1 ? urlCandidates : undefined,
        service,
        headers,
        controller,
        dispatcher,
        isHLS: obj.isHLS,
        genericDownload: obj.genericDownload,
        transplant: obj.transplant,
        // The URL stored in the public tunnel, which identifies the track
        // across browser range requests (see youtube-url-refresh.js).
        originUrl: obj.originUrl,
    });

    // FFmpeg checks HLS segment extensions against the URL path. Keep a
    // descriptive suffix even though the underlying resource is cached by ID.
    const inputFilename = obj.internalFilename || (obj.isHLS ? 'playlist.m3u8' : undefined);
    const inputPath = inputFilename ? `/itunnel/${encodeURIComponent(inputFilename)}` : '/itunnel';
    let streamLink = new URL(inputPath, `http://127.0.0.1:${env.tunnelPort}`);
    streamLink.searchParams.set('id', streamID);

    const cleanup = () => {
        destroyInternalStream(streamLink);
        controller.signal.removeEventListener('abort', cleanup);
    }

    controller.signal.addEventListener('abort', cleanup);

    return streamLink.toString();
}

function getInternalTunnelId(url) {
    url = new URL(url);
    if (url.hostname !== '127.0.0.1') {
        return;
    }

    return url.searchParams.get('id');
}

export function destroyInternalStream(url) {
    const id = getInternalTunnelId(url);

    if (internalStreamCache.has(id)) {
        closeRequest(getInternalTunnel(id)?.controller);
        internalStreamCache.delete(id);
    }
}

const transplantInternalTunnels = function(tunnelUrls, transplantUrls, transplantCandidates) {
    // console.log(`[transplantInternalTunnels] Starting transplant - tunnels: ${tunnelUrls.length}, urls: ${transplantUrls.length}`);
    
    if (tunnelUrls.length !== transplantUrls.length) {
        // console.log(`[transplantInternalTunnels] Length mismatch, aborting`);
        return;
    }

    let index = 0;
    for (const [ tun, url ] of zip(tunnelUrls, transplantUrls)) {
        const id = getInternalTunnelId(tun);
        const itunnel = getInternalTunnel(id);
        
        // console.log(`[transplantInternalTunnels] Processing tunnel ID: ${id}`);
        // console.log(`[transplantInternalTunnels] Old URL: ${itunnel?.url}`);
        // console.log(`[transplantInternalTunnels] New URL: ${url}`);

        if (!itunnel) {
            // console.log(`[transplantInternalTunnels] No internal tunnel found for ID: ${id}`);
            index += 1;
            continue;
        }
        
        itunnel.url = url;
        const nextCandidates = Array.isArray(transplantCandidates)
            ? transplantCandidates[index]
            : undefined;
        const normalizedCandidates = normalizeUrlCandidateList(url, nextCandidates);
        itunnel.urlCandidates = normalizedCandidates.length > 1
            ? normalizedCandidates
            : undefined;
        if (itunnel.service === 'youtube' && itunnel.originUrl) {
            recordRefreshedYoutubeUrl(itunnel.originUrl, url, itunnel.urlCandidates);
        }
        index += 1;
        // console.log(`[transplantInternalTunnels] Successfully updated tunnel ${id} URL`);
    }
    
    // console.log(`[transplantInternalTunnels] Transplant completed`);
}

// Another range request of the same track may have refreshed it moments ago.
// Switching to that URL is free; yt-dlp runs only when the current URL is
// already the newest one and still fails.
const reuseRecentYoutubeRefresh = (urls, now = Date.now()) => {
    let reused = false;
    for (const tun of [urls].flat()) {
        if (typeof tun !== 'string') continue;
        const itunnel = getInternalTunnel(getInternalTunnelId(tun));
        if (!itunnel?.originUrl) continue;
        const refreshed = getRefreshedYoutubeUrl(itunnel.originUrl, now);
        if (!refreshed || itunnel.url === refreshed.url) continue;
        if (now - refreshed.refreshedAt > YOUTUBE_REFRESH_REUSE_MS) continue;
        itunnel.url = refreshed.url;
        itunnel.urlCandidates = refreshed.candidates;
        reused = true;
    }
    return reused;
};

const transplantTunnel = async function (dispatcher) {
    // console.log(`[transplant] Starting transplant for service: ${this.service}`);
    // console.log(`[transplant] Original request ID: ${this.originalRequest?.id}`);
    // console.log(`[transplant] Current URL: ${this.url}`);
    
    if (this.pendingTransplant) {
        // console.log(`[transplant] Transplant already pending, waiting...`);
        await this.pendingTransplant;
        return;
    }

    let finished;
    this.pendingTransplant = new Promise(r => finished = r);

    const isYoutube = this.service === 'youtube';
    const traceId = this.originalRequest?.traceId || 'n/a';
    const startedAt = Date.now();
    const logRefresh = (event, extra = '') => {
        if (!isYoutube) return;
        console.log(`[YOUTUBE REFRESH] trace_id=${traceId} event=${event} elapsed_ms=${Date.now() - startedAt}${extra}`);
    };

    try {
        if (isYoutube && reuseRecentYoutubeRefresh(this.urls)) {
            logRefresh('reused_recent_refresh');
            return;
        }
        logRefresh('extract_start');

        // console.log(`[transplant] Loading service handler: ${this.service}`);
        const handler = await import(`../processing/services/${this.service}.js`);
        
        /*
        console.log(`[transplant] Calling service with originalRequest:`, {
            id: this.originalRequest?.id,
            quality: this.originalRequest?.quality,
            format: this.originalRequest?.format,
            isAudioOnly: this.originalRequest?.isAudioOnly,
            isAudioMuted: this.originalRequest?.isAudioMuted
        });
        */
        
        const response = await handler.default({
            ...this.originalRequest,
            __streamRetry: true,
            dispatcher
        });

        /*
        console.log(`[transplant] Service response:`, {
            hasUrls: !!response.urls,
            urlsLength: response.urls ? [response.urls].flat().length : 0,
            error: response.error,
            type: response.type
        });
        */

        if (!response.urls) {
            // console.log(`[transplant] No URLs in response, aborting transplant`);
            logRefresh('no_urls', ` error=${response.error || 'n/a'}`);
            return;
        }

        response.urls = [response.urls].flat();
        response.urlCandidates = Array.isArray(response.urlCandidates)
            ? response.urlCandidates
            : undefined;
        // console.log(`[transplant] Flattened URLs count: ${response.urls.length}`);

        const applySelectionByKind = (kind) => {
            if (!kind || response.urls.length <= 1) return false;

            const wantedIndex = kind === "audio" ? 1 : 0;
            if (wantedIndex >= response.urls.length) return false;

            response.urls = [response.urls[wantedIndex]];
            if (response.urlCandidates) {
                response.urlCandidates = [response.urlCandidates[wantedIndex]];
            }
            return true;
        };

        const selectionKind =
            typeof this.originalRequest?.__streamSelection === "string"
                ? this.originalRequest.__streamSelection
                : undefined;

        if (!applySelectionByKind(selectionKind)) {
            if (this.originalRequest.isAudioOnly && response.urls.length > 1) {
                response.urls = [response.urls[1]];
                if (response.urlCandidates) {
                    response.urlCandidates = [response.urlCandidates[1]];
                }
                // console.log(`[transplant] Using audio-only URL (index 1)`);
            } else if (this.originalRequest.isAudioMuted) {
                response.urls = [response.urls[0]];
                if (response.urlCandidates) {
                    response.urlCandidates = [response.urlCandidates[0]];
                }
                // console.log(`[transplant] Using muted video URL (index 0)`);
            }
        }

        const streamIndex = Number(this.originalRequest?.__streamIndex);
        if (Number.isInteger(streamIndex) && streamIndex >= 0) {
            if (streamIndex >= response.urls.length && response.urls.length > 1) {
                logRefresh('stream_index_missing', ` stream_index=${streamIndex} urls=${response.urls.length}`);
                return;
            }

            if (response.urls.length > 1 || streamIndex > 0) {
                response.urls = [response.urls[streamIndex]];
                if (response.urlCandidates) {
                    response.urlCandidates = [response.urlCandidates[streamIndex]];
                }
            }
        }

        const tunnels = [this.urls].flat();
        // console.log(`[transplant] Tunnels count: ${tunnels.length}, response URLs count: ${response.urls.length}`);
        
        if (tunnels.length !== response.urls.length) {
            // console.log(`[transplant] Tunnel/URL count mismatch, aborting transplant`);
            logRefresh('count_mismatch', ` tunnels=${tunnels.length} urls=${response.urls.length}`);
            return;
        }

        // console.log(`[transplant] Transplanting internal tunnels...`);
        transplantInternalTunnels(tunnels, response.urls, response.urlCandidates);
        if (isYoutube) {
            const counts = tunnels
                .map(tun => getRefreshedYoutubeUrl(getInternalTunnel(getInternalTunnelId(tun))?.originUrl)?.refreshCount)
                .filter(Boolean);
            logRefresh('refreshed', ` refresh_count=${counts.length ? Math.max(...counts) : 'n/a'}`);
        }
        // console.log(`[transplant] Transplant completed successfully`);
    }
    catch (error) {
        logRefresh('error', ` message=${JSON.stringify(String(error?.message || error))}`);
        console.log(`[transplant] Error during transplant:`, error);
    }
    finally {
        finished();
        delete this.pendingTransplant;
    }
}

const isFfmpegStreamType = (type) => ['merge', 'remux', 'mute'].includes(type);

const shouldUseInternalFfmpegInputs = (streamInfo) =>
    (isFfmpegStreamType(streamInfo?.type) || streamInfo?.type === 'audio') &&
    (streamInfo?.service === 'vimeo.com' || Boolean(streamInfo?.genericDownload)) &&
    streamInfo?.isHLS === true;

const shouldUseDirectFfmpegInputs = (streamInfo) =>
    (isFfmpegStreamType(streamInfo?.type) || (streamInfo?.type === 'audio' && streamInfo?.service === 'rutube')) &&
    (
        streamInfo?.service === 'iqiyi' ||
        (
            ['amazon', 'bjnews', 'cctv', 'dailymotion', 'naver', 'niconico', 'rutube', 'sooplive', 'weibo'].includes(streamInfo?.service) &&
            streamInfo?.isHLS === true
        )
    );

const buildIndexedOriginalRequest = (originalRequest, index, total) =>
    originalRequest
        ? {
            ...originalRequest,
            __streamIndex: index,
            __streamCount: total,
        }
        : undefined;

// The URL stored in a YouTube tunnel may have been refreshed by an earlier
// range request; start from the refreshed one while it is valid.
const resolveStoredUrl = (service, storedUrl, storedCandidates) => {
    if (service === 'youtube' && typeof storedUrl === 'string') {
        const refreshed = getRefreshedYoutubeUrl(storedUrl);
        if (refreshed) return { url: refreshed.url, candidates: refreshed.candidates };
    }
    return { url: storedUrl, candidates: storedCandidates };
};

function wrapStream(streamInfo) {
    const url = streamInfo.urls;

    // Server clips read the source tracks through their own bounded-range
    // loopback adapter (stream/youtube-clip.js), not nested or internal tunnels.
    if (streamInfo.type === 'youtube-clip') return streamInfo;

    if (streamInfo.originalRequest) {
        streamInfo.transplant = transplantTunnel.bind(streamInfo);
    }

    const useInternalFfmpegInputs = shouldUseInternalFfmpegInputs(streamInfo);
    const useDirectFfmpegInputs = shouldUseDirectFfmpegInputs(streamInfo);

    if (streamInfo.service === 'niconico') {
        const urls = Array.isArray(url) ? url : [url];
        console.log('[stream.wrap][niconico] decision:', {
            type: streamInfo.type,
            isHLS: streamInfo.isHLS,
            urlCount: urls.length,
            useInternalFfmpegInputs,
            useDirectFfmpegInputs,
            headers: {
                keys: Object.keys(streamInfo.headers || {}),
                hasCookie: Object.keys(streamInfo.headers || {})
                    .some(key => key.toLowerCase() === 'cookie'),
                hasUserAgent: Object.keys(streamInfo.headers || {})
                    .some(key => key.toLowerCase() === 'user-agent'),
            },
            hosts: urls.map((singleUrl) => {
                try {
                    return new URL(singleUrl).hostname;
                } catch {
                    return '<invalid-url>';
                }
            }),
        });
    }

    // FFmpeg usually reads from signed public tunnels, but Vimeo HLS merge/remux
    // works more reliably through localhost itunnels to avoid auth failures.
    // CCTV, NicoNico, Rutube and SOOP HLS inputs, plus iQIYI's progressive TS objects, are
    // already resolved and can be read by ffmpeg without nesting public tunnels.
    if (
        isFfmpegStreamType(streamInfo.type) &&
        !useInternalFfmpegInputs &&
        !useDirectFfmpegInputs
    ) {
        if (typeof url === 'string') {
            streamInfo.urls = createStream({
                type: 'proxy',
                url: url,
                urlCandidates: streamInfo.urlCandidates,
                service: streamInfo.service,
                isHLS: streamInfo.isHLS,
                filename: streamInfo.filename,
                headers: streamInfo.headers,
                requestIP: streamInfo.requestIP,
                originalRequest: streamInfo.originalRequest,
            });
        } else if (Array.isArray(url)) {
            const total = streamInfo.urls.length;
            streamInfo.urls = streamInfo.urls.map((singleUrl, index) => {
                const tunnelUrlCandidates = Array.isArray(streamInfo.urlCandidates)
                    ? streamInfo.urlCandidates[index]
                    : undefined;
                const tunnelOriginalRequest = buildIndexedOriginalRequest(
                    streamInfo.originalRequest,
                    index,
                    total,
                );

                return createStream({
                    type: 'proxy',
                    url: singleUrl,
                    urlCandidates: tunnelUrlCandidates,
                    service: streamInfo.service,
                    isHLS: streamInfo.isHLS,
                    filename: streamInfo.filename,
                    headers: streamInfo.headers,
                    requestIP: streamInfo.requestIP,
                    originalRequest: tunnelOriginalRequest,
                });
            });
        }
    } else if (!useDirectFfmpegInputs) {
        // For other types, use internal streams as before
        if (typeof url === 'string') {
            const stored = resolveStoredUrl(streamInfo.service, url, streamInfo.urlCandidates);
            const selected = pickCandidateUrl(streamInfo.service, stored.url, stored.candidates);
            streamInfo.urls = createInternalStream(selected.url, {
                ...streamInfo,
                urlCandidates: selected.candidates,
                originUrl: url,
            });
        } else if (Array.isArray(url)) {
            for (const idx in streamInfo.urls) {
                const originUrl = streamInfo.urls[idx];
                const stored = resolveStoredUrl(
                    streamInfo.service,
                    originUrl,
                    Array.isArray(streamInfo.urlCandidates)
                        ? streamInfo.urlCandidates[idx]
                        : undefined,
                );
                const selected = pickCandidateUrl(streamInfo.service, stored.url, stored.candidates);
                streamInfo.urls[idx] = createInternalStream(
                    selected.url,
                    {
                        ...streamInfo,
                        originalRequest: buildIndexedOriginalRequest(
                            streamInfo.originalRequest,
                            Number(idx),
                            streamInfo.urls.length,
                        ),
                        urlCandidates: selected.candidates,
                        originUrl,
                    },
                );
            }
        } else throw 'invalid urls';
    }

    if (streamInfo.subtitles) {
        streamInfo.subtitles = createInternalStream(
            streamInfo.subtitles,
            streamInfo,
            /*isSubtitles=*/true
        );
    }

    return streamInfo;
}

export async function verifyStream(id, hmac, exp, secret, iv) {
    try {
        const ghmac = hashHmac(`${id},${exp},${iv},${secret}`, 'stream').toString('base64url');
        const cache = await streamCache.get(id.toString());

        if (ghmac !== String(hmac)) return { status: 401 };
        if (!cache) return { status: 404 };

        const streamInfo = JSON.parse(decryptStream(cache, iv, secret));

        if (!streamInfo) return { status: 404 };

        if (Number(exp) <= new Date().getTime())
            return { status: 404 };

        return wrapStream(streamInfo);
    }
    catch {
        return { status: 500 };
    }
}
