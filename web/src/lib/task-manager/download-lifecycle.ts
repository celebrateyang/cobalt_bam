import { get, type Readable } from "svelte/store";
import { currentApiURL } from "$lib/api/api-url";
import { getClerkToken } from "$lib/state/clerk";
import { currentTasks } from "$lib/state/task-manager/current-tasks";
import type { CobaltQueue, CobaltQueueItem } from "$lib/types/queue";
import type { CobaltCurrentTasks } from "$lib/types/task-manager";

// Mobile browsers can suspend or discard a tab without any failure report, so
// an unfinished task leaves the audit row "unconfirmed". While a task is
// active, this reports when the page is hidden, unloaded and shown again, with
// the step the task had reached. The request has to leave synchronously while
// the page goes away, so a fresh session token is kept ready in advance.

type LifecycleEvent = "hidden" | "pagehide" | "visible";

const TOKEN_REFRESH_MS = 30_000;
const MAX_ITEMS = 10;
const MAX_REPORTS_PER_TASK = 30;

let started = false;
let token: string | null = null;
let tokenTimer: ReturnType<typeof setInterval> | null = null;
let hiddenAt: number | null = null;
let lastHiddenSentAt = 0;
const firstSeenAt = new Map<string, number>();
const reportCounts = new Map<string, number>();

const isActive = (item: CobaltQueueItem) => item.state === "waiting" || item.state === "running";

const trackedItems = (queue: CobaltQueue) => Object.values(queue)
    .filter((item) => isActive(item) && item.downloadRequestId);

const refreshToken = async () => {
    const next = await getClerkToken().catch(() => null);
    if (next) token = next;
};

const syncTokenRefresh = (active: boolean) => {
    if (active && !tokenTimer) {
        void refreshToken();
        tokenTimer = setInterval(() => void refreshToken(), TOKEN_REFRESH_MS);
    } else if (!active && tokenTimer) {
        clearInterval(tokenTimer);
        tokenTimer = null;
    }
};

export const describeLifecycleItem = (
    item: CobaltQueueItem,
    tasks: CobaltCurrentTasks,
    now: number,
    startedAt?: number,
) => {
    const worker = Object.values(tasks).find((task) => task.parentId === item.id);
    const steps = item.pipeline.length;
    const step = Math.min(steps, Object.keys(item.pipelineResults ?? {}).length + (worker ? 1 : 0));
    const percentage = worker?.progress?.percentage;
    return {
        requestId: item.downloadRequestId,
        queueState: item.state,
        worker: worker?.type ?? null,
        step,
        steps,
        percentage: Number.isFinite(percentage) ? Math.max(0, Math.min(100, Math.round(percentage!))) : null,
        bytes: Number.isFinite(worker?.progress?.size) ? Math.max(0, Math.round(worker!.progress!.size)) : null,
        networkStalled: typeof worker?.progress?.networkStalled === "boolean" ? worker.progress.networkStalled : null,
        elapsedMs: startedAt ? Math.max(0, now - startedAt) : null,
    };
};

const send = (queue: Readable<CobaltQueue>, event: LifecycleEvent, extra: Record<string, unknown> = {}) => {
    if (!token) return;
    const now = Date.now();
    const tasks = get(currentTasks);
    const items = trackedItems(get(queue))
        .filter((item) => (reportCounts.get(item.id) ?? 0) < MAX_REPORTS_PER_TASK)
        .slice(0, MAX_ITEMS);
    if (!items.length) return;
    for (const item of items) reportCounts.set(item.id, (reportCounts.get(item.id) ?? 0) + 1);

    const body = JSON.stringify({
        token,
        event,
        ...extra,
        items: items.map((item) => describeLifecycleItem(item, tasks, now, firstSeenAt.get(item.id))),
    });
    const url = `${currentApiURL()}/user/downloads/lifecycle`;
    try {
        // text/plain keeps this a simple request: no preflight while unloading.
        const blob = new Blob([body], { type: "text/plain" });
        if (typeof navigator !== "undefined" && navigator.sendBeacon?.(url, blob)) return;
        void fetch(url, {
            method: "POST",
            body,
            headers: { "Content-Type": "text/plain" },
            keepalive: true,
        }).catch(() => undefined);
    } catch {
        // Best-effort telemetry.
    }
};

export const ensureDownloadLifecycleReporting = (queue: Readable<CobaltQueue>) => {
    if (started || typeof document === "undefined" || typeof window === "undefined") return;
    started = true;

    queue.subscribe((items) => {
        const now = Date.now();
        const active = trackedItems(items);
        for (const item of active) if (!firstSeenAt.has(item.id)) firstSeenAt.set(item.id, now);
        for (const id of [...firstSeenAt.keys()]) {
            if (!items[id] || !isActive(items[id])) {
                firstSeenAt.delete(id);
                reportCounts.delete(id);
            }
        }
        syncTokenRefresh(active.length > 0);
    });

    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") {
            hiddenAt = Date.now();
            lastHiddenSentAt = hiddenAt;
            send(queue, "hidden");
        } else if (hiddenAt != null) {
            const hiddenMs = Date.now() - hiddenAt;
            hiddenAt = null;
            send(queue, "visible", { hiddenMs });
            // The token may have expired while the page was frozen.
            if (tokenTimer) void refreshToken();
        }
    });

    window.addEventListener("pagehide", (event) => {
        // pagehide right after the hidden report adds nothing unless the page
        // is actually being discarded (not kept in the back/forward cache).
        if (event.persisted && Date.now() - lastHiddenSentAt < 1000) return;
        send(queue, "pagehide", { persisted: event.persisted });
    });
};
