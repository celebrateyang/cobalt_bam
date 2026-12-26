const text = (value, max) => typeof value === "string" ? value.slice(0, max) : null;
const integer = (value, max) => Number.isInteger(value) && value >= 0 && value <= max ? value : null;

// Reasons sent by the web client when the user declines a confirmation step.
const CANCELLED_RELEASE_REASONS = new Set([
    "mobile_large_download_cancelled",
    "youtube_storage_cancelled",
    "queue_removed",
    "queue_cleared",
]);
// The same queue item is requested again with another format.
const SUPERSEDED_RELEASE_REASONS = new Set(["youtube_auto_quality_original", "mobile_large_lower_quality"]);

const releaseState = (reason) => {
    if (!reason) return "released";
    if (CANCELLED_RELEASE_REASONS.has(reason) || reason.endsWith("_cancelled")) return "cancelled";
    if (SUPERSEDED_RELEASE_REASONS.has(reason)) return "superseded";
    return "released";
};

export const buildHoldReleaseOutcome = (reason, userAgent, errorCode) => {
    const safeReason = typeof reason === "string" && /^[a-z0-9_.:-]{1,80}$/i.test(reason)
        ? reason : null;
    return {
        state: releaseState(safeReason),
        source: "hold_release",
        reason: safeReason,
        errorCode: text(errorCode, 120),
        reportedAt: Date.now(),
        userAgent: text(userAgent, 300),
    };
};

export const normalizeBrowserDownloadOutcome = (body, userAgent) => {
    if (!body || !["processed", "failed"].includes(body.state)
        || typeof body.requestId !== "string"
        || !/^[a-z0-9_.:-]{1,128}$/i.test(body.requestId)) return null;
    const d = body.diagnostic ?? {};
    return {
        requestId: body.requestId,
        outcome: {
            state: body.state,
            reportedAt: Date.now(),
            userAgent: text(userAgent, 300),
            errorCode: body.state === "failed" ? text(body.errorCode, 120) : null,
            diagnostic: {
                workerStage: ["worker", "initializing", "probing", "encoding"].includes(d.workerStage) ? d.workerStage : null,
                elapsedMs: integer(d.elapsedMs, 86_400_000),
                initializationMs: integer(d.initializationMs, 86_400_000),
                attempt: integer(d.attempt, 10),
                threaded: typeof d.threaded === "boolean" ? d.threaded : null,
                errorName: text(d.errorName, 80),
                candidateHost: text(d.candidateHost, 120),
                candidateIndex: integer(d.candidateIndex, 100),
                candidateCount: integer(d.candidateCount, 100),
                httpStatus: integer(d.httpStatus, 599),
                contentType: text(d.contentType, 120),
                failureKind: text(d.failureKind, 40),
                inputBytes: integer(d.inputBytes, 64 * 1024 ** 3),
                resumedBytes: integer(d.resumedBytes, 64 * 1024 ** 3),
                outputBytes: integer(d.outputBytes, 64 * 1024 ** 3),
                storedBytes: integer(d.storedBytes, 64 * 1024 ** 3),
                storageQuotaBytes: integer(d.storageQuotaBytes, 1024 ** 5),
                storageUsageBytes: integer(d.storageUsageBytes, 1024 ** 5),
                storageFreeBytes: integer(d.storageFreeBytes, 1024 ** 5),
                zeroByteStalls: integer(d.zeroByteStalls, 100),
                stalledWithHeaders: typeof d.stalledWithHeaders === "boolean" ? d.stalledWithHeaders : null,
                protocol: text(d.protocol, 20),
            },
        },
    };
};

// Page lifecycle events sent while a browser task is still unfinished, so an
// attempt that never reports an outcome shows where the page was last seen.
const LIFECYCLE_EVENTS = new Set(["hidden", "pagehide", "visible"]);
const QUEUE_STATES = new Set(["waiting", "running", "done", "error"]);
const WORKER_TYPES = new Set(["fetch", "hls-fetch", "encode", "remux"]);
const MAX_LIFECYCLE_ITEMS = 10;

export const normalizeBrowserLifecycleReport = (raw, userAgent) => {
    let body = raw;
    if (typeof raw === "string") {
        try { body = JSON.parse(raw); } catch { return null; }
    }
    if (!body || typeof body.token !== "string" || body.token.length > 8192
        || !LIFECYCLE_EVENTS.has(body.event) || !Array.isArray(body.items)) return null;
    const reportedAt = Date.now();
    const items = body.items.slice(0, MAX_LIFECYCLE_ITEMS).flatMap((item) => {
        if (!item || typeof item.requestId !== "string"
            || !/^[a-z0-9_.:-]{1,128}$/i.test(item.requestId)) return [];
        return [{
            requestId: item.requestId,
            entry: {
                event: body.event,
                reportedAt,
                persisted: typeof body.persisted === "boolean" ? body.persisted : null,
                hiddenMs: integer(body.hiddenMs, 86_400_000),
                queueState: QUEUE_STATES.has(item.queueState) ? item.queueState : null,
                worker: WORKER_TYPES.has(item.worker) ? item.worker : null,
                step: integer(item.step, 20),
                steps: integer(item.steps, 20),
                percentage: integer(item.percentage, 100),
                bytes: integer(item.bytes, 64 * 1024 ** 3),
                networkStalled: typeof item.networkStalled === "boolean" ? item.networkStalled : null,
                elapsedMs: integer(item.elapsedMs, 86_400_000),
                userAgent: text(userAgent, 300),
            },
        }];
    });
    if (!items.length) return null;
    return { token: body.token, items };
};
