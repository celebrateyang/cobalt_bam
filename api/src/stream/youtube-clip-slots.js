import { env } from "../config.js";

// Each clip downloads its source and uploads the result over the node's own
// line, so a node serves a limited number at a time.
let active = 0;

export const hasFreeClipSlot = (limit = env.youtubeClipConcurrency) => !(limit > 0) || active < limit;

// Returns an idempotent release function, or null when the node is busy.
export const acquireClipSlot = (limit = env.youtubeClipConcurrency) => {
    if (!hasFreeClipSlot(limit)) return null;
    active++;
    let released = false;
    return () => {
        if (released) return;
        released = true;
        active--;
    };
};
