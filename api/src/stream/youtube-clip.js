import http from "node:http";
import { spawn } from "node:child_process";
import { setMaxListeners } from "node:events";

import { render, selectFfmpegExecutable } from "./ffmpeg.js";
import { getHeaders } from "./shared.js";
import { acquireClipSlot } from "./youtube-clip-slots.js";
import { ClipOutput } from "./youtube-clip-output.js";

// googlevideo throttles open-ended Range reads (~0.5 MB/s measured) while
// bounded 10 MB ranges are served at full speed. FFmpeg always issues
// open-ended reads, so it reads the tracks through a loopback adapter that
// converts each request into bounded chunks.
export const CLIP_SOURCE_CHUNK_BYTES = 10_000_000;
const PROBE_TIMEOUT_MS = 30_000;
const CHUNK_TIMEOUT_MS = 60_000;
// Attempts for one source range before the clip fails.
const SOURCE_ATTEMPTS = 5;
// yt-dlp runs allowed without any successful read in between. A long clip can
// meet 403 many times; the total only stops a clip that barely progresses.
const MAX_URL_REFRESHES = 3;
const MAX_TOTAL_URL_REFRESHES = 20;
const RETRY_DELAY_MS = 500;

export const parseByteRange = (header, size) => {
    if (!header) return { start: 0, end: size - 1 };
    const match = /^bytes=(\d+)-(\d*)$/i.exec(String(header).trim());
    if (!match) return null;
    const start = Number(match[1]);
    const end = match[2] === "" ? size - 1 : Math.min(Number(match[2]), size - 1);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= size) return null;
    return { start, end };
};

// FFmpeg opens several short-lived connections while it reads the header and
// seek index. A small first chunk keeps those probes from pulling (and
// prefetching) full chunks that are then discarded.
export const CLIP_SOURCE_FIRST_CHUNK_BYTES = 1_000_000;

export const chunkRanges = (start, end, chunkBytes = CLIP_SOURCE_CHUNK_BYTES, firstChunkBytes = Math.min(chunkBytes, CLIP_SOURCE_FIRST_CHUNK_BYTES)) => {
    const ranges = [];
    for (let offset = start, size = firstChunkBytes; offset <= end; offset += size, size = chunkBytes) {
        ranges.push([offset, Math.min(end, offset + size - 1)]);
    }
    return ranges;
};

const readContentRangeTotal = (value) => {
    const match = /^bytes \d+-\d+\/(\d+)$/i.exec(String(value || ""));
    const total = match ? Number(match[1]) : NaN;
    return Number.isSafeInteger(total) && total > 0 ? total : null;
};

const pause = (ms, signal) => new Promise(resolve => {
    if (signal?.aborted) return resolve();
    const done = () => { clearTimeout(timer); signal?.removeEventListener("abort", done); resolve(); };
    const timer = setTimeout(done, ms);
    signal?.addEventListener("abort", done);
});

const statusError = (message, status) => Object.assign(new Error(message), { status });

// Holds the current media URLs of one clip. googlevideo can reject a signed URL
// with 403 at any time; the same formats are then extracted again. Tracks and
// prefetched chunks that fail together share one extraction.
export function createClipUrls(urls, refresh, maxRefreshes = MAX_URL_REFRESHES) {
    let current = [...urls];
    let refreshes = 0;
    let unproven = 0;
    let pending = null;
    return {
        get: index => current[index],
        // A read from a current URL succeeded.
        confirm(index, url) { if (current[index] === url) unproven = 0; },
        // Resolves to true when a URL other than the failed one is available.
        async renew(index, failedUrl) {
            if (current[index] !== failedUrl) return true;
            if (!refresh) return false;
            if (!pending) {
                if (unproven >= maxRefreshes || refreshes >= MAX_TOTAL_URL_REFRESHES) return false;
                refreshes++;
                unproven++;
                pending = (async () => {
                    const next = await refresh().catch(error => {
                        console.warn("[youtube-clip] refresh failed:", error?.message || String(error));
                    });
                    if (Array.isArray(next) && next.length === current.length
                        && next.every(url => typeof url === "string" && url)) {
                        current = [...next];
                        console.log("[youtube-clip] refreshed source URLs:", { refreshes });
                    }
                })().finally(() => { pending = null; });
            }
            await pending;
            return current[index] !== failedUrl;
        },
    };
}

// Runs one source request until it succeeds. The first 403 is retried with the
// same URL, because some are transient; further ones need a new URL.
export async function withSourceRetry(attemptRequest, { urls, index, signal, retryDelayMs = RETRY_DELAY_MS }) {
    let forbidden = 0;
    for (let attempt = 1; ; attempt++) {
        const url = urls.get(index);
        try {
            const result = await attemptRequest(url);
            urls.confirm(index, url);
            return result;
        } catch (error) {
            if (signal?.aborted || error?.permanent || attempt >= SOURCE_ATTEMPTS) throw error;
            if (error?.status === 403 && ++forbidden > 1 && !await urls.renew(index, url)) throw error;
            await pause(retryDelayMs * attempt, signal);
            if (signal?.aborted) throw error;
        }
    }
}

// Extracts the video again and returns the URLs of the same tracks.
const refreshClipUrls = async (streamInfo) => {
    const { default: youtube } = await import("../processing/services/youtube.js");
    const response = await youtube({ ...streamInfo.originalRequest, __streamRetry: true });
    if (response?.type !== "youtubeServerClip") throw new Error(response?.error || "youtube_clip_refresh_unusable");
    return response.urls;
};

export async function probeSourceSize(url, { fetchImpl = fetch, headers = {}, signal } = {}) {
    const res = await fetchImpl(url, {
        headers: { ...headers, Range: "bytes=0-0" },
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(PROBE_TIMEOUT_MS)]) : AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
    await res.arrayBuffer().catch(() => undefined);
    const size = res.status === 206 ? readContentRangeTotal(res.headers.get("content-range")) : null;
    if (!size) throw statusError(`youtube_clip_source_unavailable:${res.status}`, res.status);
    return size;
}

// Serve one remote track on 127.0.0.1. Every FFmpeg request is answered from
// sequential bounded upstream ranges, with one chunk fetched ahead.
export async function createChunkedSource(url, size, { fetchImpl = fetch, headers = {}, signal, chunkBytes = CLIP_SOURCE_CHUNK_BYTES,
    urls = createClipUrls([url]), index = 0, retryDelayMs } = {}) {
    const stats = { upstreamBytes: 0, upstreamRequests: 0, failed: false };
    const fetchChunk = (range, requestSignal) => withSourceRetry(
        currentUrl => requestChunk(currentUrl, range, requestSignal),
        { urls, index, signal: requestSignal, retryDelayMs });
    const requestChunk = async (currentUrl, [start, end], requestSignal) => {
        stats.upstreamRequests++;
        const res = await fetchImpl(currentUrl, {
            headers: { ...headers, Range: `bytes=${start}-${end}` },
            signal: AbortSignal.any([requestSignal, AbortSignal.timeout(CHUNK_TIMEOUT_MS)]),
        });
        if (res.status !== 206 || res.headers.get("content-range") !== `bytes ${start}-${end}/${size}`) {
            await res.body?.cancel().catch(() => undefined);
            const error = statusError(`youtube_clip_chunk_http_${res.status}`, res.status);
            // A new URL can point to another encoding of the track. Its bytes
            // must never be joined to those already read.
            if (res.status === 206) error.permanent = true;
            throw error;
        }
        const data = Buffer.from(await res.arrayBuffer());
        if (data.length !== end - start + 1) throw new Error("youtube_clip_chunk_short");
        stats.upstreamBytes += data.length;
        return data;
    };

    const server = http.createServer(async (req, res) => {
        const range = parseByteRange(req.headers.range, size);
        if (!range) {
            res.writeHead(416, { "Content-Range": `bytes */${size}` }).end();
            return;
        }
        const controller = new AbortController();
        const requestSignal = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal;
        req.on("close", () => controller.abort());
        res.on("close", () => controller.abort());
        res.writeHead(206, {
            "Accept-Ranges": "bytes",
            "Content-Range": `bytes ${range.start}-${range.end}/${size}`,
            "Content-Length": String(range.end - range.start + 1),
            "Content-Type": "application/octet-stream",
        });
        const ranges = chunkRanges(range.start, range.end, chunkBytes);
        // FFmpeg closes the connection when it seeks or has enough data. Mark the
        // prefetched chunk as handled so that abort is not an unhandled rejection.
        const prefetch = range => {
            const chunk = fetchChunk(range, requestSignal);
            chunk.catch(() => undefined);
            return chunk;
        };
        let next = ranges.length ? prefetch(ranges[0]) : null;
        try {
            for (let i = 0; i < ranges.length && !requestSignal.aborted; i++) {
                const data = await next;
                next = i + 1 < ranges.length ? prefetch(ranges[i + 1]) : null;
                if (!res.write(data) && !res.destroyed) await new Promise(resolve => {
                    const done = () => { res.off("drain", done); res.off("close", done); resolve(); };
                    res.on("drain", done);
                    res.on("close", done);
                });
            }
            res.end();
        } catch (error) {
            if (!requestSignal.aborted) {
                stats.failed = true;
                console.warn("[youtube-clip] source read failed:", error?.message || String(error));
            }
            res.destroy();
        }
    });
    await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", resolve);
    });
    const { port } = server.address();
    return {
        url: `http://127.0.0.1:${port}/source`,
        stats,
        close: () => {
            server.closeAllConnections?.();
            server.close();
        },
    };
}

export const parseFirstPacketSeconds = (framecrc) => {
    const lines = String(framecrc || "").split(/\r?\n/);
    const tb = /^#tb 0: (\d+)\/(\d+)$/m.exec(framecrc || "");
    const packet = lines.find(line => /^0,\s*-?\d+,/.test(line));
    if (!tb || !packet) return null;
    // framecrc columns are stream, dts, pts. H.264 with B-frames has dts one
    // frame before pts, and -ss seeks by pts: seeking to the keyframe's dts
    // lands on the previous keyframe.
    const pts = Number(packet.split(",")[2].trim());
    const seconds = pts * Number(tb[1]) / Number(tb[2]);
    return Number.isFinite(seconds) && seconds >= 0 ? seconds : null;
};

// Video stream copy starts at a keyframe. Find the last video keyframe at or
// before the requested start and cut both tracks from that exact time. The
// output therefore may begin slightly before the requested start.
export function findKeyframeAtOrBefore(videoUrl, start, streamInfo, spawnProcess = spawn) {
    if (start === 0) return Promise.resolve(0);
    return new Promise((resolve, reject) => {
        const child = spawnProcess(selectFfmpegExecutable(streamInfo), [
            "-hide_banner", "-loglevel", "error", "-nostdin",
            "-ss", String(start), "-i", videoUrl,
            "-map", "0:v:0", "-c", "copy", "-copyts", "-frames:v", "1",
            "-f", "framecrc", "-",
        ], { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
        let out = "", err = "";
        const timer = setTimeout(() => { child.kill("SIGKILL"); reject(new Error("youtube_clip_probe_timeout")); }, PROBE_TIMEOUT_MS);
        child.stdout.on("data", chunk => { out += chunk; });
        child.stderr.on("data", chunk => { err = (err + chunk).slice(-2000); });
        child.on("error", error => { clearTimeout(timer); reject(error); });
        child.on("close", code => {
            clearTimeout(timer);
            const seconds = parseFirstPacketSeconds(out);
            if (code !== 0 || seconds === null || seconds > start + 0.001) {
                reject(new Error(`youtube_clip_probe_failed:${code}:${err.trim().slice(-300)}`));
                return;
            }
            resolve(seconds);
        });
    });
}

export const buildClipArgs = ({ videoInput, audioInput, cutStart, end }) => {
    const seek = cutStart.toFixed(3);
    if (!audioInput) {
        // A progressive H.264/AAC MP4 holds both tracks. Copy the video from
        // the keyframe and re-encode AAC for the same reason as Opus below.
        // Fragmented MP4 can be written to a pipe.
        return [
            "-nostdin",
            "-ss", seek, "-i", videoInput,
            "-t", (end - cutStart).toFixed(3),
            "-map", "0:v:0", "-map", "0:a:0",
            "-c:v", "copy",
            "-c:a", "aac", "-b:a", "128k",
            "-avoid_negative_ts", "make_zero",
            "-movflags", "frag_keyframe+empty_moov+default_base_moof",
            "-f", "mp4", "pipe:3",
        ];
    }
    return [
        "-nostdin",
        "-ss", seek, "-i", videoInput,
        "-ss", seek, "-i", audioInput,
        "-t", (end - cutStart).toFixed(3),
        "-map", "0:v:0", "-map", "1:a:0",
        // Copying audio would start at the audio track's seek index entry,
        // several seconds before the video keyframe. Decoding drops the samples
        // before the cut point exactly; Opus encoding is cheap.
        "-c:v", "copy",
        "-c:a", "libopus", "-b:a", "160k",
        "-avoid_negative_ts", "make_zero",
        "-f", "webm", "pipe:3",
    ];
};

// Audio is always re-encoded, so an audio clip starts exactly at the requested
// time. Per-format options match convertAudio in ffmpeg.js.
export const buildAudioClipArgs = ({ input, start, end, format, bitrate }) => [
    "-nostdin",
    "-ss", start.toFixed(3), "-i", input,
    "-t", (end - start).toFixed(3),
    "-map", "0:a:0", "-vn",
    "-b:a", `${bitrate}k`,
    ...(format === "mp3" && bitrate === "8" ? ["-ar", "12000"] : []),
    ...(format === "opus" ? ["-vbr", "off"] : []),
    ...(format === "m4a" ? ["-c:a", "aac", "-movflags", "frag_keyframe+empty_moov+delay_moov", "-frag_duration", "1000000"] : []),
    "-f", format === "m4a" ? "ipod" : format, "pipe:3",
];

export const estimateAudioClipBytes = ({ seconds, format, bitrate }) =>
    // WAV is 16-bit stereo PCM at 48 kHz and ignores the bitrate.
    Math.ceil(seconds * (format === "wav" ? 192_000 : Number(bitrate) * 125) * 1.02);

// A disconnected browser normally returns within seconds. After this time its
// slot may go to someone else.
const PAUSED_SLOT_MS = 30_000;
// Each completed clip keeps up to the resume window in memory for a while.
const MAX_COMPLETED_OUTPUTS = 3;
// Running and recently completed clips by tunnel ID.
const outputs = new Map();

const parseClipOffset = value => {
    const offset = /^\d{1,15}$/.test(String(value ?? "")) ? Number(value) : 0;
    return Number.isSafeInteger(offset) ? offset : 0;
};

export default async function youtubeClipStream(streamInfo, client, deps = {}) {
    const { tunnelId } = streamInfo;
    const offset = parseClipOffset(streamInfo.clipOffset);
    const existing = tunnelId ? outputs.get(tunnelId) : undefined;
    // Our page never opens the same clip from its start twice; a download
    // manager or extension that copies the link does. It must neither take the
    // connection over nor restart the clip: the page still needs its position.
    const alive = existing && (existing.completed || !existing.destroyed);
    if (offset === 0 && alive && (existing.connected || !existing.attach(client))) {
        console.warn("[youtube-clip] duplicate request refused:", { totalBytes: existing.totalBytes,
            connected: existing.connected, completed: existing.completed,
            userAgent: String(streamInfo.clientUserAgent || "unknown").slice(0, 200) });
        client.statusCode = 409;
        client.end();
        return;
    }
    if (offset === 0 ? alive : existing?.attach(client, offset)) {
        console.log("[youtube-clip] resumed:", { offset, totalBytes: existing.totalBytes, completed: existing.completed });
        return;
    }
    if (offset > 0) {
        // Never answer with the start of a clip when its middle was requested.
        console.warn("[youtube-clip] cannot resume:", { offset, known: !!existing, totalBytes: existing?.totalBytes });
        client.statusCode = 410;
        client.end();
        return;
    }
    existing?.expire();

    const res = new ClipOutput(deps.output);
    // The browser repeats the same tunnel request until a slot is free.
    const releaseSlot = acquireClipSlot(undefined, {
        isIdle: () => res.pausedAt !== null && Date.now() - res.pausedAt >= PAUSED_SLOT_MS,
        evict: () => res.expire(),
    });
    if (!releaseSlot) {
        client.statusCode = 503;
        client.setHeader("Retry-After", "5");
        client.end();
        return;
    }
    if (client.destroyed) { releaseSlot(); return; }
    if (tunnelId) {
        outputs.set(tunnelId, res);
        res.on("expired", () => { if (outputs.get(tunnelId) === res) outputs.delete(tunnelId); });
        res.on("finish", () => {
            const completed = [...outputs.values()].filter(output => output.completed);
            for (const output of completed.slice(0, -MAX_COMPLETED_OUTPUTS)) output.expire();
        });
    }
    res.attach(client);
    const clip = streamInfo.youtubeClip;
    const urls = Array.isArray(streamInfo.urls) ? streamInfo.urls : [];
    const controller = new AbortController();
    setMaxListeners(Infinity, controller.signal);
    const sources = [];
    const startedAt = Date.now();
    const closeSources = () => {
        controller.abort();
        for (const source of sources) source.close();
    };
    res.on("close", () => {
        releaseSlot();
        closeSources();
        console.log("[youtube-clip] done:", {
            ms: Date.now() - startedAt,
            upstreamBytes: sources.reduce((sum, s) => sum + s.stats.upstreamBytes, 0),
            upstreamRequests: sources.reduce((sum, s) => sum + s.stats.upstreamRequests, 0),
            sourceFailed: sources.some(s => s.stats.failed),
            completed: res.completed,
            outputBytes: res.totalBytes,
        });
    });

    try {
        if (clip?.version !== 3 || (urls.length !== 1 && urls.length !== 2) || !Number.isSafeInteger(clip.start)
            || !Number.isSafeInteger(clip.end) || clip.end <= clip.start
            || (clip.audioOnly && (urls.length !== 1 || !streamInfo.audioFormat || !streamInfo.audioBitrate))) {
            throw new Error("youtube_clip_invalid_stream");
        }
        const headers = getHeaders("youtube");
        const options = { fetchImpl: deps.fetchImpl, headers, signal: controller.signal };
        if (!options.fetchImpl) delete options.fetchImpl;
        const clipUrls = createClipUrls(urls, deps.refreshUrls
            || (streamInfo.originalRequest ? () => refreshClipUrls(streamInfo) : undefined));
        const retry = { urls: clipUrls, signal: controller.signal, retryDelayMs: deps.retryDelayMs };
        const sizes = await Promise.all(urls.map((_, index) =>
            withSourceRetry(url => probeSourceSize(url, options), { ...retry, index })));
        for (let i = 0; i < urls.length; i++) {
            sources.push(await createChunkedSource(urls[i], sizes[i], { ...options, ...retry, index: i }));
        }
        // FFmpeg treats a source that breaks off as its end and exits with 0.
        const inputFailed = () => sources.some(source => source.stats.failed);
        if (clip.audioOnly) {
            if (res.destroyed) return;
            const { audioFormat: format, audioBitrate: bitrate } = streamInfo;
            const args = buildAudioClipArgs({ input: sources[0].url, start: clip.start, end: clip.end, format, bitrate });
            res.setHeader("X-Clip-Start", clip.start.toFixed(3));
            await (deps.render || render)(res, { ...streamInfo, inputFailed, urls: sources.map(s => s.url),
                estimatedLength: estimateAudioClipBytes({ seconds: clip.end - clip.start, format, bitrate }) }, args);
            return;
        }
        const cutStart = await (deps.findKeyframe || findKeyframeAtOrBefore)(sources[0].url, clip.start, streamInfo);
        if (res.destroyed) return;
        const sourceDuration = Number(clip.sourceDuration);
        const estimatedLength = Number.isFinite(sourceDuration) && sourceDuration > 0
            ? Math.ceil(sizes.reduce((sum, size) => sum + size, 0) * ((clip.end - cutStart) / sourceDuration) * 1.05)
            : -1;
        const args = buildClipArgs({ videoInput: sources[0].url, audioInput: sources[1]?.url, cutStart, end: clip.end });
        res.setHeader("X-Clip-Start", cutStart.toFixed(3));
        await (deps.render || render)(res, { ...streamInfo, inputFailed, urls: sources.map(s => s.url), estimatedLength }, args);
    } catch (error) {
        console.warn("[youtube-clip] failed:", error?.message || String(error));
        closeSources();
        if (res.headersSent) res.destroy();
        else { res.statusCode = 502; res.end(); }
    }
}
