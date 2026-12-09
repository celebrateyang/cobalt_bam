import type { Readable } from "svelte/store";
import type { CobaltQueue, CobaltQueueItem } from "$lib/types/queue";

// Asks the browser to confirm before the page is closed or reloaded while a
// queue task is still being processed in this tab: closing it loses the task.
// The listener is attached only while tasks are active, because a
// beforeunload listener keeps some browsers from using the back/forward cache.

let started = false;
let attached = false;

export const hasUnfinishedTask = (queue: CobaltQueue) => Object.values(queue)
    .some((item: CobaltQueueItem) => item.state === "waiting" || item.state === "running");

const onBeforeUnload = (event: BeforeUnloadEvent) => {
    event.preventDefault();
    // Older Chromium-based browsers show the prompt only when returnValue is set.
    event.returnValue = "";
};

export const ensureLeaveGuard = (queue: Readable<CobaltQueue>) => {
    if (started || typeof window === "undefined") return;
    started = true;

    queue.subscribe((items) => {
        const active = hasUnfinishedTask(items);
        if (active && !attached) {
            window.addEventListener("beforeunload", onBeforeUnload);
            attached = true;
        } else if (!active && attached) {
            window.removeEventListener("beforeunload", onBeforeUnload);
            attached = false;
        }
    });
};
