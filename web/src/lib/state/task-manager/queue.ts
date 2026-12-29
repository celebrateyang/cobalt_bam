import { get, readable, type Updater } from "svelte/store";
import { t } from "$lib/i18n/translations";
import { createDialog } from "$lib/state/dialogs";

import { schedule } from "$lib/task-manager/scheduler";
import { clearFileStorage, removeFromFileStorage } from "$lib/storage/opfs";
import { clearCurrentTasks, removeWorkerFromQueue } from "$lib/state/task-manager/current-tasks";
import { clearFetchResumeStateForTask, isRetainedFetchFile } from "$lib/state/task-manager/fetch-resume";
import { finalizePointsHold, releasePointsHold } from "$lib/api/points";
import { reportDownloadOutcome } from "$lib/api/download-outcome";
import { markCollectionDownloadedItems } from "$lib/api/collection-memory";
import { isAparatMediaURL } from "$lib/api/aparat-media";
import { saveFileToAutoSaveDirectory } from "$lib/storage/auto-save";
import { offerReferralGift } from "$lib/state/referral-gift";
import { ensureDownloadWakeLock } from "$lib/task-manager/download-wake-lock";
import { ensureDownloadLifecycleReporting } from "$lib/task-manager/download-lifecycle";
import { ensureLeaveGuard } from "$lib/task-manager/leave-guard";
import { ensureSlowNetworkCheck } from "$lib/task-manager/slow-network";
import { claimExpiredTunnelRetry } from "$lib/task-manager/auto-retry";

import type { CobaltQueue, CobaltQueueItem, CobaltQueueItemRunning, UUID } from "$lib/types/queue";
import type { CobaltFetchFailureDiagnostic } from "$lib/types/workers";

const clearPipelineCache = (queueItem: CobaltQueueItem) => {
    if (queueItem.state === "running") {
        for (const [workerId, item] of Object.entries(queueItem.pipelineResults)) {
            if (!isRetainedFetchFile(queueItem.id, item.name)) {
                removeFromFileStorage(item.name);
            }
            delete queueItem.pipelineResults[workerId];
        }
    } else if (queueItem.state === "done") {
        removeFromFileStorage(queueItem.resultFile.name);
    }

    return queueItem;
}

let update: (_: Updater<CobaltQueue>) => void;
let queueRefreshHintAt = 0;
const QUEUE_REFRESH_HINT_COOLDOWN_MS = 60_000;
const pendingPointsReleases = new Map<UUID, Promise<boolean>>();

export const waitForPointsRelease = async (id: UUID) => {
    return await pendingPointsReleases.get(id) ?? true;
};

export const waitForQueueItemTerminal = (
    id: UUID,
    timeoutMs = 30 * 60 * 1000,
) => new Promise<"done" | "error" | "missing" | "timeout">((resolve) => {
    let seen = false;
    let settled = false;
    let unsubscribe: (() => void) | null = null;

    const timer = setTimeout(() => settle("timeout"), timeoutMs);
    const settle = (status: "done" | "error" | "missing" | "timeout") => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        unsubscribe?.();
        unsubscribe = null;
        resolve(status);
    };

    unsubscribe = queue.subscribe((queueData) => {
        const item = queueData[id];
        if (!item) {
            if (seen) settle("missing");
            return;
        }

        seen = true;
        if (item.state === "done" || item.state === "error") {
            settle(item.state);
        }
    });

    if (settled) {
        unsubscribe?.();
        unsubscribe = null;
    }
});

export const queue = readable<CobaltQueue>(
    {},
    (_, _update) => { update = _update }
);

const maybeShowQueueRefreshHint = (errorCode: string) => {
    if (!["queue.generic_error", "queue.worker_didnt_start"].includes(errorCode)) {
        return;
    }

    const now = Date.now();
    if (now - queueRefreshHintAt < QUEUE_REFRESH_HINT_COOLDOWN_MS) {
        return;
    }
    queueRefreshHintAt = now;

    createDialog({
        id: `queue-refresh-required-${now}`,
        type: "small",
        meowbalt: "error",
        title: get(t)("error.queue.refresh_required_title"),
        bodyText: get(t)("error.queue.worker_didnt_start"),
        buttons: [
            {
                text: get(t)("button.gotit"),
                main: true,
                action: () => { },
            },
        ],
    });
};

const updateItemPoints = (
    id: UUID,
    patch: Partial<NonNullable<CobaltQueueItem["points"]>>,
) => {
    update(queueData => {
        if (queueData[id]) {
            queueData[id] = {
                ...queueData[id],
                points: {
                    ...queueData[id].points,
                    ...patch,
                },
            };
        }
        return queueData;
    });
};

const markQueueItemMemory = async (item: CobaltQueueItem) => {
    const memory = item.collectionMemory;
    if (!memory?.collectionKey || !memory?.itemKey) return;

    await markCollectionDownloadedItems({
        collectionKey: memory.collectionKey,
        title: memory.title,
        sourceUrl: memory.sourceUrl,
        items: [
            {
                itemKey: memory.itemKey,
                url: memory.itemUrl,
                title: memory.itemTitle,
            },
        ],
    }).catch(() => false);
};

const finalizeQueueHold = async (id: UUID) => {
    const item = get(queue)[id];
    if (!item) return;

    const holdId = item.points?.holdId;
    const required = item.points?.required ?? null;
    const currentStatus = item.points?.status;

    if (currentStatus === "finalized" || currentStatus === "released") {
        return;
    }

    // Active members do not receive a points hold: their usage is recorded by
    // the API before the queued response is returned. The completed item still
    // needs to be persisted in collection memory.
    if (!holdId && currentStatus === "member") {
        console.log(`[queue] finalize skipped for member; marking memory id=${id}`);
        await markQueueItemMemory(item);
        return;
    }

    if (!holdId && required) {
        console.warn("[queue] finalize skipped; missing holdId", {
            id,
            required,
        });
        return;
    }


    console.log(
        `[queue] finalizeQueueHold: start id=${id} holdId=${holdId ?? "none"} required=${required ?? "none"} status=${currentStatus ?? "none"}`
    );
    let result = holdId
        ? await finalizePointsHold(holdId, "queue_done", {
            queueId: id,
            itemId: id,
        })
        : { ok: true, status: "skipped" };

    if (!result?.ok && holdId) {
        await new Promise((r) => setTimeout(r, 500));
        result = await finalizePointsHold(holdId, "queue_done_retry", {
            queueId: id,
            itemId: id,
        });
    }

    if (result?.ok) {
        console.log(
            `[queue] finalizeQueueHold: success id=${id} holdId=${holdId ?? "none"} status=${result.status ?? "none"}`
        );
        updateItemPoints(id, {
            holdId,
            required,
            charged: result.charged ?? required ?? null,
            before: result.before ?? null,
            after: result.after ?? null,
            status: result.status ?? (holdId ? "finalized" : "skipped"),
        });
        await markQueueItemMemory(item);
    } else {
        console.error(
            `[queue] finalizeQueueHold: failed id=${id} holdId=${holdId ?? "none"} result=`,
            result
        );
        updateItemPoints(id, {
            holdId,
            required,
            status: "error",
        });
        if (holdId) {
            await releasePointsHold(holdId, "finalize_failed", {
                queueId: id,
                itemId: id,
                errorCode: "finalize_failed",
            }).catch(() => false);
        }
    }
};

const releaseQueueHold = async (
    id: UUID,
    reason: string,
    errorCode?: string,
    failureDiagnostic?: CobaltFetchFailureDiagnostic,
) => {
    const item = get(queue)[id];
    if (!item) {
        console.log(`[queue] releaseQueueHold: item not found id=${id}`);
        return false;
    }

    const holdId = item.points?.holdId;
    if (!holdId) {
        console.log(`[queue] releaseQueueHold: no holdId for item id=${id}`);
        return true;
    }

    console.log(`[queue] releaseQueueHold: calling API holdId=${holdId} reason=${reason} itemId=${id} errorCode=${errorCode ?? "none"}`);
    const result = await releasePointsHold(holdId, reason, {
        queueId: id,
        itemId: id,
        errorCode,
        failureDiagnostic,
    }).catch((error) => {
        console.error(`[queue] releaseQueueHold: API call failed holdId=${holdId} error=`, error);
        return null;
    });

    if (result?.ok) {
        console.log(`[queue] releaseQueueHold: success holdId=${holdId} status=${result.status}`);
        updateItemPoints(id, {
            holdId,
            status: result.status ?? "released",
        });
        return true;
    } else {
        console.error(`[queue] releaseQueueHold: failed holdId=${holdId} result=`, result);
        updateItemPoints(id, {
            holdId,
            status: "error",
        });
        return false;
    }
};

const releaseHoldForItem = (item: CobaltQueueItem, reason: string) => {
    const holdId = item.points?.holdId;
    const status = item.points?.status;
    if (!holdId || status === "finalized" || status === "released") return;
    void releasePointsHold(holdId, reason, {
        queueId: item.id,
        itemId: item.id,
        errorCode: reason,
    }).catch(() => false);
};

export function addItem(item: CobaltQueueItem) {
    update(queueData => {
        const existing = queueData[item.id];
        queueData[item.id] = {
            ...item,
            collectionMemory: item.collectionMemory ?? existing?.collectionMemory,
            points: item.points ?? existing?.points,
            batchSessionId: item.batchSessionId ?? existing?.batchSessionId,
            batchSelectionTotal: item.batchSelectionTotal ?? existing?.batchSelectionTotal,
            autoSave: item.autoSave ?? existing?.autoSave,
        };
        return queueData;
    });

    ensureDownloadWakeLock(queue);
    ensureDownloadLifecycleReporting(queue);
    ensureLeaveGuard(queue);
    ensureSlowNetworkCheck(queue);
    schedule();
}

export function itemError(
    id: UUID,
    workerId: UUID,
    error: string,
    failureDiagnostic?: CobaltFetchFailureDiagnostic,
) {
    console.log(`[queue] itemError: id=${id} workerId=${workerId} error=${error}`);

    let switchedToFallback = false;
    update(queueData => {
        if (queueData[id]) {
            const item = queueData[id];
            const holdId = item.points?.holdId;
            console.log(`[queue] itemError: item found, holdId=${holdId ?? 'none'}`);

            if (error !== "queue.storage.quota_exceeded" && item.fallback?.pipeline?.length && !item.fallback.used) {
                queueData[id] = clearPipelineCache(item);
                queueData[id] = {
                    ...queueData[id],
                    state: "waiting",
                    pipeline: item.fallback.pipeline,
                    fallback: {
                        ...item.fallback,
                        used: true,
                        errorCode: error,
                    },
                    errorCode: undefined,
                };
                switchedToFallback = true;
                return queueData;
            }

            queueData[id] = clearPipelineCache(item);

            queueData[id] = {
                ...queueData[id],
                state: "error",
                errorCode: error,
                failureDiagnostic,
            }
        } else {
            console.log(`[queue] itemError: item NOT found in queue id=${id}`);
        }
        return queueData;
    });

    removeWorkerFromQueue(workerId);
    schedule();
    if (switchedToFallback) {
        return;
    }
    maybeShowQueueRefreshHint(error);
    const failed = get(queue)[id];
    // An Aparat batch failure can be handed to the extension/browser, never a proxy.
    if (failed?.originalRequest?.batch && failed.pipeline.length === 1 &&
        !["audio", "mute"].includes(failed.originalRequest.downloadMode || "auto") &&
        /^https:\/\/(?:www\.|shorts\.)?aparat\.com\//i.test(failed.originalRequest.url)) {
        const worker = failed.pipeline.find(worker => worker.workerId === workerId);
        if (worker?.worker === "fetch" && isAparatMediaURL(worker.workerArgs.url)) {
            const urls = [worker.workerArgs.url, ...(worker.workerArgs.urlCandidates || [])];
            createDialog({
                id: `aparat-handoff-${id}`, type: "preview-download", service: "aparat", filename: failed.filename,
                urls, extensionUrls: urls, skipDirectFetch: true, autoSave: false,
            });
        }
    }
    void reportDownloadOutcome(get(queue)[id]?.downloadRequestId, "failed", error,
        withResumedBytes(failureDiagnostic, get(queue)[id]?.resumedBytes));
    console.log(`[queue] itemError: calling releaseQueueHold id=${id}`);
    const pendingRelease = releaseQueueHold(id, "queue_error", error, failureDiagnostic);
    pendingPointsReleases.set(id, pendingRelease);
    void pendingRelease.finally(() => {
        if (pendingPointsReleases.get(id) === pendingRelease) {
            pendingPointsReleases.delete(id);
        }
    });
    if (claimExpiredTunnelRetry(id, failed, error, failureDiagnostic)) {
        console.log(`[queue] itemError: tunnel expired, requesting fresh tunnels id=${id}`);
        // Imported lazily: the retry path reaches saving-handler, which imports this module.
        void import("$lib/task-manager/retry-queue-item")
            .then(({ retryQueueItem }) => {
                const current = get(queue)[id];
                if (current?.state === "error") return retryQueueItem(id, current);
            })
            .catch((retryError) => console.error("[queue] automatic tunnel retry failed:", retryError));
    }
}

export function itemDone(id: UUID, file: File) {
    update(queueData => {
        if (queueData[id]) {
            queueData[id] = clearPipelineCache(queueData[id]);

            queueData[id] = {
                ...queueData[id],
                state: "done",
                resultFile: file,
            }
        }
        return queueData;
    });

    schedule();
    clearFetchResumeStateForTask(id, file.name);
    void reportDownloadOutcome(get(queue)[id]?.downloadRequestId, "processed", undefined,
        withResumedBytes(get(queue)[id]?.processingDiagnostic, get(queue)[id]?.resumedBytes));
    void finalizeQueueHold(id);
    void autoSaveCompletedItem(id, file);
}

const autoSaveCompletedItem = async (id: UUID, file: File) => {
    const item = get(queue)[id];
    if (!item || item.state !== "done") return;
    if (!item.autoSave?.enabled) {
        // Single downloads start saving once. Batch downloads keep their
        // explicit bulk/folder flow to avoid browser multi-download blocking.
        if (item.batchSessionId || item.batchSelectionTotal || item.automaticSaveAttempted
                || item.saveRequested || item.saveAttempts) return;
        updateItem(id, current => ({ ...current, automaticSaveAttempted: true }));
        try {
            const { saveQueueFile } = await import("$lib/task-manager/save-file");
            await saveQueueFile(id, "queue", true);
        } catch (error) {
            updateItem(id, current => ({ ...current, saveOutcome: "failed" }));
            console.error("[queue] automatic browser save failed", error);
        }
        return;
    }

    updateItem(id, (current) => ({
        ...current,
        autoSave: {
            enabled: true,
            state: "saving",
        },
    }));

    try {
        const savedFile = await saveFileToAutoSaveDirectory(file, item.filename);
        updateItem(id, (current) => ({
            ...current,
            saveRequested: true,
            autoSave: {
                enabled: true,
                state: "saved",
                directoryName: savedFile.directoryName,
                filename: savedFile.filename,
            },
        }));
        await removeFromFileStorage(file.name);
        offerReferralGift("folder_saved", id);
        console.log(
            `[queue] auto-save completed id=${id} path=${savedFile.directoryName}/${savedFile.filename}`
        );
    } catch (error) {
        const errorName = error instanceof DOMException
            ? error.name
            : "UnknownError";
        updateItem(id, (current) => ({
            ...current,
            autoSave: {
                enabled: true,
                state: "error",
                errorName,
            },
        }));
        console.error(`[queue] auto-save failed id=${id}`, error);
    }
};

const withResumedBytes = (
    diagnostic: CobaltFetchFailureDiagnostic | undefined,
    resumedBytes: number | undefined,
) => resumedBytes && resumedBytes > 0
    ? { ...diagnostic, resumedBytes }
    : diagnostic;

export function addResumedBytes(id: UUID, bytes: number) {
    update(queueData => {
        const item = queueData[id];
        if (item) item.resumedBytes = (item.resumedBytes ?? 0) + bytes;
        return queueData;
    });
}

export function pipelineTaskDone(id: UUID, workerId: UUID, file: File, diagnostic?: CobaltFetchFailureDiagnostic) {
    update(queueData => {
        const item = queueData[id];

        if (item && item.state === 'running') {
            item.pipelineResults[workerId] = file;
            if (diagnostic) item.processingDiagnostic = diagnostic;
        }

        return queueData;
    });

    removeWorkerFromQueue(workerId);
    schedule();
}

export function itemRunning(id: UUID) {
    update(queueData => {
        const data = queueData[id] as CobaltQueueItemRunning;

        if (data) {
            data.state = 'running';
            data.pipelineResults ??= {};
        }

        return queueData;
    });

    schedule();
}

export function removeItem(id: UUID) {
    update(queueData => {
        const item = queueData[id];

        if (item) {
            releaseHoldForItem(item, "queue_removed");
        }
        for (const worker of item.pipeline) {
            removeWorkerFromQueue(worker.workerId);
        }
        clearPipelineCache(item);
        clearFetchResumeStateForTask(id);

        delete queueData[id];
        return queueData;
    });

    schedule();
}

export function updateItem(id: UUID, updater: (item: CobaltQueueItem) => CobaltQueueItem) {
    update(queueData => {
        const item = queueData[id];
        if (item) {
            queueData[id] = updater(item);
        }
        return queueData;
    });

    schedule();
}

export function clearQueue() {
    const items = get(queue);
    for (const item of Object.values(items)) {
        releaseHoldForItem(item, "queue_cleared");
        clearFetchResumeStateForTask(item.id);
    }
    update(() => ({}));
    clearCurrentTasks();
    clearFileStorage();
}
