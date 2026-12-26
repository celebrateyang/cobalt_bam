import * as Storage from "$lib/storage";
import { describeStorage } from "$lib/storage/space";

// Long videos at modest speeds can legitimately take more than an hour.
// Lack of progress is handled by the stall timers below.
const TOTAL_TIMEOUT_MS = 6 * 60 * 60 * 1000;
const STALL_TIMEOUT_MS = 90 * 1000;
// When the transfer can continue with a Range request, one stuck request is
// aborted and retried from the received offset instead of failing the job.
const REQUEST_STALL_TIMEOUT_MS = 30 * 1000;
// Overall bound for resumable range transfers, covering several retries.
const RANGED_STALL_TIMEOUT_MS = 5 * 60 * 1000;
// Server HLS processing may need up to 110s plus media validation before its
// first byte. Keep the normal stall bound once actual delivery has begun.
const FIRST_BYTE_TIMEOUT_MS = 130 * 1000;
const NETWORK_STALL_NOTICE_MS = 15 * 1000;
// Requests in a row that were stopped for a stall without receiving a byte.
// The server usually sent the data (seen in upstream logs), so the user is
// told the connection to the download server looks broken.
const CONNECTION_SUSPECT_STALLS = 2;
const STALL_CHECK_INTERVAL_MS = 5000;
// A stall-check tick this late means the page (and this worker) was frozen,
// typically a mobile tab in the background.
const FROZEN_GAP_MS = 20 * 1000;
// After the page returns, a request this long without data is assumed dead:
// mobile browsers often drop connections while a tab is hidden.
const RESUME_REQUEST_STALL_MS = 10 * 1000;
const OFFLINE_POLL_MS = 1000;
const MAX_RETRIES = 10;
const INITIAL_RANGE_CHUNK_BYTES = 8 * 1024 * 1024;
const MIN_RANGE_CHUNK_BYTES = 1 * 1024 * 1024;
const MAX_RANGE_CHUNK_BYTES = 8 * 1024 * 1024;
const FAST_CHUNK_MS = 4000;
const SLOW_CHUNK_MS = 15000;
const RETRY_BASE_DELAY_MS = 700;

type FetchWorkerTuning = {
    initialChunkBytes?: number,
    maxChunkBytes?: number,
    fastChunkMs?: number,
    slowChunkMs?: number,
    useRangeRequests?: boolean,
    failOnUnverifiableResume?: boolean,
    // The source proxies a fixed file and answers within seconds, so a ranged
    // request with no data yet can be retried like any stuck request instead
    // of waiting out the long server-processing first-byte bound.
    fastFirstByte?: boolean,
};

type FetchWorkerResume = {
    enabled?: boolean,
    slot?: number,
    fileName?: string,
    receivedBytes?: number,
    expectedSize?: number,
    contentType?: string,
};

type FetchWorkerValidation = {
    expectedContentTypePrefixes?: string[],
    minBytes?: number,
    requireReliableSize?: boolean,
};

const isAbortError = (e: unknown) => (
    (typeof e === "object" && e && "name" in e && e.name === "AbortError") ||
    String(e).includes("AbortError")
);

const isRetryableNetworkError = (e: unknown) => {
    if (isAbortError(e)) return false;

    if (e instanceof TypeError) {
        return true;
    }

    const message = String(e).toLowerCase();
    return [
        "failed to fetch",
        "network error",
        "networkerror",
        "terminated",
        "load failed",
    ].some((pattern) => message.includes(pattern));
};

const isStorageWriteError = (e: unknown) => {
    const message = String(e).toLowerCase();
    return message.includes("storage_write");
};

const isRetryableHttpStatus = (status: number) => (
    status === 408 ||
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504
);

const parseRetryAfterMs = (value: string | null) => {
    if (!value) return;

    const asSeconds = Number(value);
    if (Number.isFinite(asSeconds) && asSeconds >= 0) {
        return Math.floor(asSeconds * 1000);
    }

    const asDateMs = Date.parse(value);
    if (Number.isFinite(asDateMs)) {
        const remaining = asDateMs - Date.now();
        if (remaining > 0) {
            return Math.floor(remaining);
        }
    }
};

const clampChunkSize = (size: number, maxChunkBytes = MAX_RANGE_CHUNK_BYTES) => (
    Math.max(MIN_RANGE_CHUNK_BYTES, Math.min(maxChunkBytes, size))
);

const getBackoffDelayMs = (retryCount: number, retryAfterMs?: number) => {
    if (retryAfterMs && Number.isFinite(retryAfterMs)) {
        return Math.max(250, Math.min(15000, retryAfterMs));
    }

    const exponential = RETRY_BASE_DELAY_MS * (2 ** Math.max(0, retryCount - 1));
    const jitter = Math.floor(Math.random() * 250);
    return Math.max(250, Math.min(10000, exponential + jitter));
};

// Set by the running download; the page tells the worker it is visible again.
let handlePageVisible: (() => void) | null = null;

const tuneChunkSizeOnSuccess = (
    currentChunkBytes: number,
    bytesReceived: number,
    expectedChunkBytes: number | undefined,
    elapsedMs: number,
    fastChunkMs: number,
    slowChunkMs: number,
    maxChunkBytes: number,
) => {
    if (!expectedChunkBytes || bytesReceived < expectedChunkBytes) {
        return currentChunkBytes;
    }

    if (elapsedMs <= fastChunkMs) {
        return clampChunkSize(currentChunkBytes * 2, maxChunkBytes);
    }

    if (elapsedMs >= slowChunkMs) {
        return clampChunkSize(Math.floor(currentChunkBytes / 2), maxChunkBytes);
    }

    return currentChunkBytes;
};

const parseContentRangeTotal = (value: string | null) => {
    if (!value) return;

    const match = /^bytes\s+\d+-\d+\/(\d+|\*)$/i.exec(value.trim());
    if (!match || match[1] === "*") return;

    const total = Number(match[1]);
    if (!Number.isFinite(total) || total <= 0) return;

    return total;
};

const parseContentRangeBounds = (value: string | null) => {
    if (!value) return;

    const match = /^bytes\s+(\d+)-(\d+)\/(\d+|\*)$/i.exec(value.trim());
    if (!match || match[3] === "*") return;

    const start = Number(match[1]);
    const end = Number(match[2]);
    const total = Number(match[3]);

    if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        !Number.isFinite(total) ||
        start < 0 ||
        end < start ||
        total <= 0
    ) {
        return;
    }

    return { start, end, total };
};

const normalizeTuning = (tuning?: FetchWorkerTuning) => {
    const normalizedMaxChunkBytes = clampChunkSize(
        Math.floor(
            Number.isFinite(tuning?.maxChunkBytes)
                ? Number(tuning?.maxChunkBytes)
                : MAX_RANGE_CHUNK_BYTES
        ),
    );

    const normalizedInitialChunkBytes = clampChunkSize(
        Math.floor(
            Number.isFinite(tuning?.initialChunkBytes)
                ? Number(tuning?.initialChunkBytes)
                : INITIAL_RANGE_CHUNK_BYTES
        ),
        normalizedMaxChunkBytes,
    );

    const normalizedFastChunkMs = (
        Number.isFinite(tuning?.fastChunkMs) && Number(tuning?.fastChunkMs) > 0
            ? Math.floor(Number(tuning?.fastChunkMs))
            : FAST_CHUNK_MS
    );

    const normalizedSlowChunkMs = Math.max(
        normalizedFastChunkMs + 1000,
        Number.isFinite(tuning?.slowChunkMs) && Number(tuning?.slowChunkMs) > 0
            ? Math.floor(Number(tuning?.slowChunkMs))
            : SLOW_CHUNK_MS,
    );

    return {
        maxChunkBytes: normalizedMaxChunkBytes,
        initialChunkBytes: normalizedInitialChunkBytes,
        fastChunkMs: normalizedFastChunkMs,
        slowChunkMs: normalizedSlowChunkMs,
        useRangeRequests: tuning?.useRangeRequests !== false,
        failOnUnverifiableResume: tuning?.failOnUnverifiableResume === true,
        fastFirstByte: tuning?.fastFirstByte === true,
    };
};

const normalizeValidation = (validation?: FetchWorkerValidation) => ({
    expectedContentTypePrefixes: Array.isArray(validation?.expectedContentTypePrefixes)
        ? validation.expectedContentTypePrefixes
            .map((value) => String(value || "").toLowerCase().trim())
            .filter(Boolean)
        : [],
    minBytes: Number.isFinite(validation?.minBytes) && Number(validation?.minBytes) > 0
        ? Math.floor(Number(validation?.minBytes))
        : 0,
    requireReliableSize: validation?.requireReliableSize === true,
});

const isLikelyHtmlResponse = (contentType: string) => {
    const normalized = contentType.toLowerCase();
    return normalized.startsWith("text/html") ||
        normalized.startsWith("application/xhtml") ||
        normalized.startsWith("text/plain");
};

const fetchFile = async (
    url: string,
    urlCandidates?: string[],
    tuning?: FetchWorkerTuning,
    resume?: FetchWorkerResume,
    validation?: FetchWorkerValidation,
) => {
    // Let the runner know this worker booted successfully,
    // so it can distinguish "slow network" vs "worker failed to load".
    self.postMessage({
        cobaltFetchWorker: {
            started: true,
        }
    });

    const candidates = [url, ...(Array.isArray(urlCandidates) ? urlCandidates : [])]
        .filter((value, index, list) => (
            typeof value === "string" && value.length > 0 && list.indexOf(value) === index
        ));
    let candidateIndex = 0;
    let activeUrl = candidates[0];
    const advanceCandidate = () => {
        if (candidateIndex >= candidates.length - 1) return false;
        candidateIndex += 1;
        activeUrl = candidates[candidateIndex];
        return true;
    };
    const runtimeTuning = normalizeTuning(tuning);
    const runtimeValidation = normalizeValidation(validation);
    const debug = Boolean(tuning);
    const debugPrefix = "[FETCH DEBUG]";
    const logDebug = (message: string, extra?: Record<string, unknown>) => {
        if (!debug) return;
        if (extra) {
            console.log(debugPrefix, message, extra);
            return;
        }
        console.log(debugPrefix, message);
    };
    const resumeEnabled = Boolean(resume?.enabled);
    const resumeSlot = Number.isFinite(resume?.slot) ? Number(resume?.slot) : undefined;
    let storage: Awaited<ReturnType<typeof Storage.init>> | null = null;
    let receivedBytes = 0;
    // A retry may receive a fresh tunnel. Strict services only append to a
    // saved prefix when the new response reports the same total size.
    let resumeSnapshotSize: number | undefined;
    // Bytes of a saved file that this attempt kept instead of downloading.
    let resumedBytes = 0;
    let expectedSize: number | undefined;
    let expectedSizeReliable = false;
    let shortRangeEndCandidate: number | undefined;
    let contentType = "application/octet-stream";
    let abortReason: "timeout" | "stalled" | null = null;
    const controller = new AbortController();
    const startedAt = Date.now();
    let lastProgressAt = startedAt;
    let networkStalled = false;
    let stallInterval: ReturnType<typeof setInterval> | null = null;
    // Per-request state for retrying a stuck ranged request.
    let requestController: AbortController | null = null;
    let requestLastProgressAt = startedAt;
    let requestStallRetryEnabled = false;
    let requestAbortedForStall = false;
    let retries = 0;
    let wakeRetryWait: (() => void) | null = null;
    let lastStallCheckAt = startedAt;
    // Zero-byte stall diagnostics for the current request and the job.
    let requestHadData = false;
    let requestHeadersAt: number | null = null;
    let zeroByteStalls = 0;
    let lastZeroByteStallHadHeaders: boolean | null = null;
    let connectionSuspect = false;
    const totalTimeout = setTimeout(() => {
        abortReason = "timeout";
        controller.abort();
    }, TOTAL_TIMEOUT_MS);

    const markProgress = () => {
        if (networkStalled) {
            networkStalled = false;
            self.postMessage({
                cobaltFetchWorker: {
                    networkStalled: false,
                },
            });
        }
        lastProgressAt = Date.now();
        requestLastProgressAt = lastProgressAt;
        requestHadData = true;
        zeroByteStalls = 0;
        if (connectionSuspect) {
            connectionSuspect = false;
            self.postMessage({ cobaltFetchWorker: { connectionSuspect: false } });
        }
    };

    // Protocol of the last finished request to the download host (h2, h3...).
    // Best effort: browsers may hide it for cross-origin resources.
    const readProtocol = () => {
        try {
            const host = new URL(activeUrl).host;
            const entries = (self.performance?.getEntriesByType?.("resource") ?? []) as PerformanceResourceTiming[];
            for (let i = entries.length - 1; i >= 0; i--) {
                try {
                    if (new URL(entries[i].name).host === host && entries[i].nextHopProtocol) {
                        return entries[i].nextHopProtocol.slice(0, 20);
                    }
                } catch { /* ignore unparsable entries */ }
            }
        } catch { /* unavailable */ }
        return undefined;
    };

    const abortRequestIfIdle = (idleLimitMs: number) => {
        if (
            requestStallRetryEnabled &&
            requestController &&
            !requestController.signal.aborted &&
            Date.now() - requestLastProgressAt > idleLimitMs
        ) {
            requestAbortedForStall = true;
            requestController.abort();
        }
    };

    // The page came back after being hidden or frozen. Connections may have
    // died meanwhile, and retries may have been spent while the network was
    // unavailable: restart a stuck request now with a fresh retry budget.
    // frozenMs is time the worker could not run; it does not count as idle.
    const resumeAfterPause = (frozenMs: number) => {
        if (frozenMs > 0) {
            lastProgressAt = Math.min(Date.now(), lastProgressAt + frozenMs);
        }
        retries = 0;
        wakeRetryWait?.();
        abortRequestIfIdle(RESUME_REQUEST_STALL_MS);
    };

    // Like setTimeout, but a page resume ends the wait early.
    const pauseBeforeRetry = (delayMs: number) => new Promise<void>((resolve, reject) => {
        if (controller.signal.aborted) {
            reject(new DOMException("The operation was aborted", "AbortError"));
            return;
        }
        const settle = () => {
            clearTimeout(timer);
            controller.signal.removeEventListener("abort", onAbort);
            wakeRetryWait = null;
        };
        const timer = setTimeout(() => { settle(); resolve(); }, Math.max(0, delayMs));
        const onAbort = () => {
            settle();
            reject(new DOMException("The operation was aborted", "AbortError"));
        };
        controller.signal.addEventListener("abort", onAbort, { once: true });
        wakeRetryWait = () => { settle(); resolve(); };
    });

    // Retrying while the device is offline only burns the retry budget. Wait
    // for the network instead; the stall monitor still bounds the wait.
    const waitWhileOffline = async () => {
        let waited = false;
        while (typeof navigator !== "undefined" && navigator.onLine === false) {
            waited = true;
            await pauseBeforeRetry(OFFLINE_POLL_MS);
        }
        return waited;
    };

    const startStallMonitor = () => {
        lastStallCheckAt = Date.now();
        stallInterval = setInterval(() => {
            const now = Date.now();
            const tickGapMs = now - lastStallCheckAt - STALL_CHECK_INTERVAL_MS;
            lastStallCheckAt = now;
            if (tickGapMs > FROZEN_GAP_MS) {
                resumeAfterPause(tickGapMs);
            }
            const idleMs = now - lastProgressAt;
            const stallLimitMs = receivedBytes === 0 && !runtimeTuning.fastFirstByte
                ? FIRST_BYTE_TIMEOUT_MS
                : requestStallRetryEnabled ? RANGED_STALL_TIMEOUT_MS : STALL_TIMEOUT_MS;
            if (idleMs > stallLimitMs) {
                abortReason = "stalled";
                controller.abort();
                return;
            }
            abortRequestIfIdle(REQUEST_STALL_TIMEOUT_MS);
            if (idleMs > NETWORK_STALL_NOTICE_MS && !networkStalled) {
                networkStalled = true;
                self.postMessage({
                    cobaltFetchWorker: {
                        networkStalled: true,
                    },
                });
            }
        }, STALL_CHECK_INTERVAL_MS);
    };

    const stopTimers = () => {
        handlePageVisible = null;
        clearTimeout(totalTimeout);
        if (stallInterval) {
            clearInterval(stallInterval);
            stallInterval = null;
        }
    };

    const buildResumeSnapshot = async () => {
        if (!resumeEnabled || !storage || resumeSlot === undefined) return null;
        const fileName = storage.getName();
        const persistedSize = await storage.getSize().catch(() => receivedBytes);
        const safeReceived = Math.max(
            0,
            Math.min(
                Number.isFinite(persistedSize) ? persistedSize : receivedBytes,
                receivedBytes,
            ),
        );
        if (!fileName || safeReceived <= 0) return null;

        return {
            slot: resumeSlot,
            fileName,
            receivedBytes: safeReceived,
            // Before a verified response, keep the size the saved file was
            // checked against, so a later retry can still verify it.
            expectedSize: expectedSizeReliable ? expectedSize : resumeSnapshotSize,
            contentType,
        };
    };

    const buildFailureDiagnostic = (
        failureKind: "http_status" | "html_response" | "content_type" | "network",
        response?: Response,
    ) => {
        let candidateHost: string | undefined;
        try {
            candidateHost = new URL(activeUrl).hostname;
        } catch {
            // Never forward an unparsed URL because it may contain signed query data.
        }
        return {
            candidateHost,
            candidateIndex,
            candidateCount: candidates.length,
            httpStatus: response?.status,
            contentType: response?.headers.get("Content-Type")?.slice(0, 120) || undefined,
            failureKind,
            zeroByteStalls: zeroByteStalls || undefined,
            stalledWithHeaders: lastZeroByteStallHadHeaders ?? undefined,
            protocol: readProtocol(),
        };
    };

    const error = async (
        code: string,
        resumeSnapshot?: Awaited<ReturnType<typeof buildResumeSnapshot>>,
        diagnostic?: ReturnType<typeof buildFailureDiagnostic>,
    ) => {
        const effectiveDiagnostic = diagnostic ?? (
            code === "queue.fetch.network_error" ||
            code === "queue.fetch.timeout" ||
            code === "queue.fetch.stalled"
                ? buildFailureDiagnostic("network")
                : undefined
        );
        stopTimers();
        if (storage) {
            if (resumeSnapshot) {
                await storage.close().catch(() => undefined);
            } else {
                await storage.destroy().catch(() => undefined);
            }
        }

        const quotaDiagnostic = code === "queue.storage.quota_exceeded"
            ? { errorName: "QuotaExceededError", storedBytes: receivedBytes, ...await describeStorage() } : undefined;

        logDebug("worker_error", {
            code,
            elapsedMs: Date.now() - startedAt,
        });

        self.postMessage({
            cobaltFetchWorker: {
                error: code,
                resume: resumeSnapshot,
                diagnostic: quotaDiagnostic ?? effectiveDiagnostic,
                resumedBytes,
            }
        });
        return self.close();
    };

    try {
        let largestExpectedSize = 0;
        let highestReportedProgress = 0;
        let rangeChunkBytes = runtimeTuning.initialChunkBytes;
        let upstreamIgnoresRange = false;
        let forwardJobAbort: (() => void) | null = null;
        let resumeVerificationPending = false;
        logDebug("worker_start", {
            candidateHost: (() => { try { return new URL(activeUrl).host; } catch { return "invalid"; } })(),
            candidateCount: candidates.length,
            initialChunkBytes: rangeChunkBytes,
            maxChunkBytes: runtimeTuning.maxChunkBytes,
            fastChunkMs: runtimeTuning.fastChunkMs,
            slowChunkMs: runtimeTuning.slowChunkMs,
            resumeEnabled,
            resumeSlot: resumeSlot ?? null,
            resumeFileName: resume?.fileName ?? null,
            resumeReceivedBytes: resume?.receivedBytes ?? null,
        });

        if (
            resumeEnabled &&
            resumeSlot !== undefined &&
            typeof resume?.fileName === "string" &&
            resume.fileName.length > 0
        ) {
            const resumedStorage = await Storage.openExisting(resume.fileName);
            if (resumedStorage) {
                storage = resumedStorage;
                const persistedSize = await resumedStorage.getSize().catch(() => 0);
                const resumeOffset = Number.isFinite(resume.receivedBytes)
                    ? Number(resume.receivedBytes)
                    : persistedSize;
                receivedBytes = Math.max(0, Math.min(resumeOffset, persistedSize));
                if (Number.isFinite(resume.expectedSize) && Number(resume.expectedSize) > 0) {
                    expectedSize = Number(resume.expectedSize);
                    expectedSizeReliable = false;
                    resumeSnapshotSize = expectedSize;
                }
                // A file that finished in an earlier attempt is checked by
                // fetching its last byte again: the response total must match
                // before the saved file is reused.
                if (expectedSize && expectedSize > 1 && receivedBytes >= expectedSize) {
                    receivedBytes = expectedSize - 1;
                }
                resumedBytes = receivedBytes;
                resumeVerificationPending = receivedBytes > 0;
                if (typeof resume.contentType === "string" && resume.contentType.length > 0) {
                    contentType = resume.contentType;
                }

                logDebug("resume_restored", {
                    slot: resumeSlot,
                    fileName: resume.fileName,
                    receivedBytes,
                    persistedSize,
                    expectedSize: expectedSize ?? null,
                });
            } else {
                logDebug("resume_not_found", {
                    slot: resumeSlot,
                    fileName: resume.fileName,
                });
            }
        }

        const reportProgress = () => {
            // Chunked server merges often have no usable length. Still report
            // bytes so the UI can distinguish an active transfer from startup.
            if (!expectedSize || (!expectedSizeReliable && expectedSize <= receivedBytes)) {
                self.postMessage({ cobaltFetchWorker: { size: receivedBytes } });
                return;
            }

            largestExpectedSize = Math.max(largestExpectedSize, expectedSize, receivedBytes);
            if (largestExpectedSize <= 0) return;

            const percentage = Math.max(
                0,
                Math.min(100, Math.round((receivedBytes / largestExpectedSize) * 100))
            );
            const stablePercentage = Math.max(highestReportedProgress, percentage);
            highestReportedProgress = stablePercentage;

            self.postMessage({
                cobaltFetchWorker: {
                    progress: stablePercentage,
                    size: receivedBytes,
                }
            });
        };

        markProgress();
        startStallMonitor();
        handlePageVisible = () => resumeAfterPause(0);
        if (receivedBytes > 0) {
            reportProgress();
        }

        while (true) {
            const headers: Record<string, string> = {};
            const rangeStart = receivedBytes;
            let requestedRangeEnd: number | undefined;

            if (runtimeTuning.useRangeRequests === false) {
                // Some direct CDNs reject browser Range requests even though a
                // normal GET is downloadable. In that mode, fetch the resource
                // once and keep the Direct Bridge entirely client-side.
            } else if (expectedSizeReliable && expectedSize) {
                if (receivedBytes >= expectedSize) {
                    break;
                }

                requestedRangeEnd = Math.min(
                    expectedSize - 1,
                    receivedBytes + rangeChunkBytes - 1,
                );
                headers.Range = `bytes=${receivedBytes}-${requestedRangeEnd}`;
            } else if (receivedBytes > 0) {
                requestedRangeEnd = receivedBytes + rangeChunkBytes - 1;
                headers.Range = `bytes=${receivedBytes}-${requestedRangeEnd}`;
            } else {
                // Start with a bounded range to avoid one fragile long-lived connection.
                requestedRangeEnd = rangeChunkBytes - 1;
                headers.Range = `bytes=0-${requestedRangeEnd}`;
            }

            let expectedChunkBytes =
                requestedRangeEnd != null
                    ? requestedRangeEnd - rangeStart + 1
                    : undefined;

            if (forwardJobAbort) {
                controller.signal.removeEventListener("abort", forwardJobAbort);
            }
            const currentRequest = new AbortController();
            forwardJobAbort = () => currentRequest.abort();
            controller.signal.addEventListener("abort", forwardJobAbort, { once: true });
            requestController = currentRequest;
            requestAbortedForStall = false;
            requestLastProgressAt = Date.now();
            requestHadData = false;
            requestHeadersAt = null;
            // Only a verified ranged continuation can safely retry a stuck
            // request; the first byte keeps the longer server-processing bound
            // unless the source is known to answer quickly.
            requestStallRetryEnabled = requestedRangeEnd != null
                && !upstreamIgnoresRange
                && (receivedBytes > 0 || runtimeTuning.fastFirstByte);

            const retryStalledRequest = async () => {
                if (!requestAbortedForStall || controller.signal.aborted) return false;
                requestAbortedForStall = false;
                if (!requestHadData) {
                    zeroByteStalls++;
                    lastZeroByteStallHadHeaders = requestHeadersAt !== null;
                    if (zeroByteStalls >= CONNECTION_SUSPECT_STALLS && !connectionSuspect) {
                        connectionSuspect = true;
                        self.postMessage({ cobaltFetchWorker: { connectionSuspect: true } });
                    }
                    logDebug("request_zero_byte_stall", {
                        offset: receivedBytes,
                        zeroByteStalls,
                        headersReceived: lastZeroByteStallHadHeaders,
                    });
                }
                if (retries >= MAX_RETRIES) {
                    abortReason = "stalled";
                    return "exhausted" as const;
                }
                retries++;
                rangeChunkBytes = clampChunkSize(Math.floor(rangeChunkBytes / 2), runtimeTuning.maxChunkBytes);
                logDebug("request_retry_stalled", {
                    offset: receivedBytes,
                    retries,
                    nextChunkBytes: rangeChunkBytes,
                });
                await pauseBeforeRetry(getBackoffDelayMs(retries));
                return true;
            };

            let response: Response;
            const requestStartedAt = Date.now();
            try {
                logDebug("request_start", {
                    offset: rangeStart,
                    range: headers.Range || "none",
                    expectedChunkBytes: expectedChunkBytes ?? null,
                    chunkBytes: rangeChunkBytes,
                    retries,
                });
                response = await fetch(activeUrl, {
                    signal: currentRequest.signal,
                    headers,
                });
            } catch (e) {
                const stalledRetry = await retryStalledRequest();
                if (stalledRetry === "exhausted") {
                    return error("queue.fetch.stalled", await buildResumeSnapshot());
                }
                if (stalledRetry) continue;
                logDebug("request_fetch_error", {
                    offset: rangeStart,
                    range: headers.Range || "none",
                    message: String(e),
                    retries,
                });
                if (isRetryableNetworkError(e) && await waitWhileOffline()) {
                    continue;
                }
                if (isRetryableNetworkError(e) && retries < MAX_RETRIES) {
                    retries++;
                    rangeChunkBytes = clampChunkSize(Math.floor(rangeChunkBytes / 2), runtimeTuning.maxChunkBytes);
                    logDebug("request_retry_network", {
                        offset: rangeStart,
                        nextChunkBytes: rangeChunkBytes,
                        retries,
                    });
                    await pauseBeforeRetry(getBackoffDelayMs(retries));
                    continue;
                }
                if (advanceCandidate()) {
                    retries = 0;
                    continue;
                }
                throw e;
            }

            requestHeadersAt = Date.now();
            logDebug("request_response", {
                offset: rangeStart,
                range: headers.Range || "none",
                status: response.status,
                contentLength: response.headers.get("Content-Length") || "none",
                contentRange: response.headers.get("Content-Range") || "none",
                elapsedMs: Date.now() - requestStartedAt,
            });

            if (response.status === 416 && receivedBytes > 0) {
                if (runtimeTuning.failOnUnverifiableResume && (!expectedSizeReliable || !expectedSize || receivedBytes < expectedSize)) {
                    await response.body?.cancel().catch(() => undefined);
                    return error("queue.fetch.unverifiable_range");
                }
                if (
                    !expectedSizeReliable &&
                    shortRangeEndCandidate === receivedBytes
                ) {
                    expectedSize = receivedBytes;
                    expectedSizeReliable = true;
                    logDebug("range_eof_confirmed", {
                        receivedBytes,
                        previousShortRangeEnd: shortRangeEndCandidate,
                    });
                }
                if (!expectedSizeReliable || (expectedSize && receivedBytes >= expectedSize)) {
                    break;
                }
            }

            const resumedRequest = receivedBytes > 0;
            const partialResponse = response.status === 206;
            let bytesToSkip = 0;
            const requestedRange = requestedRangeEnd != null;
            const contentLengthHeaderRaw = response.headers.get("Content-Length");
            // Streaming remux tunnels omit Content-Length. Number(null) is 0,
            // which would cancel a valid stream and repeatedly restart FFmpeg.
            const contentLengthHeader = contentLengthHeaderRaw === null
                ? NaN
                : Number(contentLengthHeaderRaw);

            if (
                requestedRange &&
                response.status === 200 &&
                Number.isFinite(contentLengthHeader) &&
                contentLengthHeader === 0
            ) {
                // Some tunnel/CDN hops intermittently answer the first ranged request
                // with an empty 200 before a retry succeeds. Treat it as transient
                // first; only fail once retries are exhausted.
                logDebug("request_empty_range_response", {
                    status: response.status,
                    range: headers.Range || "none",
                    contentLength: contentLengthHeaderRaw || "none",
                    retries,
                });
                await response.body?.cancel().catch(() => undefined);
                if (retries < MAX_RETRIES) {
                    retries++;
                    rangeChunkBytes = clampChunkSize(Math.floor(rangeChunkBytes / 2), runtimeTuning.maxChunkBytes);
                    logDebug("request_retry_empty_range_response", {
                        retries,
                        nextChunkBytes: rangeChunkBytes,
                    });
                    await pauseBeforeRetry(getBackoffDelayMs(retries));
                    continue;
                }
                return error("queue.fetch.empty_tunnel", await buildResumeSnapshot());
            }

            if (!response.ok && !partialResponse) {
                if (retries < MAX_RETRIES && isRetryableHttpStatus(response.status)) {
                    retries++;
                    rangeChunkBytes = clampChunkSize(Math.floor(rangeChunkBytes / 2), runtimeTuning.maxChunkBytes);
                    const retryAfterMs = parseRetryAfterMs(response.headers.get("Retry-After"));
                    logDebug("request_retry_http", {
                        status: response.status,
                        retries,
                        nextChunkBytes: rangeChunkBytes,
                        retryAfterMs: retryAfterMs ?? null,
                    });
                    await pauseBeforeRetry(getBackoffDelayMs(retries, retryAfterMs));
                    continue;
                }
                await response.body?.cancel().catch(() => undefined);
                if (advanceCandidate()) {
                    retries = 0;
                    continue;
                }
                return error(
                    "queue.fetch.bad_response",
                    await buildResumeSnapshot(),
                    buildFailureDiagnostic("http_status", response),
                );
            }

            if (resumedRequest && response.status === 200) {
                // A regenerated YouTube remux can differ even when its URL is
                // unchanged. Never splice the old prefix into the new stream.
                if (runtimeTuning.failOnUnverifiableResume) {
                    await response.body?.cancel().catch(() => undefined);
                    return error("queue.fetch.cannot_resume");
                }
                // Some upstreams ignore Range and return the full file (200).
                // Keep already written bytes and discard the duplicated prefix
                // from this response instead of restarting from zero.
                bytesToSkip = receivedBytes;
                logDebug("range_ignored_on_resume", {
                    offset: rangeStart,
                    bytesToSkip,
                });

                const fullLength = Number(response.headers.get("Content-Length"));
                if (Number.isFinite(fullLength) && fullLength > 0) {
                    expectedSize = Math.max(expectedSize ?? 0, fullLength);
                    expectedSizeReliable = true;
                    if (receivedBytes >= fullLength) {
                        break;
                    }
                }
            }

            if (!resumedRequest && requestedRange && response.status === 200) {
                // Some tunnel hops ignore Range and stream the full file with 200.
                // Mark this mode so we don't keep issuing follow-up range requests.
                upstreamIgnoresRange = true;
                logDebug("range_ignored_from_start", {
                    requestedRange: headers.Range || "none",
                    status: response.status,
                });
            }

            const nextContentType = response.headers.get("Content-Type");
            if (nextContentType) {
                contentType = nextContentType;
            }
            if (
                runtimeValidation.expectedContentTypePrefixes.length > 0 &&
                isLikelyHtmlResponse(contentType)
            ) {
                await response.body?.cancel().catch(() => undefined);
                if (advanceCandidate()) {
                    retries = 0;
                    continue;
                }
                return error(
                    "queue.fetch.bad_response",
                    await buildResumeSnapshot(),
                    buildFailureDiagnostic("html_response", response),
                );
            }
            if (
                runtimeValidation.expectedContentTypePrefixes.length > 0 &&
                contentType &&
                !runtimeValidation.expectedContentTypePrefixes.some((prefix) => (
                    contentType.toLowerCase().startsWith(prefix)
                ))
            ) {
                await response.body?.cancel().catch(() => undefined);
                return error(
                    "queue.fetch.bad_response",
                    await buildResumeSnapshot(),
                    buildFailureDiagnostic("content_type", response),
                );
            }

            const contentRangeHeader = response.headers.get("Content-Range");
            const rangeBounds = parseContentRangeBounds(contentRangeHeader);
            if (runtimeTuning.failOnUnverifiableResume && partialResponse) {
                if (!requestedRange || !rangeBounds || !Number.isSafeInteger(rangeBounds.start)
                    || !Number.isSafeInteger(rangeBounds.end) || !Number.isSafeInteger(rangeBounds.total)
                    || rangeBounds.start !== rangeStart || rangeBounds.end >= rangeBounds.total
                    || rangeBounds.end > requestedRangeEnd!) {
                    await response.body?.cancel().catch(() => undefined);
                    return error("queue.fetch.unverifiable_range");
                }
                expectedChunkBytes = rangeBounds.end - rangeBounds.start + 1;
                if (Number.isFinite(contentLengthHeader) && contentLengthHeader !== expectedChunkBytes) {
                    await response.body?.cancel().catch(() => undefined);
                    return error("queue.fetch.unverifiable_range");
                }
            }
            if (partialResponse && requestedRange && rangeBounds && rangeBounds.start !== rangeStart) {
                if (retries >= MAX_RETRIES) {
                    return error("queue.fetch.network_error", await buildResumeSnapshot());
                }
                retries++;
                rangeChunkBytes = clampChunkSize(Math.floor(rangeChunkBytes / 2), runtimeTuning.maxChunkBytes);
                logDebug("request_retry_range_mismatch", {
                    retries,
                    expectedRangeStart: rangeStart,
                    receivedRangeStart: rangeBounds.start,
                    rangeHeader: contentRangeHeader || "none",
                    nextChunkBytes: rangeChunkBytes,
                });
                await pauseBeforeRetry(getBackoffDelayMs(retries));
                continue;
            }

            const totalFromRange = parseContentRangeTotal(contentRangeHeader);
            const strictSnapshotMismatch = runtimeTuning.failOnUnverifiableResume
                && resumeVerificationPending
                && (!totalFromRange || totalFromRange !== resumeSnapshotSize);
            resumeVerificationPending = false;
            if (
                strictSnapshotMismatch || (
                    totalFromRange &&
                    expectedSizeReliable &&
                    expectedSize &&
                    receivedBytes > 0 &&
                    totalFromRange !== expectedSize
                )
            ) {
                // A saved prefix that cannot be matched to this response is
                // discarded; the transfer restarts cleanly from zero.
                if (runtimeTuning.failOnUnverifiableResume && !strictSnapshotMismatch) {
                    await response.body?.cancel().catch(() => undefined);
                    return error("queue.fetch.cannot_resume");
                }
                logDebug("resume_mismatch_reset", {
                    expectedSize,
                    receivedBytes,
                    responseTotal: totalFromRange,
                    range: headers.Range || "none",
                });

                if (response.body) {
                    await response.body.cancel().catch(() => undefined);
                }
                if (storage) {
                    await storage.destroy().catch(() => undefined);
                    storage = null;
                }

                receivedBytes = 0;
                resumedBytes = 0;
                expectedSize = undefined;
                expectedSizeReliable = false;
                shortRangeEndCandidate = undefined;
                largestExpectedSize = 0;
                highestReportedProgress = 0;
                retries = 0;
                continue;
            }

            if (totalFromRange) {
                expectedSize = totalFromRange;
                expectedSizeReliable = true;
            } else {
                const contentLength = Number(response.headers.get("Content-Length"));
                if (Number.isFinite(contentLength) && contentLength > 0) {
                    const candidateExpected = partialResponse
                        ? (
                            requestedRangeEnd != null
                                ? requestedRangeEnd + 1
                                : receivedBytes + contentLength
                        )
                        : contentLength;
                    expectedSize = Math.max(expectedSize ?? 0, candidateExpected);

                    if (!partialResponse) {
                        expectedSizeReliable =
                            !resumedRequest ||
                            contentLength >= receivedBytes;
                    }
                } else if (!expectedSize) {
                    const estimatedLength = Number(response.headers.get("Estimated-Content-Length"));
                    if (Number.isFinite(estimatedLength) && estimatedLength > 0) {
                        expectedSize = estimatedLength;
                    }
                }
            }

            if (!storage) {
                storage = await Storage.init(expectedSize);
            }

            const reader = response.body?.getReader();
            if (!reader) {
                return error("queue.fetch.no_file_reader");
            }

            let madeProgress = false;
            let bytesReceivedThisResponse = 0;
            let interrupted = false;

            while (true) {
                let chunk;
                try {
                    chunk = await reader.read();
                } catch (e) {
                    const stalledRetry = await retryStalledRequest();
                    if (stalledRetry === "exhausted") {
                        return error("queue.fetch.stalled", await buildResumeSnapshot());
                    }
                    if (stalledRetry) {
                        interrupted = true;
                        break;
                    }
                    if (
                        isRetryableNetworkError(e) &&
                        runtimeTuning.failOnUnverifiableResume && upstreamIgnoresRange && receivedBytes > 0
                    ) {
                        return error("queue.fetch.cannot_resume");
                    }
                    if (isRetryableNetworkError(e) && await waitWhileOffline()) {
                        interrupted = true;
                        break;
                    }
                    if (isRetryableNetworkError(e) && retries < MAX_RETRIES) {
                        retries++;
                        rangeChunkBytes = clampChunkSize(Math.floor(rangeChunkBytes / 2), runtimeTuning.maxChunkBytes);
                        await pauseBeforeRetry(getBackoffDelayMs(retries));
                        interrupted = true;
                        break;
                    }
                    throw e;
                }

                const { done, value } = chunk;
                if (done) break;
                if (!value) continue;

                markProgress();
                let chunkData = value;

                if (bytesToSkip > 0) {
                    if (chunkData.length <= bytesToSkip) {
                        bytesToSkip -= chunkData.length;
                        continue;
                    }

                    chunkData = chunkData.subarray(bytesToSkip);
                    bytesToSkip = 0;
                }

                if (chunkData.length === 0) {
                    continue;
                }

                if (runtimeTuning.failOnUnverifiableResume && partialResponse && expectedChunkBytes !== undefined
                    && bytesReceivedThisResponse + chunkData.length > expectedChunkBytes) {
                    await reader.cancel().catch(() => undefined);
                    return error("queue.fetch.unverifiable_range");
                }

                madeProgress = true;

                let writtenTotal = 0;
                while (writtenTotal < chunkData.length) {
                    const bytesWritten = await storage.write(
                        chunkData.subarray(writtenTotal),
                        receivedBytes + writtenTotal,
                    );

                    if (
                        !Number.isFinite(bytesWritten) ||
                        bytesWritten <= 0
                    ) {
                        throw new Error("storage_write_no_progress");
                    }

                    writtenTotal += Math.min(
                        chunkData.length - writtenTotal,
                        bytesWritten,
                    );
                    markProgress();
                }

                receivedBytes += writtenTotal;
                bytesReceivedThisResponse += writtenTotal;
                retries = 0;
                reportProgress();
            }

            // A failed read is not EOF, including for chunked 200 responses.
            if (interrupted) continue;

            if (bytesToSkip > 0) {
                if (retries >= MAX_RETRIES) {
                    return error("queue.fetch.network_error", await buildResumeSnapshot());
                }
                retries++;
                rangeChunkBytes = clampChunkSize(Math.floor(rangeChunkBytes / 2), runtimeTuning.maxChunkBytes);
                logDebug("request_retry_skip_prefix", {
                    retries,
                    remainingSkipBytes: bytesToSkip,
                    nextChunkBytes: rangeChunkBytes,
                });
                await pauseBeforeRetry(getBackoffDelayMs(retries));
                continue;
            }

            const elapsedMs = Date.now() - requestStartedAt;
            rangeChunkBytes = tuneChunkSizeOnSuccess(
                rangeChunkBytes,
                bytesReceivedThisResponse,
                expectedChunkBytes,
                elapsedMs,
                runtimeTuning.fastChunkMs,
                runtimeTuning.slowChunkMs,
                runtimeTuning.maxChunkBytes,
            );
            logDebug("request_done", {
                status: response.status,
                bytesReceivedThisResponse,
                totalReceivedBytes: receivedBytes,
                expectedSize: expectedSize ?? null,
                expectedSizeReliable,
                nextChunkBytes: rangeChunkBytes,
                elapsedMs,
                upstreamIgnoresRange,
            });

            if (expectedSizeReliable && expectedSize && receivedBytes >= expectedSize) {
                break;
            }

            if (
                upstreamIgnoresRange &&
                (!expectedSizeReliable || !expectedSize)
            ) {
                if (bytesReceivedThisResponse === 0) {
                    if (retries >= MAX_RETRIES) {
                        return error("queue.fetch.network_error", await buildResumeSnapshot());
                    }
                    retries++;
                    rangeChunkBytes = clampChunkSize(Math.floor(rangeChunkBytes / 2), runtimeTuning.maxChunkBytes);
                    logDebug("request_retry_ignored_range_zero_bytes", {
                        retries,
                        nextChunkBytes: rangeChunkBytes,
                    });
                    await pauseBeforeRetry(getBackoffDelayMs(retries));
                    continue;
                }

                break;
            }

            if (expectedChunkBytes != null) {
                // A zero-byte chunk for a ranged request is typically transient
                // transport failure, not a valid end-of-file signal.
                if (bytesReceivedThisResponse === 0) {
                    if (retries >= MAX_RETRIES) {
                        return error("queue.fetch.network_error", await buildResumeSnapshot());
                    }
                    retries++;
                    rangeChunkBytes = clampChunkSize(Math.floor(rangeChunkBytes / 2), runtimeTuning.maxChunkBytes);
                    logDebug("request_retry_zero_chunk", {
                        retries,
                        nextChunkBytes: rangeChunkBytes,
                    });
                    await pauseBeforeRetry(getBackoffDelayMs(retries));
                    continue;
                }

                // For chunked range mode without reliable total size,
                // a short chunk usually indicates we've reached the end.
                // For stricter services, retry instead of accepting a
                // possibly truncated media stream as complete.
                if (bytesReceivedThisResponse < expectedChunkBytes) {
                    if (!expectedSizeReliable && !runtimeValidation.requireReliableSize) {
                        break;
                    }

                    if (!expectedSizeReliable) {
                        shortRangeEndCandidate = receivedBytes;
                    }

                    if (retries >= MAX_RETRIES) {
                        return error("queue.fetch.network_error", await buildResumeSnapshot());
                    }

                    retries++;
                    rangeChunkBytes = clampChunkSize(Math.floor(rangeChunkBytes / 2), runtimeTuning.maxChunkBytes);
                    logDebug("request_retry_short_chunk", {
                        retries,
                        expectedChunkBytes,
                        bytesReceivedThisResponse,
                        nextChunkBytes: rangeChunkBytes,
                    });
                    await pauseBeforeRetry(getBackoffDelayMs(retries));
                    continue;
                }
                continue;
            }

            if (!madeProgress) {
                if (retries >= MAX_RETRIES) {
                    return error("queue.fetch.network_error", await buildResumeSnapshot());
                }
                retries++;
                rangeChunkBytes = clampChunkSize(Math.floor(rangeChunkBytes / 2), runtimeTuning.maxChunkBytes);
                logDebug("request_retry_no_progress", {
                    retries,
                    nextChunkBytes: rangeChunkBytes,
                });
                await pauseBeforeRetry(getBackoffDelayMs(retries));
            }
        }

        if (receivedBytes === 0) {
            return error("queue.fetch.empty_tunnel");
        }
        if (runtimeValidation.minBytes > 0 && receivedBytes < runtimeValidation.minBytes) {
            return error("queue.fetch.corrupted_file");
        }

        if (!storage) {
            return error("queue.fetch.empty_tunnel");
        }

        if (
            runtimeValidation.requireReliableSize &&
            (!expectedSizeReliable || !expectedSize || expectedSize !== receivedBytes)
        ) {
            return error("queue.fetch.corrupted_file", await buildResumeSnapshot());
        }

        stopTimers();
        const file = Storage.retype(await storage.res(), contentType);

        if (expectedSizeReliable && expectedSize && expectedSize !== receivedBytes) {
            return error("queue.fetch.corrupted_file");
        }

        if (expectedSizeReliable && expectedSize && expectedSize !== file.size) {
            // Some browsers may report a transient file.size mismatch after OPFS flush.
            // Trust byte accounting from successful writes when it matches expected size.
            logDebug("size_mismatch_ignored", {
                expectedSize,
                receivedBytes,
                fileSize: file.size,
            });
        }

        highestReportedProgress = 100;
        logDebug("worker_done", {
            elapsedMs: Date.now() - startedAt,
            receivedBytes,
            contentType,
            expectedSize: expectedSize ?? null,
            expectedSizeReliable,
        });
        self.postMessage({
            cobaltFetchWorker: {
                progress: 100,
                size: receivedBytes,
            }
        });

        self.postMessage({
            cobaltFetchWorker: {
                result: file,
                resumedBytes,
            }
        });
    } catch (e) {
        stopTimers();
        if (typeof e === "object" && e !== null && "name" in e && e.name === "QuotaExceededError") {
            return error("queue.storage.quota_exceeded");
        }
        if (isAbortError(e)) {
            logDebug("worker_aborted", {
                abortReason: abortReason || "abort",
                elapsedMs: Date.now() - startedAt,
            });
            return error(
                abortReason === "stalled"
                    ? "queue.fetch.stalled"
                    : "queue.fetch.timeout",
                await buildResumeSnapshot(),
            );
        }

        if (isRetryableNetworkError(e)) {
            logDebug("worker_network_error", {
                elapsedMs: Date.now() - startedAt,
                message: String(e),
            });
            return error("queue.fetch.network_error", await buildResumeSnapshot());
        }

        if (isStorageWriteError(e)) {
            logDebug("worker_storage_error", {
                elapsedMs: Date.now() - startedAt,
                message: String(e),
            });
            return error("queue.fetch.corrupted_file");
        }

        console.error("error from the fetch worker:");
        console.error(e);
        return error("queue.fetch.crashed");
    }
}

// Signal that the script was evaluated, independently of the media request.
// This also gives the header rollout a new content-hashed Worker URL.
self.postMessage({ cobaltFetchWorker: { started: true } });

self.onmessage = async (event: MessageEvent) => {
    if (event.data?.cobaltFetchWorker?.pageVisible) {
        handlePageVisible?.();
        return;
    }
    if (event.data.cobaltFetchWorker) {
        await fetchFile(
            event.data.cobaltFetchWorker.url,
            event.data.cobaltFetchWorker.urlCandidates,
            event.data.cobaltFetchWorker.tuning,
            event.data.cobaltFetchWorker.resume,
            event.data.cobaltFetchWorker.validation,
        );
        self.close();
    }
}
