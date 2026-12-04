import type { Readable } from "svelte/store";
import { device } from "$lib/device";
import type { CobaltQueue } from "$lib/types/queue";

// Mobile browsers suspend or discard background tabs, which silently stops an
// in-page download (no finalize, no failure report). Keeping the screen awake
// while a task is active keeps the tab in the foreground for long downloads.
// The browser releases the lock when the page is hidden; it is requested again
// when the page becomes visible while work remains.

type WakeLockSentinelLike = { released: boolean; release: () => Promise<void> };
type WakeLockLike = { request: (type: "screen") => Promise<WakeLockSentinelLike> };

let started = false;
let active = false;
let sentinel: WakeLockSentinelLike | null = null;
let requesting = false;

const wakeLockApi = (): WakeLockLike | null => {
    if (typeof navigator === "undefined") return null;
    const api = (navigator as Navigator & { wakeLock?: WakeLockLike }).wakeLock;
    return api && typeof api.request === "function" ? api : null;
};

export const hasActiveDownload = (queue: CobaltQueue) =>
    Object.values(queue).some((item) => item.state === "waiting" || item.state === "running");

const acquire = async () => {
    const api = wakeLockApi();
    if (!api || requesting || (sentinel && !sentinel.released)) return;
    if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
    requesting = true;
    try {
        sentinel = await api.request("screen");
        if (!active) await releaseLock();
    } catch (error) {
        // Denied (battery saver, permissions policy); downloads still proceed.
        console.warn("[queue] screen wake lock unavailable", error);
        sentinel = null;
    } finally {
        requesting = false;
    }
};

const releaseLock = async () => {
    const current = sentinel;
    sentinel = null;
    if (current && !current.released) await current.release().catch(() => undefined);
};

export const ensureDownloadWakeLock = (queue: Readable<CobaltQueue>) => {
    if (started || typeof document === "undefined" || !device.is.mobile || !wakeLockApi()) return;
    started = true;
    document.addEventListener("visibilitychange", () => {
        if (active && document.visibilityState === "visible") void acquire();
    });
    queue.subscribe((items) => {
        active = hasActiveDownload(items);
        if (active) void acquire();
        else void releaseLock();
    });
};
