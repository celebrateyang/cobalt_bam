import * as Storage from "$lib/storage";
import { describeStorage } from "$lib/storage/space";
import { createTsTransmuxer } from "@freesavevideo/amazon-direct/transmux";

// Multi-gigabyte videos can legitimately take hours; stalls end much sooner.
const TOTAL_TIMEOUT_MS = 6 * 60 * 60 * 1000;
// No data at all across several retries.
const STALL_TIMEOUT_MS = 5 * 60 * 1000;
// One stuck request is aborted and only that segment is requested again.
const REQUEST_STALL_TIMEOUT_MS = 30 * 1000;
const STALL_CHECK_INTERVAL_MS = 5000;
// A check this late means the page was frozen, e.g. a phone tab in background.
const FROZEN_GAP_MS = 20 * 1000;
const MAX_RETRIES = 6;
const RETRY_BASE_DELAY_MS = 700;
const MAX_RETRY_DELAY_MS = 10 * 1000;
const OFFLINE_POLL_MS = 1000;

type HlsSegment = {
    url: string,
};

const isAbortError = (error: unknown) => (
    (typeof error === "object" && error && "name" in error && error.name === "AbortError") ||
    String(error).includes("AbortError")
);

class HttpError extends Error {
    constructor(readonly status: number) {
        super(`HTTP ${status}`);
    }
}

const isRetryableStatus = (status: number) => (
    status === 408 || status === 429 || status >= 500
);

const fetchPart = async (url: string, signal: AbortSignal, onData: () => void) => {
    const response = await fetch(url, {
        signal,
        referrerPolicy: "no-referrer",
        cache: "no-store",
    });

    if (!response.ok) {
        throw new HttpError(response.status);
    }
    onData();

    // Read in pieces, so a slow but moving segment is not taken for a stall.
    const chunks: Uint8Array[] = [];
    let size = 0;
    const reader = response.body?.getReader();
    while (reader) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        size += value.byteLength;
        onData();
    }
    const data = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
        data.set(chunk, offset);
        offset += chunk.byteLength;
    }

    return { data, url: response.url, contentType: response.headers.get("content-type") || "" };
};

const parseAttributeList = (line: string) => {
    const attributes: Record<string, string> = {};
    const regex = /([A-Z0-9-]+)=((?:"[^"]*")|[^,]*)/gi;
    let match = regex.exec(line);

    while (match) {
        attributes[match[1]] = match[2].replace(/^"|"$/g, "");
        match = regex.exec(line);
    }

    return attributes;
};

const resolveUrl = (value: string, baseUrl: string) => new URL(value, baseUrl).toString();

const parseMediaPlaylist = (playlistUrl: string, body: string) => {
    if (!body.trimStart().startsWith("#EXTM3U")
        || /^#EXT-X-(?:STREAM-INF|BYTERANGE):/m.test(body)) {
        throw new Error("unsupported_hls_playlist");
    }
    const lines = body
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

    const segments: HlsSegment[] = [];
    let initSegmentUrl: string | undefined;

    for (const line of lines) {
        if (line.startsWith("#EXT-X-KEY")) {
            throw new Error("unsupported_hls_encryption");
        }

        if (line.startsWith("#EXT-X-MAP:")) {
            const attributes = parseAttributeList(line.slice(line.indexOf(":") + 1));
            if (attributes.URI) {
                initSegmentUrl = resolveUrl(attributes.URI, playlistUrl);
            }
            continue;
        }

        if (line.startsWith("#")) {
            continue;
        }

        segments.push({
            url: resolveUrl(line, playlistUrl),
        });
    }

    return {
        initSegmentUrl,
        segments,
    };
};

const hlsFetch = async (url: string, mimeType?: string) => {
    self.postMessage({
        cobaltHlsFetchWorker: {
            started: true,
        },
    });

    const controller = new AbortController();
    const startedAt = Date.now();
    let lastProgressAt = startedAt;
    let stallInterval: ReturnType<typeof setInterval> | null = null;
    let requestController: AbortController | null = null;
    let requestLastProgressAt = startedAt;
    let retries = 0;
    let activeStorage: Awaited<ReturnType<typeof Storage.init>> | undefined;
    const totalTimeout = setTimeout(() => controller.abort(), TOTAL_TIMEOUT_MS);

    const stopTimers = () => {
        clearTimeout(totalTimeout);
        if (stallInterval) {
            clearInterval(stallInterval);
            stallInterval = null;
        }
    };

    const markProgress = () => {
        lastProgressAt = requestLastProgressAt = Date.now();
    };

    const startStallMonitor = () => {
        let lastCheckAt = Date.now();
        stallInterval = setInterval(() => {
            const now = Date.now();
            const gapMs = now - lastCheckAt - STALL_CHECK_INTERVAL_MS;
            lastCheckAt = now;
            if (gapMs > FROZEN_GAP_MS) {
                // Frozen time is not idle time, and its failures are not final.
                lastProgressAt = Math.min(now, lastProgressAt + gapMs);
                retries = 0;
            }
            if (now - lastProgressAt > STALL_TIMEOUT_MS) {
                controller.abort();
            } else if (now - requestLastProgressAt > REQUEST_STALL_TIMEOUT_MS) {
                requestController?.abort();
            }
        }, STALL_CHECK_INTERVAL_MS);
    };

    const pause = (delayMs: number) => new Promise<void>((resolve) => setTimeout(resolve, delayMs));

    // Finished segments are kept: a dropped connection repeats one segment only.
    const loadPart = async (partUrl: string) => {
        retries = 0;
        while (true) {
            while (typeof navigator !== "undefined" && navigator.onLine === false
                && !controller.signal.aborted) {
                await pause(OFFLINE_POLL_MS);
            }
            controller.signal.throwIfAborted();

            const request = requestController = new AbortController();
            const forwardAbort = () => request.abort();
            controller.signal.addEventListener("abort", forwardAbort, { once: true });
            requestLastProgressAt = Date.now();
            try {
                return await fetchPart(partUrl, request.signal, markProgress);
            } catch (reason) {
                const retryable = !(reason instanceof HttpError) || isRetryableStatus(reason.status);
                if (controller.signal.aborted || !retryable || retries >= MAX_RETRIES) throw reason;
                retries += 1;
            } finally {
                requestController = null;
                controller.signal.removeEventListener("abort", forwardAbort);
            }
            await pause(Math.min(MAX_RETRY_DELAY_MS, RETRY_BASE_DELAY_MS * 2 ** (retries - 1)));
        }
    };

    const error = async (code: string, storage = activeStorage) => {
        stopTimers();
        if (storage) {
            await storage.destroy().catch(() => undefined);
        }

        self.postMessage({
            cobaltHlsFetchWorker: {
                error: code,
                diagnostic: code === "queue.storage.quota_exceeded"
                    ? { errorName: "QuotaExceededError", ...await describeStorage() } : undefined,
            },
        });

        return self.close();
    };

    try {
        markProgress();
        startStallMonitor();

        const playlist = await loadPart(url);

        const { initSegmentUrl, segments } = parseMediaPlaylist(
            playlist.url || url,
            new TextDecoder().decode(playlist.data),
        );

        if (!initSegmentUrl && segments.length === 0) {
            return error("queue.fetch.bad_response");
        }

        const allUrls = [
            ...(initSegmentUrl ? [initSegmentUrl] : []),
            ...segments.map((segment) => segment.url),
        ];

        const storage = activeStorage = await Storage.init();
        let offset = 0;
        let downloadedBytes = 0;
        const totalParts = allUrls.length;
        let detectedMimeType = mimeType || "";
        let transmuxer: ReturnType<typeof createTsTransmuxer> | undefined;

        for (let index = 0; index < allUrls.length; index += 1) {
            const { data: buffer, contentType } = await loadPart(allUrls[index]);
            if (!detectedMimeType) {
                detectedMimeType = contentType;
            }

            if (index === 0 && !initSegmentUrl && buffer[0] === 0x47) {
                transmuxer = createTsTransmuxer();
                detectedMimeType = "video/mp4";
            }
            // LibAV's lightweight browser build accepts MP4, but not MPEG-TS.
            // Convert TS incrementally before the local remux/audio pipeline.
            const fragments = transmuxer ? transmuxer.push(buffer) : [buffer];
            for (const fragment of fragments) {
                const written = await storage.write(fragment, offset);
                if (written !== fragment.byteLength || written <= 0) {
                    return error("queue.fetch.network_error", storage);
                }
                offset += written;
            }
            downloadedBytes += buffer.byteLength;

            self.postMessage({
                cobaltHlsFetchWorker: {
                    progress: Math.max(
                        0,
                        Math.min(100, Math.round(((index + 1) / totalParts) * 100)),
                    ),
                    size: downloadedBytes,
                },
            });
        }

        stopTimers();

        const result = Storage.retype(
            await storage.res(),
            detectedMimeType || mimeType || "video/mp4",
        );

        self.postMessage({
            cobaltHlsFetchWorker: {
                result,
            },
        });
    } catch (errorReason) {
        if (typeof errorReason === "object" && errorReason !== null && "name" in errorReason
            && errorReason.name === "QuotaExceededError") {
            return error("queue.storage.quota_exceeded");
        }
        if (isAbortError(errorReason)) {
            return error("queue.fetch.timeout");
        }

        console.error("hls fetch worker failed:", errorReason);
        return error("queue.fetch.network_error");
    }
};

self.postMessage({ cobaltHlsFetchWorker: { started: true } });

self.onmessage = async (event: MessageEvent) => {
    const payload = event.data?.cobaltHlsFetchWorker;
    if (payload?.url) {
        await hlsFetch(payload.url, payload.mimeType);
    }
};
