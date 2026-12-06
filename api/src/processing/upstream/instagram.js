import { randomUUID } from "node:crypto";
import { getUpstreamNodes, selectUpstreamNode } from "./pool.js";
import { requestUpstream } from "./request.js";
import { isInstagramUpstreamMedia } from "./instagram-media.js";

class InstagramNodeError extends Error {
    constructor(code) {
        super(`Instagram node failed: ${code}`);
        this.code = code;
    }
}

// Sessions differ across nodes. A slow node must not delay a working session.
// `outcome.timedOut` is set when every raced node timed out, so the caller can
// report a retryable error instead of "no media found".
export const requestInstagramUpstream = async ({ payload, outcome, ...options }) => {
    const excluded = new Set();
    const nodes = [];
    for (let i = 0; i < getUpstreamNodes().length; i++) {
        const node = selectUpstreamNode(excluded, { regions: ["global"] });
        if (!node) break;
        excluded.add(node.url);
        nodes.push(node);
    }
    if (!nodes.length) return null;

    const controller = new AbortController();
    const tracedPayload = { ...payload, traceId: payload?.traceId || randomUUID() };
    try {
        return await Promise.any(nodes.map(async (node) => {
            const result = await requestUpstream({
                ...options,
                payload: tracedPayload,
                service: "instagram",
                maxAttempts: 1,
                allowedUpstreamOrigins: [node.origin],
                signal: controller.signal,
                acceptResponse: ({ body }) => isInstagramUpstreamMedia(body),
                returnFailureResponse: true,
                // Every node races the same post, so a post that is slow to
                // extract times out on all of them at once. That must not open
                // every node's circuit and fail the next minute of requests.
                timeoutCountsAsFailure: false,
            });
            if (result?.upstreamFailure) throw new InstagramNodeError(result.upstreamFailure.code);
            if (!isInstagramUpstreamMedia(result?.body)) {
                throw new InstagramNodeError("no_media");
            }
            return result;
        }));
    } catch (error) {
        const codes = (error?.errors || []).map((item) => item?.code);
        if (outcome) {
            outcome.timedOut = codes.length > 0
                && codes.every((code) => code === "upstream.timeout" || code === "upstream.incomplete");
        }
        return null;
    } finally {
        controller.abort();
    }
};
