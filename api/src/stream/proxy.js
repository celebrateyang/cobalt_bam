import { Agent, request } from "undici";
import { create as contentDisposition } from "content-disposition-header";

import { destroyInternalStream } from "./manage.js";
import { tunnelDebugLog, tunnelDebugWarn } from "./debug-log.js";
import { getHeaders, closeRequest, closeResponse, pipe } from "./shared.js";
import { safeDestroyStream } from "./safe-destroy.js";
import { classifyTunnelEnd, formatTunnelSummary } from "./tunnel-summary.js";

const defaultAgent = new Agent();

// Header names are case-insensitive; extractor headers must replace defaults.
export const mergeProxyHeaders = (...sources) => Object.fromEntries(
    sources.flatMap(source => Object.entries(source || {}))
        .map(([name, value]) => [name.toLowerCase(), value]),
);
const BILIBILI_HEADERS_TIMEOUT_MS = 30_000;
const BILIBILI_BODY_TIMEOUT_MS = 120_000;
const BILIBILI_IDLE_TIMEOUT_MS = 45_000;
const BILIBILI_MIN_REQUEST_TIMEOUT_MS = 60_000;
const BILIBILI_MAX_REQUEST_TIMEOUT_MS = 240_000;
const BILIBILI_MIN_BYTES_PER_SECOND = 40 * 1024;

export const getProxyCandidateUrls = (streamInfo) => {
    const unique = [];
    const push = (value) => {
        if (typeof value !== "string") return;
        const url = value.trim();
        if (!url || unique.includes(url)) return;
        unique.push(url);
    };

    push(streamInfo?.urls);
    if (streamInfo?.service === "bilibili" && Array.isArray(streamInfo?.urlCandidates)) {
        streamInfo.urlCandidates.forEach(push);
    }
    return unique;
};

export const discardProxyResponseBody = (body) => {
    safeDestroyStream(body);
};

const shouldApplyBilibiliFastFail = (streamInfo) => {
    if (streamInfo.service !== "bilibili") return false;

    try {
        const target = new URL(streamInfo.urls);
        // If current hop already goes through an upstream tunnel endpoint,
        // avoid stacking aggressive timers on top of upstream-side retries.
        if (target.pathname === "/tunnel") {
            return false;
        }
    } catch {
        // Fallback to applying safeguards when URL parsing fails.
    }

    return true;
};

const estimateBilibiliMaxRequestMs = (contentLengthHeader) => {
    const bytes = Number(contentLengthHeader);
    if (!Number.isFinite(bytes) || bytes <= 0) {
        return BILIBILI_MAX_REQUEST_TIMEOUT_MS;
    }

    const estimatedMs = Math.floor((bytes / BILIBILI_MIN_BYTES_PER_SECOND) * 1000);
    return Math.max(
        BILIBILI_MIN_REQUEST_TIMEOUT_MS,
        Math.min(BILIBILI_MAX_REQUEST_TIMEOUT_MS, estimatedMs),
    );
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

const getRouteInfo = (rawUrl) => {
    try {
        const target = new URL(String(rawUrl));
        const isTunnelTarget = target.pathname === "/tunnel";
        return {
            host: target.host || "n/a",
            path: target.pathname || "/",
            protocol: target.protocol || "n/a",
            isTunnelTarget,
            route: isTunnelTarget ? "api->upstream->origin" : "api->origin",
        };
    } catch {
        return {
            host: "invalid",
            path: "invalid",
            protocol: "invalid",
            isTunnelTarget: false,
            route: "api->origin",
        };
    }
};

const shouldStripRangeForHls = (streamInfo) => {
    return streamInfo?.isHLS === true;
};

const shouldStripContentLengthForHls = (streamInfo) => {
    return streamInfo?.isHLS === true;
};

const isHlsContentType = (value) => {
    const contentType = String(value || "").toLowerCase();
    return contentType.includes("mpegurl") || contentType.includes("vnd.apple.mpegurl");
};

const shouldRejectPlaylistDownload = (streamInfo, headers) => {
    if (streamInfo?.isHLS === true) return false;
    if (!isHlsContentType(headers?.["content-type"])) return false;

    const filename = String(streamInfo?.filename || "").toLowerCase();
    return filename.endsWith(".mp4") || filename.endsWith(".mkv") || filename.endsWith(".mov");
};

export default async function (streamInfo, res) {
    const shouldFastFailBilibili = shouldApplyBilibiliFastFail(streamInfo);
    const abortController = new AbortController();
    const startedAt = Date.now();
    let routeInfo = getRouteInfo(streamInfo.urls);
    const tunnelId = streamInfo.tunnelId || "unknown";
    const upstreamRange = shouldStripRangeForHls(streamInfo) ? undefined : (
        streamInfo.range || (streamInfo.service === 'xinpianchang' ? 'bytes=0-' : undefined)
    );
    const rangeHeader = upstreamRange || "none";
    const requestedRangeSpanBytes = parseRangeSpanBytes(upstreamRange);
    let upstreamStatusCode;
    let upstreamContentLength;
    let upstreamContentRange;
    let upstreamAcceptRanges;
    let bytesForwarded = 0;
    let idleTimer;
    let maxRequestTimer;
    let endLogged = false;
    // Always-on end summary (see tunnel-summary.js). The socket counter is
    // read as a delta because keep-alive sockets serve several requests.
    const clientSocket = res.socket;
    const socketBytesAtStart = clientSocket?.bytesWritten ?? 0;
    let upstreamHeadersAt;
    let firstByteAt;
    let lastByteAt;
    let upstreamError;
    let summaryLogged = false;
    const logSummary = () => {
        if (summaryLogged) return;
        summaryLogged = true;
        console.log(formatTunnelSummary({
            tunnelId,
            service: streamInfo.service,
            outcome: classifyTunnelEnd({ responseFinished: res.writableFinished, upstreamError }),
            status: res.statusCode,
            range: upstreamRange,
            expectedBytes: upstreamContentLength,
            bytesFromUpstream: bytesForwarded,
            bytesToClient: clientSocket ? clientSocket.bytesWritten - socketBytesAtStart : undefined,
            startedAt,
            upstreamHeadersAt,
            firstByteAt,
            lastByteAt,
            endedAt: Date.now(),
            host: routeInfo.host,
            message: upstreamError?.message,
        }));
    };
    res.once("close", logSummary);
    const logEnd = (reason, extra = "") => {
        if (endLogged) return;
        endLogged = true;
        const elapsedMs = Math.max(1, Date.now() - startedAt);
        const avgKbps = ((bytesForwarded * 8) / (elapsedMs / 1000) / 1024).toFixed(1);
        const range = streamInfo.range ? ` range=${streamInfo.range}` : "";
        const upstream =
            upstreamStatusCode || upstreamContentLength
                ? ` upstream_status=${upstreamStatusCode ?? "n/a"} upstream_len=${upstreamContentLength ?? "n/a"} upstream_range=${upstreamContentRange ?? "n/a"} upstream_accept_ranges=${upstreamAcceptRanges ?? "n/a"}`
                : "";
        tunnelDebugLog(
            `[TUNNEL] id=${tunnelId} service=${streamInfo.service} type=proxy reason=${reason} status=${res.statusCode ?? "n/a"} elapsed_ms=${elapsedMs} bytes_forwarded=${bytesForwarded} avg_kbps=${avgKbps}${range}${upstream}${extra}`,
        );
    };

    const clearBilibiliTimers = () => {
        if (idleTimer) {
            clearTimeout(idleTimer);
            idleTimer = undefined;
        }
        if (maxRequestTimer) {
            clearTimeout(maxRequestTimer);
            maxRequestTimer = undefined;
        }
    };

    const setupBilibiliTimers = (stream) => {
        if (!shouldFastFailBilibili) return;

        const restartIdleTimer = () => {
            if (idleTimer) clearTimeout(idleTimer);
            idleTimer = setTimeout(() => {
                tunnelDebugWarn(
                    `[TUNNEL] id=${tunnelId} service=bilibili type=proxy reason=upstream_idle_timeout elapsed_ms=${Date.now() - startedAt} range=${rangeHeader}`,
                );
                closeRequest(abortController);
            }, BILIBILI_IDLE_TIMEOUT_MS);
        };

        const maxRequestMs = estimateBilibiliMaxRequestMs(upstreamContentLength);
        maxRequestTimer = setTimeout(() => {
            tunnelDebugWarn(
                `[TUNNEL] id=${tunnelId} service=bilibili type=proxy reason=upstream_request_timeout elapsed_ms=${Date.now() - startedAt} limit_ms=${maxRequestMs} range=${rangeHeader} route=${routeInfo.route}`,
            );
            closeRequest(abortController);
        }, maxRequestMs);

        stream.on("data", restartIdleTimer);
        stream.once("end", clearBilibiliTimers);
        stream.once("close", clearBilibiliTimers);
        stream.once("error", clearBilibiliTimers);

        restartIdleTimer();
    };

    let stopped = false;
    const shutdown = (error) => {
        if (stopped) return;
        stopped = true;
        clearBilibiliTimers();
        logEnd("shutdown");
        closeRequest(abortController);
        if (streamInfo.service === "youtube" && error) {
            if (res.headersSent) res.destroy();
            else { res.statusCode = 502; res.end(); }
        } else {
            closeResponse(res);
        }
        destroyInternalStream(streamInfo.urls);
    };

    try {
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
        res.setHeader('Content-disposition', contentDisposition(streamInfo.filename));

        const requestOptions = {
            headers: mergeProxyHeaders(
                getHeaders(streamInfo.service),
                streamInfo.headers,
                { Range: upstreamRange },
            ),
            signal: abortController.signal,
            maxRedirections: 16,
            dispatcher: defaultAgent,
            ...(shouldFastFailBilibili
                ? {
                    headersTimeout: BILIBILI_HEADERS_TIMEOUT_MS,
                    bodyTimeout: BILIBILI_BODY_TIMEOUT_MS,
                }
                : {}),
        };
        const requestCandidates = getProxyCandidateUrls(streamInfo);
        let upstreamResponse;
        let selectedUrl = streamInfo.urls;

        for (const [index, candidate] of requestCandidates.entries()) {
            try {
                const candidateResponse = await request(candidate, requestOptions);
                const canTryNext = index < requestCandidates.length - 1;
                if (candidateResponse.statusCode >= 400 && candidateResponse.statusCode !== 416 && canTryNext) {
                    discardProxyResponseBody(candidateResponse.body);
                    tunnelDebugWarn(
                        `[TUNNEL CANDIDATE] id=${tunnelId} service=${streamInfo.service} reason=http_${candidateResponse.statusCode} candidate=${index + 1}/${requestCandidates.length} host=${getRouteInfo(candidate).host}`,
                    );
                    continue;
                }
                upstreamResponse = candidateResponse;
                selectedUrl = candidate;
                break;
            } catch (error) {
                if (index >= requestCandidates.length - 1) throw error;
                tunnelDebugWarn(
                    `[TUNNEL CANDIDATE] id=${tunnelId} service=${streamInfo.service} reason=request_error candidate=${index + 1}/${requestCandidates.length} host=${getRouteInfo(candidate).host} message=${error?.message ?? "unknown"}`,
                );
            }
        }

        if (!upstreamResponse) {
            throw new Error("media candidates exhausted");
        }

        streamInfo.urls = selectedUrl;
        routeInfo = getRouteInfo(selectedUrl);
        const { body: stream, headers, statusCode } = upstreamResponse;

        upstreamStatusCode = statusCode;
        upstreamHeadersAt = Date.now();
        upstreamContentLength = headers["content-length"];
        upstreamContentRange = headers["content-range"];
        upstreamAcceptRanges = headers["accept-ranges"];

        if (shouldRejectPlaylistDownload(streamInfo, headers)) {
            tunnelDebugWarn(
                `[TUNNEL ANALYZE] id=${tunnelId} service=${streamInfo.service} reason=playlist_download_rejected upstream_status=${statusCode} upstream_len=${upstreamContentLength ?? "n/a"} route=${routeInfo.route}`,
            );
            discardProxyResponseBody(stream);
            res.status(502).end();
            return;
        }

        res.status(statusCode);

        const stripContentLength = shouldStripContentLengthForHls(streamInfo);
        for (const headerName of ['accept-ranges', 'content-type', 'content-length', 'content-range']) {
            if (stripContentLength && headerName === 'content-length') {
                continue;
            }
            if (headers[headerName]) {
                res.setHeader(headerName, headers[headerName]);
            }
        }

        const requestedRange = typeof upstreamRange === "string" && upstreamRange.length > 0;
        if (requestedRange && statusCode !== 206 && statusCode !== 416) {
            tunnelDebugWarn(
                `[TUNNEL ANALYZE] id=${tunnelId} service=${streamInfo.service} reason=range_status_mismatch requested_range=${rangeHeader} upstream_status=${statusCode} upstream_content_range=${upstreamContentRange ?? "none"} upstream_len=${upstreamContentLength ?? "n/a"} route=${routeInfo.route}`,
            );
        }

        if (statusCode === 206 && !upstreamContentRange) {
            tunnelDebugWarn(
                `[TUNNEL ANALYZE] id=${tunnelId} service=${streamInfo.service} reason=missing_content_range requested_range=${rangeHeader} upstream_status=206 upstream_len=${upstreamContentLength ?? "n/a"} route=${routeInfo.route}`,
            );
        }

        const upstreamLenNum = Number(upstreamContentLength);
        if (requestedRange && Number.isFinite(upstreamLenNum) && upstreamLenNum === 0) {
            tunnelDebugWarn(
                `[TUNNEL ANALYZE] id=${tunnelId} service=${streamInfo.service} reason=zero_length_range requested_range=${rangeHeader} requested_span=${requestedRangeSpanBytes ?? "n/a"} upstream_status=${statusCode} route=${routeInfo.route}`,
            );
        }

        res.once("finish", () => logEnd("finish"));
        res.once("close", () => logEnd("close"));
        stream.on("data", (chunk) => {
            if (chunk?.length) {
                bytesForwarded += chunk.length;
                lastByteAt = Date.now();
                firstByteAt ??= lastByteAt;
            }
        });
        stream.once("end", () => {
            tunnelDebugLog(
                `[TUNNEL] id=${tunnelId} service=${streamInfo.service} type=proxy reason=upstream_end elapsed_ms=${Date.now() - startedAt}`,
            );
        });
        stream.once("close", () => {
            tunnelDebugLog(
                `[TUNNEL] id=${tunnelId} service=${streamInfo.service} type=proxy reason=upstream_close elapsed_ms=${Date.now() - startedAt}`,
            );
        });
        stream.once("error", (error) => {
            upstreamError ??= error;
            tunnelDebugWarn(
                `[TUNNEL] id=${tunnelId} service=${streamInfo.service} type=proxy reason=upstream_error elapsed_ms=${Date.now() - startedAt} message=${error?.message ?? "unknown"}`,
            );
        });

        setupBilibiliTimers(stream);

        tunnelDebugLog(
            `[TUNNEL ROUTE] id=${tunnelId} service=${streamInfo.service} type=proxy route=${routeInfo.route} target=${routeInfo.protocol}//${routeInfo.host}${routeInfo.path} nested_tunnel=${routeInfo.isTunnelTarget} range=${rangeHeader}`,
        );
        tunnelDebugLog(
            `[TUNNEL] id=${tunnelId} service=${streamInfo.service} type=proxy reason=start status=${statusCode} range=${rangeHeader} requested_span=${requestedRangeSpanBytes ?? "n/a"} upstream_len=${upstreamContentLength ?? "n/a"} upstream_content_range=${upstreamContentRange ?? "n/a"} route=${routeInfo.route}`,
        );
        pipe(stream, res, shutdown);
    } catch (error) {
        upstreamError ??= error;
        tunnelDebugWarn(
            `[TUNNEL] id=${tunnelId} service=${streamInfo.service} type=proxy reason=error elapsed_ms=${Date.now() - startedAt} message=${error?.message ?? "unknown"} route=${routeInfo.route} range=${rangeHeader}`,
        );
        shutdown(error);
    }
}
