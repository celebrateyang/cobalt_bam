import { env } from "../config.js";

// Each clip downloads its source and uploads the result over the node's own
// line, so a node serves a limited number at a time.
const slots = new Set();
const findIdle = () => [...slots].filter(slot => slot.isIdle?.());

// A clip that waits for a disconnected browser gives way to a new one.
export const hasFreeClipSlot = (limit = env.youtubeClipConcurrency) =>
    !(limit > 0) || slots.size - findIdle().length < limit;

// Returns an idempotent release function, or null when the node is busy.
export const acquireClipSlot = (limit = env.youtubeClipConcurrency, { isIdle, evict } = {}) => {
    if (!hasFreeClipSlot(limit)) return null;
    if (limit > 0 && slots.size >= limit) {
        const idle = findIdle()[0];
        slots.delete(idle);
        idle.evict?.();
    }
    const slot = { isIdle, evict };
    slots.add(slot);
    return () => { slots.delete(slot); };
};
