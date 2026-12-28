import { request } from "undici";
import { safeDestroyStream } from "./safe-destroy.js";
import { resolveByteRange } from "./byte-range.js";
import { Readable } from "node:stream";
import { closeRequest, getHeaders, pipe } from "./shared.js";
import { tunnelDebugLog, tunnelDebugWarn } from "./debug-log.js";
import {
    getYoutubeMediaInfo,
    invalidateYoutubeMediaInfo,
    setYoutubeMediaInfo,
} from "./youtube-media-info-cache.js";
import { getSourcePin, setSourcePin } from "./tunnel-source-pin.js";
import { handleHlsPlaylist, isHlsResponse, probeInternalHLSTunnel } from "./internal-hls.js";
import {
    classifyBilibiliStreamRoute,
    reportBilibiliRouteStreamEvent,
} from "../processing/services/bilibili-route-state.js";

const CHUNK_SIZE = BigInt(8e6); // 8 MB
const min = (a, b) => a < b ? a : b;

// OK.ru shares VK's CDN behaviour: a plain GET is throttled to roughly playback
// speed (~1.6 MB/s from GKE) while 8 MB Range requests run at 10-20 MB/s.
const serviceNeedsChunks = new Set(["youtube", "vk", "ok"]);
const transplantRetryableStatuses = new Set([
    401,
    403,
    404,
    408,
    410,
    412,
    416,
    429,
    500,
    502,
    503,
    504,
]);
const forbiddenResponseHeaders = new Set([
    "connection",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "proxy-connection",
    "te",
    "trailer",
    "transfer-encoding",
    "upgrade",
    "host",
]);

const getTargetForLog = (rawUrl) => {
    try {
        const u = new URL(String(rawUrl));
        return `${u.protocol}//${u.host}${u.pathname}`;
    } catch {
        return "invalid";
    }
};

const parseRangeSpanBytes = (rangeHeader) => {
    if (!rangeHeader || typeof rangeHeader !== "string") return null;
    const match = /bytes=(\d+)-(\d+)/i.exec(rangeHeader);
    if (!match) return null;
    const start = Number(match[1]);
    const end = Number(match[2]);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
    return end - start + 1;
};

const shouldStripRangeForHls = (streamInfo) => {
    if (streamInfo?.isHLS !== true) return false;
    return /(?:\.m3u8|\/m3u8)(?:$|\?)/i.test(String(streamInfo.url || ""));
};

const parseBigIntHeaderValue = (value) => {
    if (value === undefined || value === null) return 0n;
    const normalized = String(value).trim();
    if (!normalized) return 0n;

    try {
        const parsed = BigInt(normalized);
        return parsed > 0n ? parsed : 0n;
    } catch {
        return 0n;
    }
};

const parseContentRangeTotal = (value) => {
    if (!value) return 0n;
    const match = /bytes\s+\d+-\d+\/(\d+)/i.exec(String(value));
    if (!match) return 0n;
    return parseBigIntHeaderValue(match[1]);
};

const normalizeStatusCode = (input, fallback = 502) => {
    if (typeof input === "number" && Number.isInteger(input) && input >= 100 && input <= 599) {
        return input;
    }

    const numeric = Number(input);
    if (Number.isInteger(numeric) && numeric >= 100 && numeric <= 599) {
        return numeric;
    }

    return fallback;
};

const toResponseHeaderValue = (value) => {
    if (Array.isArray(value)) return value[0];
    return value;
};

const normalizeCandidateUrls = (streamInfo) => {
    const unique = [];
    const push = (value) => {
        if (typeof value !== "string") return;
        const url = value.trim();
        if (!url || unique.includes(url)) return;
        unique.push(url);
    };

    push(streamInfo.url);
    if (Array.isArray(streamInfo.urlCandidates)) {
        for (const candidate of streamInfo.urlCandidates) {
            push(candidate);
        }
    }

    return unique;
};

// Stop trying further candidates after this long, so the browser gets an answer.
const CANDIDATE_FALLBACK_BUDGET_MS = 10_000;

const startsAtFirstByte = (rangeHeader) =>
    rangeHeader === "none" || /^bytes=0-/i.test(rangeHeader);

const getResponseTotal = (status, contentRange, contentLength) =>
    parseContentRangeTotal(contentRange)
    || (status === 200 ? parseBigIntHeaderValue(contentLength) : 0n);

const safeDestroyBody = (body) => {
    safeDestroyStream(body);
};

async function* readChunks(streamInfo, size, start = 0n, end = size - 1n) {
    let read = start, chunksSinceTransplant = 0, forbiddenRetries = 0;
    // console.log(`======> [readChunks] YouTube chunk download with authentication started`);

    while (read <= end) {
        if (streamInfo.controller.signal.aborted) {
            // console.log(`[readChunks] Controller aborted at read=${read}/${size}`);
            throw new Error("controller aborted");
        }

        const rangeStart = read;
        const rangeEnd = min(end, read + CHUNK_SIZE - 1n);
        // console.log(`[readChunks] Requesting chunk: bytes=${rangeStart}-${rangeEnd}, read=${read}/${size}`);

        const chunk = await request(streamInfo.url, {
            headers: {
                ...getHeaders(streamInfo.service),
                Range: `bytes=${rangeStart}-${rangeEnd}`
            },
            dispatcher: streamInfo.dispatcher,
            signal: streamInfo.controller.signal,
            maxRedirections: 4
        });

        // console.log(`[readChunks] Chunk response: status=${chunk.statusCode}, content-length=${chunk.headers['content-length']}`);
        // console.log(`======> [readChunks] Authenticated chunk request result: status=${chunk.statusCode}`);

        // Internal streams carry the parent's bound transplant callback, not
        // originalRequest. It preserves the selected audio/video track and
        // updates this stream's URL without restarting the downloaded prefix.
        if (chunk.statusCode === 403 && streamInfo.service === "youtube" && streamInfo.transplant) {
            safeDestroyBody(chunk.body);
            forbiddenRetries += 1;
            chunksSinceTransplant = 0;
            if (forbiddenRetries > 4) throw new Error("youtube_chunk_forbidden");
            console.warn(`[YOUTUBE 403] itunnel=${streamInfo.internalTunnelId || "unknown"} where=chunk attempt=${forbiddenRetries} offset=${read} size=${size}`);
            await streamInfo.transplant(streamInfo.dispatcher);
            continue;
        }

        if (chunk.statusCode === 403 && streamInfo.originalRequest) {
            safeDestroyBody(chunk.body);
            forbiddenRetries += 1;
            chunksSinceTransplant = 0;

            if (forbiddenRetries > 4) {
                throw new Error("youtube_chunk_forbidden");
            }

            try {
                // Import YouTube service dynamically
                const handler = await import(`../processing/services/youtube.js`);
                // console.log(`[readChunks] Calling YouTube service for fresh URLs`);

                const response = await handler.default({
                    ...streamInfo.originalRequest,
                    dispatcher: streamInfo.dispatcher
                });

                /*
                console.log(`[readChunks] Fresh API response:`, {
                    hasUrls: !!response.urls,
                    urlsLength: response.urls ? [response.urls].flat().length : 0,
                    error: response.error,
                    type: response.type
                });
                console.log(`======> [readChunks] Fresh authenticated API call result:`, { hasUrls: !!response.urls, error: response.error });
                */

                if (response.urls) {
                    response.urls = [response.urls].flat();

                    // Update the URL for this stream based on audio/video selection
                    if (streamInfo.originalRequest.isAudioOnly && response.urls.length > 1) {
                        streamInfo.url = response.urls[1];
                        // console.log(`[readChunks] Updated to fresh audio URL`);
                    } else if (streamInfo.originalRequest.isAudioMuted) {
                        streamInfo.url = response.urls[0];
                        // console.log(`[readChunks] Updated to fresh video URL`);
                    } else {
                        // For video streams, use the first URL
                        streamInfo.url = response.urls[0];
                        // console.log(`[readChunks] Updated to fresh video URL`);
                    }

                    // console.log(`[readChunks] Fresh URL obtained, retrying chunk request`);
                    continue; // Retry with fresh URL
                } else {
                    // console.log(`[readChunks] Fresh API call failed, falling back to transplant`);
                    if (streamInfo.transplant) {
                        await streamInfo.transplant(streamInfo.dispatcher);
                        // console.log(`[readChunks] Transplant successful, retrying`);
                        continue;
                    }
                }
            } catch (error) {
                // console.log(`[readChunks] Fresh API call failed:`, error);
                // Fallback to transplant
                if (streamInfo.transplant) {
                    try {
                        await streamInfo.transplant(streamInfo.dispatcher);
                        // console.log(`[readChunks] Transplant successful, retrying`);
                        continue;
                    } catch (transplantError) {
                        tunnelDebugLog(`[readChunks] Both fresh API and transplant failed:`, transplantError);
                    }
                }
            }
        }

        chunksSinceTransplant++;

        // Never forward an HTTP error document as media bytes.
        if (chunk.statusCode !== 200 && chunk.statusCode !== 206) {
            safeDestroyBody(chunk.body);
            throw new Error(`youtube_chunk_http_${chunk.statusCode}`);
        }

        const expected = rangeEnd - rangeStart + 1n;
        const headerLength = parseBigIntHeaderValue(chunk.headers["content-length"]);
        const headerRange = String(chunk.headers["content-range"] || "none");
        const statusCode = Number(chunk.statusCode || 0);

        // Never label a full-file response or the wrong offset as a resumed
        // segment: doing so would append duplicate bytes and corrupt the file.
        const bounds = /^bytes\s+(\d+)-(\d+)\/(\d+)$/i.exec(headerRange);
        const validPartial = statusCode === 206 && bounds
            && BigInt(bounds[1]) === rangeStart && BigInt(bounds[2]) === rangeEnd
            && BigInt(bounds[3]) === size;
        const validFull = statusCode === 200 && rangeStart === 0n
            && rangeEnd === size - 1n;
        if ((!validPartial && !validFull) || (headerLength > 0n && headerLength !== expected)) {
            safeDestroyBody(chunk.body);
            throw new Error("youtube_chunk_range_mismatch");
        }

        let chunkDataSize = 0n;
        for await (const data of chunk.body) {
            chunkDataSize += BigInt(data.length || 0);
            if (chunkDataSize > expected) throw new Error("youtube_chunk_range_mismatch");
            yield data;
        }

        const received = chunkDataSize > 0n ? chunkDataSize : headerLength;
        tunnelDebugLog(
            `[readChunks] Chunk validation: status=${statusCode}, expected=${expected}, received=${received}, body_bytes=${chunkDataSize}, header_len=${headerLength}, content_range=${headerRange}`,
        );

        if (received <= 0n) {
            throw new Error("youtube_chunk_empty");
        }

        if (chunkDataSize !== expected) throw new Error("youtube_chunk_incomplete");

        tunnelDebugLog(`[readChunks] Chunk processed: data size=${chunkDataSize}, header size=${headerLength}, read progress=${read + received}/${size}`);
        read += received;
    }
    tunnelDebugLog(`[readChunks] Download completed: total read=${read}/${size}`);
}

async function handleChunkedStream(streamInfo, res) {
    const { signal } = streamInfo.controller;
    let cleanedUp = false;
    const cleanup = (statusLike, fallbackStatus = 502) => {
        if (cleanedUp) return;
        cleanedUp = true;
        const statusCode = statusLike === undefined
            ? undefined
            : normalizeStatusCode(statusLike, fallbackStatus);
        tunnelDebugLog(`[handleYoutubeStream] Cleanup called (status=${statusCode ?? "none"})`);
        if (!res.headersSent) {
            if (statusCode !== undefined) {
                if (statusCode >= 400) {
                    res.removeHeader("content-length");
                    res.removeHeader("content-range");
                }
                res.status(statusCode);
                res.setHeader("Cache-Control", "no-store");
            }
        }
        res.end();
        closeRequest(streamInfo.controller);
    };

    tunnelDebugLog(`[handleYoutubeStream] Starting YouTube stream for URL: ${streamInfo.url}`);
    tunnelDebugLog(`======> [handleYoutubeStream] YouTube stream processing initiated with authentication`);

    try {
        let attempts = 3;
        let responseStatus = 0;
        let responseContentType = null;
        let size = 0n;
        const mediaInfoKey = streamInfo.service === "youtube" ? streamInfo.url : null;
        const cachedInfo = mediaInfoKey ? getYoutubeMediaInfo(mediaInfoKey) : null;
        if (cachedInfo) {
            streamInfo.url = cachedInfo.finalUrl;
            responseStatus = 200;
            responseContentType = cachedInfo.contentType;
            size = cachedInfo.size;
            tunnelDebugLog(`[handleYoutubeStream] Reusing cached media info: size=${size}`);
        } else {
            tunnelDebugLog(`[handleYoutubeStream] Starting HEAD request with ${attempts} attempts`);
            tunnelDebugLog(`======> [handleYoutubeStream] Using authenticated headers for HEAD request`);
        }

        while (!cachedInfo && attempts--) {
            const headers = getHeaders('youtube');
            tunnelDebugLog(`======> [handleYoutubeStream] HEAD request headers prepared with auth: ${!!headers.Cookie}`);

            const headResponse = await fetch(streamInfo.url, {
                headers: getHeaders(streamInfo.service),
                method: 'HEAD',
                dispatcher: streamInfo.dispatcher,
                signal
            });

            responseStatus = headResponse.status;
            streamInfo.url = headResponse.url;
            responseContentType = headResponse.headers.get("content-type") || responseContentType;
            size = parseBigIntHeaderValue(headResponse.headers.get("content-length"));

            tunnelDebugLog(`[handleYoutubeStream] HEAD response: status=${headResponse.status}, url=${headResponse.url}`);
            tunnelDebugLog(`======> [handleYoutubeStream] Authenticated HEAD request completed: status=${headResponse.status}`);

            if (headResponse.status === 200 && size > 0n) {
                break;
            }

            // Some googlevideo URLs reject HEAD but allow Range GET.
            if (streamInfo.service === "youtube") {
                const probeResponse = await fetch(streamInfo.url, {
                    headers: {
                        ...getHeaders(streamInfo.service),
                        Range: "bytes=0-0",
                    },
                    method: "GET",
                    dispatcher: streamInfo.dispatcher,
                    signal,
                });

                responseStatus = probeResponse.status;
                streamInfo.url = probeResponse.url;
                responseContentType = probeResponse.headers.get("content-type") || responseContentType;

                const totalFromRange = parseContentRangeTotal(probeResponse.headers.get("content-range"));
                // A 206 Content-Length is the length of the probe, not the file.
                // Only a full 200 response can supply the total this way.
                size = totalFromRange || (probeResponse.status === 200
                    ? parseBigIntHeaderValue(probeResponse.headers.get("content-length"))
                    : 0n);

                try {
                    await probeResponse.body?.cancel();
                } catch { }

                tunnelDebugLog(`[handleYoutubeStream] Range probe response: status=${probeResponse.status}, size=${size}`);

                if ((probeResponse.status === 206 || probeResponse.status === 200) && size > 0n) {
                    break;
                }
            }

            // Internal tunnels retain a track-bound transplant callback, not
            // originalRequest. Refresh during the initial probe too, before
            // readChunks has a chance to handle an expired media URL.
            if (responseStatus === 403 && streamInfo.transplant && attempts > 0) {
                console.warn(`[YOUTUBE 403] itunnel=${streamInfo.internalTunnelId || "unknown"} where=probe attempts_left=${attempts}`);
                await streamInfo.transplant(streamInfo.dispatcher);
                continue;
            }

            if (responseStatus === 403 && streamInfo.originalRequest && attempts > 0) {
                tunnelDebugLog(`[handleYoutubeStream] Got 403, attempting fresh YouTube API call (attempts left: ${attempts})`);
                try {
                    // Import YouTube service dynamically
                    const handler = await import(`../processing/services/youtube.js`);
                    tunnelDebugLog(`[handleYoutubeStream] Calling YouTube service for fresh URLs`);

                    const response = await handler.default({
                        ...streamInfo.originalRequest,
                        dispatcher: streamInfo.dispatcher
                    });

                    tunnelDebugLog(`[handleYoutubeStream] Fresh API response:`, {
                        hasUrls: !!response.urls,
                        urlsLength: response.urls ? [response.urls].flat().length : 0,
                        error: response.error,
                        type: response.type
                    });

                    if (response.urls) {
                        response.urls = [response.urls].flat();

                        // Update the URL for this stream based on audio/video selection
                        if (streamInfo.originalRequest.isAudioOnly && response.urls.length > 1) {
                            streamInfo.url = response.urls[1];
                            tunnelDebugLog(`[handleYoutubeStream] Updated to fresh audio URL`);
                        } else if (streamInfo.originalRequest.isAudioMuted) {
                            streamInfo.url = response.urls[0];
                            tunnelDebugLog(`[handleYoutubeStream] Updated to fresh video URL`);
                        } else {
                            // For video streams, use the first URL
                            streamInfo.url = response.urls[0];
                            tunnelDebugLog(`[handleYoutubeStream] Updated to fresh video URL`);
                        }

                        tunnelDebugLog(`[handleYoutubeStream] Fresh URL obtained, retrying HEAD request`);
                        continue; // Retry with fresh URL
                    } else {
                        tunnelDebugLog(`[handleYoutubeStream] Fresh API call failed, falling back to transplant`);
                        if (streamInfo.transplant) {
                            await streamInfo.transplant(streamInfo.dispatcher);
                            // console.log(`[handleYoutubeStream] Transplant completed as fallback`);
                        }
                    }
                } catch (error) {
                    // console.log(`[handleYoutubeStream] Fresh API call failed:`, error);
                    // Fallback to transplant
                    if (streamInfo.transplant) {
                        try {
                            await streamInfo.transplant(streamInfo.dispatcher);
                            // console.log(`[handleYoutubeStream] Transplant completed as fallback`);
                        } catch (transplantError) {
                            // console.log(`[handleYoutubeStream] Both fresh API and transplant failed:`, transplantError);
                        }
                    }
                }
            } else {
                break;
            }
        }

        // console.log(`[handleYoutubeStream] Content length: ${size}, status: ${responseStatus}`);

        if (responseStatus < 200 || responseStatus > 299 || !size) {
            const status = responseStatus === 403 ? 403 : 502;
            // console.log(`[handleYoutubeStream] Invalid response - status: ${responseStatus}, size: ${size}, calling cleanup`);
            return cleanup(status);
        }
        if (mediaInfoKey && !cachedInfo) {
            setYoutubeMediaInfo(mediaInfoKey, { finalUrl: streamInfo.url, size, contentType: responseContentType });
        }

        // console.log(`[handleYoutubeStream] Creating generator for size: ${size}`);
        const requestedRange = streamInfo.headers instanceof Map
            ? streamInfo.headers.get("range") ?? streamInfo.headers.get("Range")
            : streamInfo.headers?.range ?? streamInfo.headers?.Range;
        const range = resolveByteRange(requestedRange, size);
        res.setHeader("accept-ranges", "bytes");
        if (range?.unsatisfiable) {
            res.status(416);
            res.setHeader("content-range", `bytes */${size}`);
            res.setHeader("content-length", "0");
            return cleanup(undefined);
        }
        const start = range?.start ?? 0n;
        const end = range?.end ?? size - 1n;
        const generator = readChunks(streamInfo, size, start, end);

        const abortGenerator = () => {
            // console.log(`[handleYoutubeStream] Abort generator called`);
            generator.return();
            signal.removeEventListener('abort', abortGenerator);
        }

        signal.addEventListener('abort', abortGenerator);

        const stream = Readable.from(generator);
        // console.log(`[handleYoutubeStream] Created readable stream`);

        // Set response headers
        if (responseContentType) {
            res.setHeader("content-type", responseContentType);
        }

        res.status(range ? 206 : 200);
        if (range) res.setHeader("content-range", `bytes ${start}-${end}/${size}`);
        res.setHeader("content-length", (end - start + 1n).toString());

        // console.log(`[handleYoutubeStream] Starting pipe operation`);
        pipe(stream, res, (error) => {
            // A failed or refreshed stream must probe again on the next request.
            if (mediaInfoKey && (error || streamInfo.url !== getYoutubeMediaInfo(mediaInfoKey)?.finalUrl)) {
                invalidateYoutubeMediaInfo(mediaInfoKey);
            }
            if (error) {
                return cleanup(error, 502);
            }

            cleanup(undefined);
        });
    } catch (error) {
        // console.log(`[handleYoutubeStream] Error occurred: ${error}`);
        if (mediaInfoKey) invalidateYoutubeMediaInfo(mediaInfoKey);
        cleanup(error, 502);
    }
}

async function handleGenericStream(streamInfo, res) {
    const { signal } = streamInfo.controller;
    const internalId = streamInfo.internalTunnelId || "unknown";
    const startedAt = Date.now();
    const cleanup = () => res.end();
    const failWithStatus = (statusCode, reason, extra = "") => {
        if (!res.headersSent) {
            res.status(statusCode);
            res.setHeader("Cache-Control", "no-store");
        }
        tunnelDebugWarn(
            `[ITUNNEL] id=${internalId} service=${streamInfo.service} reason=${reason} status=${statusCode} elapsed_ms=${Date.now() - startedAt}${extra}`,
        );
        closeRequest(streamInfo.controller);
        cleanup();
    };
    const reportBilibiliStream = (route, event, elapsedMs, bytes) => {
        if (streamInfo.service !== "bilibili" || !route) return;
        reportBilibiliRouteStreamEvent({
            route,
            event,
            elapsedMs,
            bytes: bytes || 0,
        });
    };
    // Candidates of other services can be different files. See tunnel-source-pin.js.
    const pinsSource = streamInfo.service !== "bilibili"
        && streamInfo.isHLS !== true
        && !!streamInfo.originUrl
        && streamInfo.urlCandidates?.length > 1;
    const pin = pinsSource ? getSourcePin(streamInfo.originUrl) : null;
    if (pin) streamInfo.url = pin.url;
    let transplanted = false;

    let candidateUrls =
        streamInfo.service === "bilibili" || pinsSource
            ? normalizeCandidateUrls(streamInfo)
            : [streamInfo.url];
    if (!candidateUrls.length) {
        candidateUrls = [streamInfo.url];
    }
    let candidateIndex = Math.max(0, candidateUrls.indexOf(streamInfo.url));
    if (candidateIndex >= candidateUrls.length) {
        candidateIndex = 0;
    }

    const refreshCandidateState = () => {
        const refreshed =
            streamInfo.service === "bilibili"
                ? normalizeCandidateUrls(streamInfo)
                : [streamInfo.url];
        candidateUrls = refreshed.length ? refreshed : [streamInfo.url];
        candidateIndex = Math.max(0, candidateUrls.indexOf(streamInfo.url));
        if (candidateIndex >= candidateUrls.length) {
            candidateIndex = 0;
        }
    };

    const switchToNextCandidate = (attempt, detail) => {
        if (pinsSource && Date.now() - startedAt > CANDIDATE_FALLBACK_BUDGET_MS) {
            return false;
        }

        if (candidateIndex + 1 >= candidateUrls.length) {
            return false;
        }

        candidateIndex += 1;
        streamInfo.url = candidateUrls[candidateIndex];
        tunnelDebugWarn(
            `[ITUNNEL] id=${internalId} service=${streamInfo.service} reason=candidate_retry attempt=${attempt} detail=${detail} next_target=${getTargetForLog(streamInfo.url)} candidate_index=${candidateIndex + 1}/${candidateUrls.length}`,
        );
        return true;
    };

    const baseAttempts = streamInfo.transplant || streamInfo.genericDownload ? 3 : 1;
    const maxAttempts = baseAttempts + Math.max(0, candidateUrls.length - 1);

    const rawHeaders = Object.fromEntries(streamInfo.headers || []);
    if (shouldStripRangeForHls(streamInfo)) {
        delete rawHeaders.range;
        delete rawHeaders.Range;
    }
    const rangeHeader = String(rawHeaders.range || rawHeaders.Range || "none");
    const requestedRange = rangeHeader !== "none";
    const requestedSpan = parseRangeSpanBytes(rangeHeader);
    // A download that already has bytes may only continue with the same file.
    const requiredSource = startsAtFirstByte(rangeHeader) ? null : pin;

    tunnelDebugLog(
        `[ITUNNEL] id=${internalId} service=${streamInfo.service} reason=prepare target=${getTargetForLog(streamInfo.url)} range=${rangeHeader} requested_span=${requestedSpan ?? "n/a"} max_attempts=${maxAttempts} candidates=${candidateUrls.length}`,
    );

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        const target = getTargetForLog(streamInfo.url);
        const attemptRoute =
            streamInfo.service === "bilibili"
                ? classifyBilibiliStreamRoute(streamInfo.url)
                : null;

        try {
            const requestStartedAt = Date.now();
            const fileResponse = await request(streamInfo.url, {
                headers: {
                    ...rawHeaders,
                    host: undefined
                },
                dispatcher: streamInfo.dispatcher,
                signal,
                maxRedirections: 16
            });

            const status = fileResponse.statusCode;
            const contentLengthHeader = toResponseHeaderValue(fileResponse.headers["content-length"]);
            const contentRangeHeader = toResponseHeaderValue(fileResponse.headers["content-range"]);
            const acceptRangesHeader = toResponseHeaderValue(fileResponse.headers["accept-ranges"]);
            const contentLengthNum = Number(contentLengthHeader);
            const elapsedMs = Date.now() - requestStartedAt;

            tunnelDebugLog(
                `[ITUNNEL] id=${internalId} service=${streamInfo.service} reason=response attempt=${attempt}/${maxAttempts} status=${status} elapsed_ms=${elapsedMs} range=${rangeHeader} content_length=${contentLengthHeader ?? "n/a"} content_range=${contentRangeHeader ?? "n/a"} accept_ranges=${acceptRangesHeader ?? "n/a"} target=${target}`,
            );

            if (requestedRange && status !== 206 && status !== 416) {
                tunnelDebugWarn(
                    `[ITUNNEL ANALYZE] id=${internalId} service=${streamInfo.service} reason=range_status_mismatch range=${rangeHeader} requested_span=${requestedSpan ?? "n/a"} status=${status} content_range=${contentRangeHeader ?? "none"} content_length=${contentLengthHeader ?? "n/a"} target=${target}`,
                );
            }

            if (status === 206 && !contentRangeHeader) {
                tunnelDebugWarn(
                    `[ITUNNEL ANALYZE] id=${internalId} service=${streamInfo.service} reason=missing_content_range range=${rangeHeader} content_length=${contentLengthHeader ?? "n/a"} target=${target}`,
                );
            }

            if (requestedRange && Number.isFinite(contentLengthNum) && contentLengthNum === 0) {
                tunnelDebugWarn(
                    `[ITUNNEL ANALYZE] id=${internalId} service=${streamInfo.service} reason=zero_length_range range=${rangeHeader} requested_span=${requestedSpan ?? "n/a"} status=${status} target=${target}`,
                );

                if (status === 200) {
                    safeDestroyBody(fileResponse.body);

                    return failWithStatus(
                        502,
                        "invalid_empty_range_response",
                        ` range=${rangeHeader} target=${target}`,
                    );
                }
            }

            const responseTotal = getResponseTotal(status, contentRangeHeader, contentLengthHeader);
            const isMedia = status === 200 || status === 206;
            const isDifferentFile = requiredSource && !transplanted && (
                isMedia
                    ? (responseTotal && requiredSource.total
                        ? responseTotal !== requiredSource.total
                        : streamInfo.url !== requiredSource.url)
                    : status === 416 && streamInfo.url !== requiredSource.url
            );

            if (isDifferentFile) {
                safeDestroyBody(fileResponse.body);
                if (attempt < maxAttempts && switchToNextCandidate(attempt, "different_file")) continue;
                return failWithStatus(
                    502,
                    "source_file_changed",
                    ` range=${rangeHeader} expected_total=${requiredSource.total} total=${responseTotal} target=${target}`,
                );
            }

            const canRetryStatus =
                attempt < maxAttempts &&
                transplantRetryableStatuses.has(status);
            const canRetryWithCandidate =
                canRetryStatus &&
                (streamInfo.service === "bilibili" || (pinsSource && status !== 416)) &&
                switchToNextCandidate(attempt, `status_${status}`);

            if (canRetryWithCandidate) {
                safeDestroyBody(fileResponse.body);

                reportBilibiliStream(attemptRoute, "error", elapsedMs, 0);

                continue;
            }

            const canRetryWithTransplant =
                canRetryStatus &&
                !!streamInfo.transplant;

            if (canRetryStatus && streamInfo.genericDownload && !streamInfo.transplant) {
                safeDestroyBody(fileResponse.body);
                // Retry only before forwarding bytes; do not duplicate a
                // partially delivered segment or skip an unavailable fragment.
                await new Promise(resolve => setTimeout(resolve, attempt * 250));
                continue;
            }

            if (canRetryWithTransplant) {
                safeDestroyBody(fileResponse.body);

                tunnelDebugWarn(
                    `[ITUNNEL] service=${streamInfo.service} reason=transplant_retry status=${status} attempt=${attempt}/${maxAttempts}`,
                );

                reportBilibiliStream(attemptRoute, "error", elapsedMs, 0);
                await streamInfo.transplant(streamInfo.dispatcher);
                transplanted = true;
                refreshCandidateState();
                continue;
            }

            if (pinsSource && isMedia) {
                setSourcePin(streamInfo.originUrl, { url: streamInfo.url, total: responseTotal });
            }

            res.status(status);
            fileResponse.body.on('error', () => { });
            let bytesForwarded = 0;
            fileResponse.body.on("data", (chunk) => {
                if (chunk?.length) {
                    bytesForwarded += chunk.length;
                }
            });

            const isHls = isHlsResponse(fileResponse, streamInfo);

            for (const [name, value] of Object.entries(fileResponse.headers)) {
                const normalizedName = name.toLowerCase();
                if (forbiddenResponseHeaders.has(normalizedName)) {
                    continue;
                }

                // HLS playlists are rewritten before being returned, so Node/Express
                // should recalculate the final response length on its own.
                if (isHls && normalizedName === "content-length") {
                    continue;
                }

                res.setHeader(name, value);
            }

            if (status < 200 || status > 299) {
                tunnelDebugWarn(
                    `[ITUNNEL] id=${internalId} service=${streamInfo.service} reason=non_2xx status=${status} elapsed_ms=${Date.now() - startedAt} target=${target}`,
                );
                reportBilibiliStream(
                    attemptRoute,
                    "error",
                    Date.now() - requestStartedAt,
                    0,
                );
                return cleanup();
            }

            if (isHls) {
                await handleHlsPlaylist(streamInfo, fileResponse, res);
            } else {
                let endLogged = false;
                const logEnd = (reason) => {
                    if (endLogged) return;
                    endLogged = true;
                    const totalElapsedMs = Math.max(1, Date.now() - startedAt);
                    const avgKbps = ((bytesForwarded * 8) / (totalElapsedMs / 1000) / 1024).toFixed(1);
                    tunnelDebugLog(
                        `[ITUNNEL] id=${internalId} service=${streamInfo.service} reason=${reason} status=${status} elapsed_ms=${totalElapsedMs} bytes_forwarded=${bytesForwarded} avg_kbps=${avgKbps} range=${rangeHeader} target=${target}`,
                    );

                    if (reason === "upstream_error") {
                        reportBilibiliStream(attemptRoute, "error", totalElapsedMs, bytesForwarded);
                    } else if (bytesForwarded > 0) {
                        reportBilibiliStream(attemptRoute, "success", totalElapsedMs, bytesForwarded);
                    }
                };

                res.once("finish", () => logEnd("finish"));
                res.once("close", () => logEnd("close"));
                fileResponse.body.once("end", () => logEnd("upstream_end"));
                fileResponse.body.once("close", () => logEnd("upstream_close"));
                fileResponse.body.once("error", () => logEnd("upstream_error"));
                pipe(fileResponse.body, res, cleanup);
            }
            return;
        } catch (error) {
            if (signal.aborted) {
                reportBilibiliStream(
                    attemptRoute,
                    "error",
                    Date.now() - startedAt,
                    0,
                );
                return failWithStatus(
                    502,
                    "aborted",
                    ` attempt=${attempt}/${maxAttempts} range=${rangeHeader} target=${target}`,
                );
            }

            if (streamInfo.genericDownload && attempt < maxAttempts && !res.headersSent) {
                await new Promise(resolve => setTimeout(resolve, attempt * 250));
                continue;
            }

            const canRetryWithCandidate =
                attempt < maxAttempts &&
                (streamInfo.service === "bilibili" || (pinsSource && !res.headersSent)) &&
                switchToNextCandidate(attempt, "request_failed");

            if (canRetryWithCandidate) {
                reportBilibiliStream(
                    attemptRoute,
                    "error",
                    Date.now() - startedAt,
                    0,
                );
                continue;
            }

            const canRetryWithTransplant =
                !!streamInfo.transplant && attempt < maxAttempts;

            if (canRetryWithTransplant) {
                tunnelDebugWarn(
                    `[ITUNNEL] service=${streamInfo.service} reason=transplant_retry error=request_failed attempt=${attempt}/${maxAttempts}`,
                );

                try {
                    reportBilibiliStream(
                        attemptRoute,
                        "error",
                        Date.now() - startedAt,
                        0,
                    );
                    await streamInfo.transplant(streamInfo.dispatcher);
                    transplanted = true;
                    refreshCandidateState();
                    continue;
                } catch {
                    // if transplant also fails, fall through to cleanup
                }
            }

            tunnelDebugWarn(
                `[ITUNNEL] id=${internalId} service=${streamInfo.service} reason=error attempt=${attempt}/${maxAttempts} elapsed_ms=${Date.now() - startedAt} message=${error?.message || "unknown"} target=${target} range=${rangeHeader}`,
            );
            const message = String(error?.message || "").toLowerCase();
            const statusCode = message.includes("timeout") ? 504 : 502;
            reportBilibiliStream(
                attemptRoute,
                "error",
                Date.now() - startedAt,
                0,
            );
            return failWithStatus(
                statusCode,
                "request_failed",
                ` attempt=${attempt}/${maxAttempts} range=${rangeHeader} target=${target} message=${error?.message || "unknown"}`,
            );
        }
    }

    return failWithStatus(
        502,
        "max_attempts_exhausted",
        ` range=${rangeHeader} target=${getTargetForLog(streamInfo.url)}`,
    );
}

export function internalStream(streamInfo, res) {

    if (streamInfo.headers) {
        streamInfo.headers.delete('icy-metadata');
    }

    if (serviceNeedsChunks.has(streamInfo.service) && !streamInfo.isHLS) {
        return handleChunkedStream(streamInfo, res);
    }

    return handleGenericStream(streamInfo, res);
}

export async function probeInternalTunnel(streamInfo) {
    try {
        const signal = AbortSignal.timeout(3000);
        const headers = {
            ...Object.fromEntries(streamInfo.headers || []),
            ...getHeaders(streamInfo.service),
            host: undefined,
            range: undefined
        };

        if (streamInfo.isHLS) {
            return probeInternalHLSTunnel({
                ...streamInfo,
                signal,
                headers
            });
        }

        const response = await request(streamInfo.url, {
            method: 'HEAD',
            headers,
            dispatcher: streamInfo.dispatcher,
            signal,
            maxRedirections: 16
        });

        if (response.statusCode !== 200)
            throw "status is not 200 OK";

        const size = +response.headers['content-length'];
        if (isNaN(size))
            throw "content-length is not a number";

        return size;
    } catch { }
}
