import { get, readonly, writable, type Readable } from "svelte/store";
import { currentTasks } from "$lib/state/task-manager/current-tasks";
import type { CobaltQueue } from "$lib/types/queue";

// Tells the user when their own connection is what makes a download slow.
// A low download speed alone does not show that: our server or the source site
// may be slow. So once downloads stay slow, a piece of a static file is fetched
// from this site for comparison, and the notice appears only if that is slow too.

const SAMPLE_INTERVAL_MS = 5_000;
// A tick this late means the page was frozen or throttled in the background.
const FROZEN_GAP_MS = 20_000;
const WINDOW_MS = 60_000;
export const SLOW_BYTES_PER_SECOND = 100 * 1024;
const RECOVERED_BYTES_PER_SECOND = 150 * 1024;

// Served uncompressed and skipped by the service worker's cache, so the number
// of bytes read is what actually crossed the network.
const CHECK_URL = "/_music-ocr/deu.traineddata.gz";
const CHECK_BYTES = 384 * 1024;
const CHECK_MAX_MS = 10_000;
const CHECK_RETRY_MS = 3 * 60_000;

const slowItems_ = writable<Record<string, number>>({});
// Queue item id -> last measured download speed in bytes per second. Entries
// stay after a failure, so the failed item still explains the slow connection.
export const slowNetworkItems = readonly(slowItems_);

type Sample = { at: number; total: number };

// Combined speed of all running downloads over the last minute.
export const createSpeedWindow = () => {
    let samples: Sample[] = [];
    let total = 0;
    let sizes = new Map<string, number>();

    const reset = () => {
        samples = [];
        total = 0;
        sizes = new Map();
    };

    const add = (current: Map<string, number>, now: number): number | null => {
        const last = samples[samples.length - 1];
        if (!current.size || (last && now - last.at > FROZEN_GAP_MS)) reset();
        if (!current.size) return null;

        for (const [id, size] of current) {
            // The first size may include bytes kept from an earlier attempt.
            total += Math.max(0, size - (sizes.get(id) ?? size));
        }
        sizes = new Map(current);
        samples.push({ at: now, total });
        while (samples.length > 1 && now - samples[1].at >= WINDOW_MS) samples.shift();

        const elapsed = now - samples[0].at;
        return elapsed >= WINDOW_MS ? ((total - samples[0].total) * 1000) / elapsed : null;
    };

    return { add, reset };
};

// Speed of a direct read from this site, or null when it could not be measured.
export const measureSiteSpeed = async (): Promise<number | null> => {
    const controller = new AbortController();
    const startedAt = performance.now();
    let timedOut = false;
    let received = 0;
    const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
    }, CHECK_MAX_MS);
    try {
        const response = await fetch(CHECK_URL, {
            cache: "no-store",
            headers: { Range: `bytes=0-${CHECK_BYTES - 1}` },
            signal: controller.signal,
        });
        const reader = response.ok ? response.body?.getReader() : undefined;
        if (!reader) return null;
        while (received < CHECK_BYTES) {
            const { done, value } = await reader.read();
            if (done) break;
            received += value.byteLength;
        }
    } catch {
        // Running out of time is a result; any other failure is not.
        if (!timedOut) return null;
    } finally {
        clearTimeout(timer);
        controller.abort();
    }
    // Nothing received at all points to a blocked request, not a slow one.
    if (!received) return null;
    return (received * 1000) / Math.max(1, performance.now() - startedAt);
};

let started = false;

export const ensureSlowNetworkCheck = (queue: Readable<CobaltQueue>) => {
    if (started || typeof window === "undefined") return;
    started = true;

    const speedWindow = createSpeedWindow();
    let timer: ReturnType<typeof setInterval> | undefined;
    let checking = false;
    let nextCheckAt = 0;
    // Result of the last comparison, kept until the downloads speed up.
    let confirmed = false;

    const tick = async () => {
        if (document.visibilityState === "hidden" || navigator.onLine === false) {
            speedWindow.reset();
            return;
        }

        const sizes = new Map<string, number>();
        const parents = new Set<string>();
        for (const [workerId, task] of Object.entries(get(currentTasks))) {
            if (task.type !== "fetch" || !task.progress?.size) continue;
            sizes.set(workerId, task.progress.size);
            parents.add(task.parentId);
        }

        const speed = speedWindow.add(sizes, Date.now());
        if (speed === null) return;

        if (speed >= RECOVERED_BYTES_PER_SECOND) {
            confirmed = false;
            slowItems_.update((items) => Object.fromEntries(
                Object.entries(items).filter(([id]) => !parents.has(id)),
            ));
            return;
        }
        if (speed >= SLOW_BYTES_PER_SECOND) return;

        if (!confirmed) {
            if (checking || Date.now() < nextCheckAt) return;
            checking = true;
            const siteSpeed = await measureSiteSpeed();
            checking = false;
            nextCheckAt = Date.now() + CHECK_RETRY_MS;
            if (siteSpeed === null || siteSpeed >= SLOW_BYTES_PER_SECOND) return;
            confirmed = true;
        }

        slowItems_.update((items) => ({
            ...items,
            ...Object.fromEntries([...parents].map((id) => [id, speed])),
        }));
    };

    queue.subscribe((items) => {
        const active = Object.values(items).some((item) => item.state === "running");
        if (active && !timer) {
            timer = setInterval(() => void tick(), SAMPLE_INTERVAL_MS);
        } else if (!active && timer) {
            clearInterval(timer);
            timer = undefined;
            speedWindow.reset();
            confirmed = false;
        }

        const known = get(slowItems_);
        if (Object.keys(known).some((id) => !items[id] || items[id].state === "done")) {
            slowItems_.set(Object.fromEntries(
                Object.entries(known).filter(([id]) => items[id] && items[id].state !== "done"),
            ));
        }
    });
};
